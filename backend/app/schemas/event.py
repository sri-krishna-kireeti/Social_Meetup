from pydantic import BaseModel, Field, field_validator
from uuid import UUID
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any


class EventBase(BaseModel):
    title: str = Field(..., max_length=255)
    description: Optional[str] = Field(None)
    activity_type: str = Field(..., max_length=100)
    location_name: str = Field(..., max_length=255)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    date_time: datetime
    capacity: int = Field(..., gt=0)
    is_approval_required: bool = Field(default=True)
    skill_level: Optional[str] = Field(None, max_length=50)
    join_questions: Optional[List[str]] = Field(None)
    min_trust_requirement: float = Field(default=0.0, ge=0.0)

    @field_validator("date_time")
    @classmethod
    def make_utc_naive(cls, v: datetime) -> datetime:
        if v.tzinfo is not None:
            return v.astimezone(timezone.utc).replace(tzinfo=None)
        return v


class EventCreate(EventBase):
    pass


class EventUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = Field(None)
    activity_type: Optional[str] = Field(None, max_length=100)
    location_name: Optional[str] = Field(None, max_length=255)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    date_time: Optional[datetime] = None
    capacity: Optional[int] = Field(None, gt=0)
    is_approval_required: Optional[bool] = None
    skill_level: Optional[str] = Field(None, max_length=50)
    join_questions: Optional[List[str]] = None
    min_trust_requirement: Optional[float] = Field(None, ge=0.0)
    status: Optional[str] = Field(None, max_length=50)


# Minimal User Info for Event responses
class EventUserInfo(BaseModel):
    id: UUID
    email: str
    full_name: Optional[str] = None
    profile_photo_url: Optional[str] = None
    reliability_score: float

    class Config:
        from_attributes = True


class EventResponse(EventBase):
    id: UUID
    host_id: UUID
    status: str
    created_at: datetime
    updated_at: datetime

    # Computed / Join fields
    host: Optional[EventUserInfo] = None
    distance: Optional[float] = (
        None  # Populated dynamically when coordinates are supplied
    )
    approved_participants_count: int = 0

    class Config:
        from_attributes = True


class JoinRequestCreate(BaseModel):
    join_answers: Dict[str, Any] = Field(
        ...,
        description="Dictionary containing answer to 'why_join' and other host-defined questions",
    )


class JoinRequestUpdate(BaseModel):
    status: str = Field(..., description="APPROVED or REJECTED")


class EventParticipantResponse(BaseModel):
    id: UUID
    event_id: UUID
    user_id: UUID
    status: str
    join_answers: Optional[Dict[str, Any]] = None
    created_at: datetime
    user: Optional[EventUserInfo] = None

    class Config:
        from_attributes = True
