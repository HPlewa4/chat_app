from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel

class Attachment(BaseModel):
    file_id: str
    filename: str
    content_type: str
    size: int
    is_image: bool

class MsgCreate(BaseModel):
    user: Optional[str] = None
    text: str
    session_id: str

class MsgOut(BaseModel):
    id: str
    user: str
    text: str = ""
    attachment: Optional[Attachment] = None
    session_id: str
    timestamp: datetime | None = None


class SessionCreate(BaseModel):
    current_user: Optional[str] = None
    target_user: str

class GroupCreate(BaseModel):
    creator: Optional[str] = None
    name: str
    members: List[str]

class GroupAddMember(BaseModel):
    added_by: Optional[str] = None
    username: str

class GroupRename(BaseModel):
    by: Optional[str] = None
    name: str

class SessionOut(BaseModel):
    id: str
    participants: List[str]
    last_message: str = "No messages yet"
    updated_at: datetime | None = None
    profile_pic: Optional[str] = None
    is_group: bool = False
    name: Optional[str] = None
    admin: Optional[str] = None
    participant_pics: Dict[str, Optional[str]] = {}
    is_bot_chat: bool = False

class SessionTheme(BaseModel):
    chat_bg: str
    message_user: str
    message_other: str