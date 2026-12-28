import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File
from app.database import avatars_collection, users_collection
from app.models.user_models import UserRegister, UserLogin, UserSearch
from app import bot
from app.auth import create_token, get_current_user, hash_password, verify_password
from uuid import uuid4


router = APIRouter()
MAX_AVATAR_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}

@router.post("/register")
async def register_user(user: UserRegister):
    if bot.is_bot(user.username):
        raise HTTPException(status_code=400, detail="This username is reserved")

    existing_user = await users_collection.find_one({
        "$or": [
            {"email": user.email},
            {"username": user.username}
        ]
    })
    
    if existing_user:
        raise HTTPException(
            status_code=400, 
            detail="Username or Email already registered"
        )

    hashed_pw = await asyncio.to_thread(hash_password, user.password)
    new_user = {
        "username": user.username,
        "email": user.email,
        "password": hashed_pw
    }
    
    result = await users_collection.insert_one(new_user)
    
    return {
        "message": "User registered successfully",
        "username": user.username,
        "id": str(result.inserted_id),
        "token": create_token(user.username),
    }
    
@router.post("/login")
async def login_user(user: UserLogin):
    db_user = await users_collection.find_one({"email": user.email})
    
    if not db_user or not await asyncio.to_thread(verify_password, user.password, db_user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    return {
        "message": "Login successful",
        "email": db_user["email"],
        "username": db_user["username"],
        "profile_pic": db_user.get("profile_pic"),
        "token": create_token(db_user["username"]),
    }

@router.get("/search", response_model=list[UserSearch])
async def search_users(
    q: str = Query(...),
    me: str = Depends(get_current_user),
):
    users = await users_collection.find(
        {
            "$and": [
                {
                    "username": {
                        "$regex": q,
                        "$options": "i"
                    }
                },
                {
                    "username": {
                        "$nin": [me, bot.BOT_USERNAME]
                    }
                }
            ]
        },
        {
            "_id": 0,
            "username": 1,
            "profile_pic": 1
        }
    ).to_list(length=20)

    return users


@router.post("/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    me: str = Depends(get_current_user),
):
    db_user = await users_collection.find_one({"username": me})

    if not db_user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Avatar must be a JPEG, PNG, GIF, or WebP image"
        )

    image_data = await file.read(MAX_AVATAR_SIZE + 1)
    if len(image_data) > MAX_AVATAR_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Avatar must be 5 MB or smaller"
        )

    extension = ALLOWED_IMAGE_TYPES[file.content_type]
    filename = f"{uuid4()}{extension}"

    email = db_user["email"]
    await avatars_collection.update_one(
        {"email": email},
        {
            "$set": {
                "filename": filename,
                "content_type": file.content_type,
                "data": image_data,
            }
        },
        upsert=True,
    )

    profile_pic = f"avatars/{filename}"

    await users_collection.update_one(
        {"_id": db_user["_id"]},
        {
            "$set": {
                "profile_pic": profile_pic
            }
        }
    )

    return {
        "message": "Profile picture updated",
        "profile_pic": profile_pic
    }
