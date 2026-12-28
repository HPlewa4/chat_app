from datetime import datetime, timezone
from bson import ObjectId
from uuid import uuid4
import os
import unicodedata
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from app import bot, realtime
from app.auth import get_current_user
from app.database import avatars_collection, files_bucket, messages_collection, sessions_collection, users_collection
from app.models.chat_models import GroupAddMember, GroupCreate, GroupRename, MsgCreate, MsgOut, SessionCreate, SessionOut, SessionTheme
from app.routes.user_routes import ALLOWED_IMAGE_TYPES, MAX_AVATAR_SIZE


router = APIRouter()
MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024


def message_preview(msg: dict) -> str:
    text = msg.get("text", "")
    attachment = msg.get("attachment")
    if not attachment:
        return text
    if text:
        return text
    return "Photo" if attachment["is_image"] else f'{attachment["filename"]}'


def clean_filename(name: str | None) -> str:
    name = os.path.basename((name or "").replace("\\", "/"))
    name = "".join(c for c in name if unicodedata.category(c)[0] != "C" and c not in '"')
    return name.strip()[:200] or "file"


def message_out(msg: dict) -> dict:
    return {
        "id": str(msg["_id"]),
        "user": msg["user"],
        "text": msg.get("text", ""),
        "attachment": msg.get("attachment"),
        "session_id": msg["session_id"],
        "timestamp": msg.get("timestamp"),
    }


async def find_my_session(session_id: str, me: str) -> dict:
    session = None
    if ObjectId.is_valid(session_id):
        session = await sessions_collection.find_one({"_id": ObjectId(session_id)})
    if not session or me not in session["participants"]:
        raise HTTPException(status_code=404, detail="Chat not found")
    return session


@router.post("/message")
async def create_msg(message: MsgCreate, me: str = Depends(get_current_user)):
    session = await find_my_session(message.session_id, me)

    new_msg = {
        "user": me,
        "text": message.text,
        "session_id": message.session_id,
        "timestamp": datetime.now(timezone.utc)
    }

    result = await messages_collection.insert_one(new_msg)


    current_time = datetime.now(timezone.utc)
    await sessions_collection.update_one(
        {"_id": ObjectId(message.session_id)}, 
        {"$set": {"last_message": message.text, "updated_at": current_time}}
    )
    await realtime.notify(session["participants"], {"type": "message", "session_id": message.session_id})

    return {
        "id": str(result.inserted_id),
        "user": new_msg["user"],
        "text": new_msg["text"],
        "session_id": new_msg["session_id"]
    }

@router.get("/messages", response_model=list[MsgOut])
async def get_messages(session_id: str = Query(...), me: str = Depends(get_current_user)):
    await find_my_session(session_id, me)
    messages_cursor = messages_collection.find({"session_id": session_id})
    
    messages = await messages_cursor.sort("timestamp", 1).to_list(length=100)

    return [message_out(msg) for msg in messages]


