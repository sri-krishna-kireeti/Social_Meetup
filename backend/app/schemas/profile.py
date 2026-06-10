from pydantic import BaseModel, Field
from uuid import UUID
from typing import List, Optional


class ProfileBase(BaseModel):
    full_name: str = Field(..., max_length=100)
    bio: Optional[str] = Field(None, max_length=500)
    profile_photo_url: Optional[str] = Field(None, max_length=1024)
    instagram_handle: Optional[str] = Field(None, max_length=100)
    twitter_handle: Optional[str] = Field(None, max_length=100)
    interests: List[str] = Field(
        default_factory=list, description="List of user interests"
    )


class ProfileCreate(ProfileBase):
    pass


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=100)
    bio: Optional[str] = Field(None, max_length=500)
    profile_photo_url: Optional[str] = Field(None, max_length=1024)
    instagram_handle: Optional[str] = Field(None, max_length=100)
    twitter_handle: Optional[str] = Field(None, max_length=100)
    interests: Optional[List[str]] = Field(None, description="List of user interests")


class ProfileResponse(ProfileBase):
    id: UUID
    user_id: UUID

    class Config:
        from_attributes = True
