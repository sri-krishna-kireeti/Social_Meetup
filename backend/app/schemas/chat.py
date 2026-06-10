from pydantic import BaseModel
from uuid import UUID
from datetime import datetime


class ChatMessageResponse(BaseModel):
    id: UUID
    event_id: UUID
    user_id: UUID
    user_name: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True
