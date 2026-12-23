import os
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorGridFSBucket
from dotenv import load_dotenv

load_dotenv()

MONGO_URL = os.getenv("MONGO_URL")

client = AsyncIOMotorClient(MONGO_URL)

db = client["mydatabase"]

users_collection = db["users"]
messages_collection = db["messages"]
sessions_collection = db["sessions"]
avatars_collection = db["avatars"]
_files_bucket = None


def files_bucket() -> AsyncIOMotorGridFSBucket:
    global _files_bucket
    if _files_bucket is None:
        _files_bucket = AsyncIOMotorGridFSBucket(db, bucket_name="files")
    return _files_bucket
