import logging
import os
from datetime import datetime, timezone

from openai import AsyncOpenAI

from app import realtime
from app.database import messages_collection, sessions_collection, users_collection

BOT_USERNAME = "Compass"
HISTORY_LIMIT = 20
FALLBACK_REPLY = "Sorry, I can't answer right now. Please try again later."

HOSTED = os.getenv("HOSTED", "false").lower() == "true"
BASE_URL = (
    "https://api.groq.com/openai/v1"
    if HOSTED
    else f'{os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")}/v1'
)
API_KEY = os.getenv("GROQ_API_KEY") if HOSTED else "ollama"
MODEL = (
    os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
    if HOSTED
    else os.getenv("OLLAMA_MODEL", "llama3.2:latest")
)

if HOSTED and not API_KEY:
    logging.warning(f"HOSTED=true but GROQ_API_KEY is not set; {BOT_USERNAME} will not be able to answer")
logging.getLogger("uvicorn.error").info(f"{BOT_USERNAME} uses {'Groq' if HOSTED else 'Ollama'} ({MODEL})")

llm_client = AsyncOpenAI(base_url=BASE_URL, api_key=API_KEY or "missing", timeout=60)

SYSTEM_PROMPT = (
    f"You are {BOT_USERNAME}, a helpful assistant inside a chat app. "
    "You are chatting one-on-one with the user named {username}. "
    "Answer their questions and give the information they want. "
    "Keep replies short and conversational, like a chat message, unless they ask for detail."
)


def is_bot(username: str | None) -> bool:
    return (username or "").strip().lower() == BOT_USERNAME.lower()


async def ensure_bot_user():
    existing = await users_collection.find_one({"username": BOT_USERNAME})
    if existing and not existing.get("is_bot"):
        raise RuntimeError(f'A real user is already named "{BOT_USERNAME}"; rename them or change BOT_USERNAME')

    await users_collection.update_one(
        {"username": BOT_USERNAME},
        {"$set": {"is_bot": True}},
        upsert=True,
    )
    await sessions_collection.create_index("bot_chat_for", unique=True, sparse=True)


async def ensure_bot_chat(username: str):
    await sessions_collection.update_one(
        {"bot_chat_for": username},
        {"$setOnInsert": {
            "participants": [username, BOT_USERNAME],
            "updated_at": datetime.now(timezone.utc),
        }},
        upsert=True,
    )


async def _prompt(session_id: str, username: str) -> list[dict]:
    recent = await (
        messages_collection.find({"session_id": session_id})
        .sort("timestamp", -1)
        .to_list(length=HISTORY_LIMIT)
    )
    messages = [{"role": "system", "content": SYSTEM_PROMPT.format(username=username)}]
    for m in reversed(recent):
        messages.append({
            "role": "assistant" if m["user"] == BOT_USERNAME else "user",
            "content": m.get("text", ""),
        })
    return messages


async def stream_reply(session: dict, username: str):
    session_id = str(session["_id"])
    answer = ""
    try:
        stream = await llm_client.chat.completions.create(
            model=MODEL,
            messages=await _prompt(session_id, username),
            stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                answer += delta
                yield delta
    except Exception:
        logging.exception(f"{BOT_USERNAME} failed to answer")

    answer = answer.strip()
    if not answer:
        answer = FALLBACK_REPLY
        yield answer

    now = datetime.now(timezone.utc)
    await messages_collection.insert_one({
        "user": BOT_USERNAME,
        "text": answer,
        "session_id": session_id,
        "timestamp": now,
    })
    await sessions_collection.update_one(
        {"_id": session["_id"]},
        {"$set": {"last_message": answer, "updated_at": now}},
    )
    await realtime.notify([username], {"type": "message", "session_id": session_id})