@router.post("/session/{session_id}/bot-reply")
async def stream_bot_reply(session_id: str, me: str = Depends(get_current_user)):
    session = await find_my_session(session_id, me)
    if session.get("bot_chat_for") != me:
        raise HTTPException(status_code=400, detail=f"This is not a chat with {bot.BOT_USERNAME}")

    return StreamingResponse(
        bot.stream_reply(session, me),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/session/{session_id}/attachments", response_model=MsgOut)
async def send_attachment(
    session_id: str,
    text: str = Form(""),
    file: UploadFile = File(...),
    user: str = Depends(get_current_user),
):
    session = await find_my_session(session_id, user)
    if "bot_chat_for" in session:
        raise HTTPException(status_code=400, detail=f"{bot.BOT_USERNAME} can't read files")

    data = await file.read(MAX_ATTACHMENT_SIZE + 1)
    if len(data) > MAX_ATTACHMENT_SIZE:
        raise HTTPException(status_code=413, detail="File must be 10 MB or smaller")
    if not data:
        raise HTTPException(status_code=400, detail="File is empty")

    content_type = file.content_type or "application/octet-stream"
    filename = clean_filename(file.filename)
    file_id = uuid4().hex

    await files_bucket().upload_from_stream_with_id(
        file_id,
        filename,
        data,
        metadata={"content_type": content_type, "session_id": session_id, "uploaded_by": user},
    )

    current_time = datetime.now(timezone.utc)
    new_msg = {
        "user": user,
        "text": text.strip(),
        "attachment": {
            "file_id": file_id,
            "filename": filename,
            "content_type": content_type,
            "size": len(data),
            "is_image": content_type in ALLOWED_IMAGE_TYPES,
        },
        "session_id": session_id,
        "timestamp": current_time,
    }
    result = await messages_collection.insert_one(new_msg)

    await sessions_collection.update_one(
        {"_id": session["_id"]},
        {"$set": {"last_message": message_preview(new_msg), "updated_at": current_time}},
    )
    await realtime.notify(session["participants"], {"type": "message", "session_id": session_id})

    new_msg["_id"] = result.inserted_id
    return message_out(new_msg)


@router.post("/session", response_model=SessionOut)
async def get_or_create_session(payload: SessionCreate, me: str = Depends(get_current_user)):
    payload.current_user = me
    if payload.target_user == me or not await users_collection.find_one({"username": payload.target_user}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="User not found")

    existing_session = await sessions_collection.find_one({
        "participants": {"$all": [payload.current_user, payload.target_user], "$size": 2},
        "is_group": {"$ne": True},
    })

    if existing_session:
        last_msg_doc = await messages_collection.find_one(
            {"session_id": str(existing_session["_id"])},
            sort=[("timestamp", -1)]
        )
        last_msg = message_preview(last_msg_doc) if last_msg_doc else "No messages yet"

        return {
            "id": str(existing_session["_id"]),
            "participants": existing_session["participants"],
            "last_message": last_msg,
            "updated_at": existing_session.get("updated_at", datetime.now(timezone.utc))
        }

    current_time = datetime.now(timezone.utc)
    new_session = {
        "participants": [payload.current_user, payload.target_user],
        "updated_at": current_time
    }
    result = await sessions_collection.insert_one(new_session)
    await realtime.notify(new_session["participants"], {"type": "sessions"})

    return {
        "id": str(result.inserted_id),
        "participants": new_session["participants"],
        "last_message": "No messages yet",
        "updated_at": current_time
    }


@router.post("/group", response_model=SessionOut)
async def create_group(payload: GroupCreate, me: str = Depends(get_current_user)):
    payload.creator = me
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Group name is required")

    participants = list(dict.fromkeys([payload.creator, *payload.members]))
    if any(bot.is_bot(p) for p in participants):
        raise HTTPException(status_code=400, detail=f"{bot.BOT_USERNAME} can't be added to groups")
    if len(participants) < 3:
        raise HTTPException(status_code=400, detail="A group needs at least 2 other members")

    found = await users_collection.count_documents({"username": {"$in": participants}})
    if found != len(participants):
        raise HTTPException(status_code=400, detail="Some users do not exist")

    current_time = datetime.now(timezone.utc)
    new_group = {
        "participants": participants,
        "is_group": True,
        "name": name,
        "admin": payload.creator,
        "updated_at": current_time,
    }
    result = await sessions_collection.insert_one(new_group)
    await realtime.notify(participants, {"type": "sessions"})

    return {
        "id": str(result.inserted_id),
        "participants": participants,
        "is_group": True,
        "name": name,
        "admin": payload.creator,
        "last_message": "No messages yet",
        "updated_at": current_time,
        "participant_pics": await get_participant_pics(participants),
    }


async def find_group(session_id: str) -> dict:
    if not ObjectId.is_valid(session_id):
        raise HTTPException(status_code=404, detail="Group not found")

    group = await sessions_collection.find_one({"_id": ObjectId(session_id), "is_group": True})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    return group


async def group_out(group: dict) -> dict:
    return {
        "id": str(group["_id"]),
        "participants": group["participants"],
        "is_group": True,
        "name": group.get("name"),
        "admin": group.get("admin"),
        "profile_pic": group.get("profile_pic"),
        "updated_at": group.get("updated_at"),
        "participant_pics": await get_participant_pics(group["participants"]),
    }


def require_admin(group: dict, username: str):
    if group.get("admin") != username:
        raise HTTPException(status_code=403, detail="Only the group admin can do this")


@router.post("/group/{session_id}/members", response_model=SessionOut)
async def add_group_member(session_id: str, payload: GroupAddMember, me: str = Depends(get_current_user)):
    payload.added_by = me
    group = await find_group(session_id)

    if payload.added_by not in group["participants"]:
        raise HTTPException(status_code=403, detail="Only group members can add people")

    if payload.username in group["participants"]:
        raise HTTPException(status_code=400, detail="User is already in the group")

    if bot.is_bot(payload.username):
        raise HTTPException(status_code=400, detail=f"{bot.BOT_USERNAME} can't be added to groups")

    if not await users_collection.find_one({"username": payload.username}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="User not found")

    await sessions_collection.update_one(
        {"_id": group["_id"]},
        {"$addToSet": {"participants": payload.username}}
    )

    group["participants"] = [*group["participants"], payload.username]
    await realtime.notify(group["participants"], {"type": "sessions"})
    return await group_out(group)


@router.delete("/group/{session_id}/members/{username}")
async def remove_group_member(session_id: str, username: str, by: str = Depends(get_current_user)):
    group = await find_group(session_id)

    if username not in group["participants"]:
        raise HTTPException(status_code=404, detail="User is not in the group")

    leaving = by == username
    if not leaving:
        require_admin(group, by)

    remaining = [p for p in group["participants"] if p != username]

    if not remaining:
        await sessions_collection.delete_one({"_id": group["_id"]})
        await messages_collection.delete_many({"session_id": session_id})
        await avatars_collection.delete_one({"group_id": session_id})
        async for f in files_bucket().find({"metadata.session_id": session_id}):
            await files_bucket().delete(f._id)
        await realtime.notify(group["participants"], {"type": "sessions"})
        return {"deleted": True}

    update = {"participants": remaining}
    if group.get("admin") == username:
        update["admin"] = remaining[0]

    await sessions_collection.update_one({"_id": group["_id"]}, {"$set": update})
    await realtime.notify(group["participants"], {"type": "sessions"})

    group.update(update)
    return await group_out(group)


@router.patch("/group/{session_id}", response_model=SessionOut)
async def rename_group(session_id: str, payload: GroupRename, me: str = Depends(get_current_user)):
    payload.by = me
    group = await find_group(session_id)
    require_admin(group, payload.by)

    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Group name is required")

    await sessions_collection.update_one({"_id": group["_id"]}, {"$set": {"name": name}})

    group["name"] = name
    await realtime.notify(group["participants"], {"type": "sessions"})
    return await group_out(group)


@router.post("/group/{session_id}/photo", response_model=SessionOut)
async def upload_group_photo(session_id: str, file: UploadFile = File(...), by: str = Depends(get_current_user)):
    group = await find_group(session_id)
    require_admin(group, by)

    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Photo must be a JPEG, PNG, GIF, or WebP image")

    image_data = await file.read(MAX_AVATAR_SIZE + 1)
    if len(image_data) > MAX_AVATAR_SIZE:
        raise HTTPException(status_code=413, detail="Photo must be 5 MB or smaller")

    filename = f"{uuid4()}{ALLOWED_IMAGE_TYPES[file.content_type]}"

    await avatars_collection.update_one(
        {"group_id": session_id},
        {"$set": {"filename": filename, "content_type": file.content_type, "data": image_data}},
        upsert=True,
    )

    profile_pic = f"avatars/{filename}"
    await sessions_collection.update_one({"_id": group["_id"]}, {"$set": {"profile_pic": profile_pic}})

    group["profile_pic"] = profile_pic
    await realtime.notify(group["participants"], {"type": "sessions"})
    return await group_out(group)


async def get_participant_pics(participants: list[str]) -> dict[str, str | None]:
    users = await users_collection.find(
        {"username": {"$in": participants}},
        {"_id": 0, "username": 1, "profile_pic": 1}
    ).to_list(length=None)
    return {u["username"]: u.get("profile_pic") for u in users}


@router.get("/sessions", response_model=list[SessionOut])
async def get_user_sessions(username: str = Depends(get_current_user)):
    await bot.ensure_bot_chat(username)

    cursor = sessions_collection.find(
        {"participants": username}
    ).sort("updated_at", -1)

    sessions = await cursor.to_list(length=50)

    session_list = []

    for s in sessions:
        session_id_str = str(s["_id"])

        last_msg_doc = await messages_collection.find_one(
            {"session_id": session_id_str},
            sort=[("timestamp", -1)]
        )

        is_group = s.get("is_group", False)

        if not last_msg_doc:
            last_msg = "No messages yet"
        elif is_group:
            last_msg = f'{last_msg_doc["user"]}: {message_preview(last_msg_doc)}'
        else:
            last_msg = message_preview(last_msg_doc)

        participant_pics = await get_participant_pics(s["participants"])

        other_user = next(
            (p for p in s["participants"] if p != username),
            None
        )

        session_list.append({
            "id": session_id_str,
            "participants": s["participants"],
            "last_message": last_msg[:25],
            "updated_at": s.get("updated_at"),
            "profile_pic": s.get("profile_pic") if is_group else participant_pics.get(other_user),
            "is_group": is_group,
            "name": s.get("name"),
            "admin": s.get("admin"),
            "participant_pics": participant_pics,
            "is_bot_chat": "bot_chat_for" in s,
        })

    return session_list


@router.put("/session/{session_id}/theme")
async def update_session_theme(
    session_id: str,
    theme: SessionTheme,
    me: str = Depends(get_current_user),
):
    session = await find_my_session(session_id, me)
    await sessions_collection.update_one(
        {"_id": session["_id"]},
        {
            "$set": {
                "theme": theme.model_dump()
            }
        }
    )
    await realtime.notify(session["participants"], {"type": "theme", "session_id": session_id})

    return {"message": "Theme updated"}

@router.get("/session/{session_id}/theme")
async def get_session_theme(session_id: str, me: str = Depends(get_current_user)):
    session = await find_my_session(session_id, me)

    return session.get("theme", {})