import json
import asyncio
from datetime import datetime
from typing import List, Optional, Any, Dict
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
    WebSocket,
    WebSocketDisconnect,
)
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import joinedload

import redis.asyncio as aioredis
from jose import jwt, JWTError

from app.db.session import get_db, SessionLocal
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.security import ALGORITHM
from app.models.user import User
from app.models.event import Event, EventParticipant
from app.models.chat import ChatMessage
from app.schemas.event import (
    EventCreate,
    EventUpdate,
    EventResponse,
    EventParticipantResponse,
    JoinRequestCreate,
    JoinRequestUpdate,
    EventUserInfo,
)

router = APIRouter()

# Initialize async Redis client
redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
async def create_event(
    event_in: EventCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Host creates a new event.
    Automatically registers the host as an approved participant.
    """
    # Create event
    event = Event(host_id=current_user.id, **event_in.model_dump())
    db.add(event)
    await db.flush()  # Eagerly fetch event ID

    # Add host as approved participant
    host_participant = EventParticipant(
        event_id=event.id, user_id=current_user.id, status="approved"
    )
    db.add(host_participant)
    await db.commit()

    # Reload event details with host relation loaded
    result = await db.execute(
        select(Event)
        .options(joinedload(Event.host).joinedload(User.profile))
        .where(Event.id == event.id)
    )
    db_event = result.scalar_one()

    # Map response
    response = EventResponse.model_validate(db_event)
    response.approved_participants_count = 1  # Just the host initially
    if db_event.host:
        response.host = EventUserInfo(
            id=db_event.host.id,
            email=db_event.host.email,
            full_name=db_event.host.profile.full_name
            if db_event.host.profile
            else None,
            profile_photo_url=db_event.host.profile.profile_photo_url
            if db_event.host.profile
            else None,
            reliability_score=db_event.host.reliability_score,
        )
    return response


@router.get("", response_model=List[EventResponse])
async def list_events(
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    radius_km: Optional[float] = None,
    activity_type: Optional[str] = None,
    skill_level: Optional[str] = None,
    time_start: Optional[datetime] = None,
    time_end: Optional[datetime] = None,
    has_available_slots: Optional[bool] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
):
    """
    Search and filter events.
    If latitude and longitude are supplied, returns events sorted by distance using Haversine formula.
    """
    # Base subquery for participant count
    participant_subquery = (
        select(func.count(EventParticipant.id))
        .where(
            and_(
                EventParticipant.event_id == Event.id,
                EventParticipant.status == "approved",
            )
        )
        .scalar_subquery()
        .label("approved_participants_count")
    )

    # If coordinates are provided, compute distance in km
    distance_expr = None
    if latitude is not None and longitude is not None:
        lat_rad = func.radians(latitude)
        lng_rad = func.radians(longitude)
        evt_lat_rad = func.radians(Event.latitude)
        evt_lng_rad = func.radians(Event.longitude)

        # Clamp inner value to avoid floating point precision domain errors in acos
        inner_val = func.cos(lat_rad) * func.cos(evt_lat_rad) * func.cos(
            evt_lng_rad - lng_rad
        ) + func.sin(lat_rad) * func.sin(evt_lat_rad)
        clamped_inner_val = func.least(1.0, func.greatest(-1.0, inner_val))
        distance_expr = (6371 * func.acos(clamped_inner_val)).label("distance")

        query = select(Event, distance_expr, participant_subquery)
    else:
        query = select(Event, participant_subquery)

    # Filter out completed or cancelled events by default for discovery
    query = query.where(Event.status == "upcoming")

    # Apply filters
    if activity_type:
        query = query.where(func.lower(Event.activity_type) == activity_type.lower())

    if skill_level:
        query = query.where(func.lower(Event.skill_level) == skill_level.lower())

    if time_start:
        query = query.where(Event.date_time >= time_start)

    if time_end:
        query = query.where(Event.date_time <= time_end)

    if radius_km is not None and latitude is not None and longitude is not None:
        # Re-evaluate distance formula for the where clause
        query = query.where(6371 * func.acos(clamped_inner_val) <= radius_km)

    # Eagerly load host and host profile details
    query = query.options(joinedload(Event.host).joinedload(User.profile))

    # Apply sorting
    if distance_expr is not None:
        query = query.order_by(distance_expr.asc(), Event.date_time.asc())
    else:
        query = query.order_by(Event.date_time.asc())

    # Pagination
    query = query.offset(skip).limit(limit)

    result = await db.execute(query)
    rows = result.all()

    events_out = []
    for row in rows:
        if distance_expr is not None:
            event, distance, count = row
        else:
            event, count = row
            distance = None

        # Optional slot availability filter
        if has_available_slots is not None:
            if has_available_slots and count >= event.capacity:
                continue
            if not has_available_slots and count < event.capacity:
                continue

        resp = EventResponse.model_validate(event)
        resp.distance = distance
        resp.approved_participants_count = count
        if event.host:
            resp.host = EventUserInfo(
                id=event.host.id,
                email=event.host.email,
                full_name=event.host.profile.full_name if event.host.profile else None,
                profile_photo_url=event.host.profile.profile_photo_url
                if event.host.profile
                else None,
                reliability_score=event.host.reliability_score,
            )
        events_out.append(resp)

    return events_out


@router.get("/{event_id}", response_model=Dict[str, Any])
async def get_event(
    event_id: UUID,
    current_user: Optional[User] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get detailed information about a single event.
    Returns the event object along with the current user's participation status.
    """
    participant_subquery = (
        select(func.count(EventParticipant.id))
        .where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.status == "approved",
            )
        )
        .scalar_subquery()
    )

    event_result = await db.execute(
        select(Event, participant_subquery)
        .options(joinedload(Event.host).joinedload(User.profile))
        .where(Event.id == event_id)
    )
    row = event_result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Event not found")

    event, count = row

    # Check current user's participation status
    participation_status = None
    if current_user:
        if event.host_id == current_user.id:
            participation_status = "host"
        else:
            p_result = await db.execute(
                select(EventParticipant.status).where(
                    and_(
                        EventParticipant.event_id == event_id,
                        EventParticipant.user_id == current_user.id,
                    )
                )
            )
            participation_status = p_result.scalar_one_or_none()

    resp = EventResponse.model_validate(event)
    resp.approved_participants_count = count
    if event.host:
        resp.host = EventUserInfo(
            id=event.host.id,
            email=event.host.email,
            full_name=event.host.profile.full_name if event.host.profile else None,
            profile_photo_url=event.host.profile.profile_photo_url
            if event.host.profile
            else None,
            reliability_score=event.host.reliability_score,
        )

    return {"event": resp, "user_participation_status": participation_status}


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: UUID,
    event_in: EventUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Update event settings. (Host only)
    """
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.host_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Only the host can modify this event"
        )

    update_data = event_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(event, field, value)

    await db.commit()
    await db.refresh(event)

    # Reload with host
    reload_result = await db.execute(
        select(Event)
        .options(joinedload(Event.host).joinedload(User.profile))
        .where(Event.id == event.id)
    )
    event = reload_result.scalar_one()

    # Get participant count
    count_result = await db.execute(
        select(func.count(EventParticipant.id)).where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.status == "approved",
            )
        )
    )
    count = count_result.scalar() or 0

    resp = EventResponse.model_validate(event)
    resp.approved_participants_count = count
    if event.host:
        resp.host = EventUserInfo(
            id=event.host.id,
            email=event.host.email,
            full_name=event.host.profile.full_name if event.host.profile else None,
            profile_photo_url=event.host.profile.profile_photo_url
            if event.host.profile
            else None,
            reliability_score=event.host.reliability_score,
        )
    return resp


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(
    event_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Cancel / delete an event. (Host only)
    """
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.host_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Only the host can delete this event"
        )

    await db.delete(event)
    await db.commit()
    return None


@router.post("/{event_id}/join", response_model=EventParticipantResponse)
async def join_event(
    event_id: UUID,
    join_request: JoinRequestCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Submit a join request for an event.
    Automatically approves the request if the event is "free for all" (is_approval_required=False).
    Enforces minimum trust requirements.
    """
    # 1. Fetch Event details
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.status != "upcoming":
        raise HTTPException(
            status_code=400, detail="Cannot join an event that is not upcoming"
        )

    # 2. Check trust score threshold
    if current_user.trust_score < event.min_trust_requirement:
        raise HTTPException(
            status_code=403,
            detail=f"Your trust score ({current_user.trust_score:.2f}) does not meet the minimum requirement ({event.min_trust_requirement:.2f})",
        )

    # 3. Check for existing request
    existing_result = await db.execute(
        select(EventParticipant).where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.user_id == current_user.id,
            )
        )
    )
    existing = existing_result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"You have already requested to join this event (Status: {existing.status})",
        )

    # 4. Check capacity limits
    count_result = await db.execute(
        select(func.count(EventParticipant.id)).where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.status == "approved",
            )
        )
    )
    approved_count = count_result.scalar() or 0
    if approved_count >= event.capacity:
        raise HTTPException(status_code=400, detail="This event is already at capacity")

    # 5. Onboarding questions validation
    # Check if host set join questions and verify they are answered
    if event.join_questions:
        for question in event.join_questions:
            if question not in join_request.join_answers:
                raise HTTPException(
                    status_code=400,
                    detail=f"Onboarding question '{question}' was not answered",
                )

    if "why_join" not in join_request.join_answers:
        raise HTTPException(
            status_code=400,
            detail="The question 'why_join' is required for all join requests",
        )

    # 6. Determine join status
    initial_status = "approved" if not event.is_approval_required else "pending"

    participant = EventParticipant(
        event_id=event_id,
        user_id=current_user.id,
        status=initial_status,
        join_answers=join_request.join_answers,
    )
    db.add(participant)
    await db.commit()
    await db.refresh(participant)

    # Reload with user profile
    reload_result = await db.execute(
        select(EventParticipant)
        .options(joinedload(EventParticipant.user).joinedload(User.profile))
        .where(EventParticipant.id == participant.id)
    )
    participant = reload_result.scalar_one()

    resp = EventParticipantResponse.model_validate(participant)
    if participant.user:
        resp.user = EventUserInfo(
            id=participant.user.id,
            email=participant.user.email,
            full_name=participant.user.profile.full_name
            if participant.user.profile
            else None,
            profile_photo_url=participant.user.profile.profile_photo_url
            if participant.user.profile
            else None,
            reliability_score=participant.user.reliability_score,
        )
    return resp


@router.get("/{event_id}/requests", response_model=List[EventParticipantResponse])
async def get_join_requests(
    event_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Fetch all pending join requests for an event. (Host only)
    """
    event_result = await db.execute(select(Event).where(Event.id == event_id))
    event = event_result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.host_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Only the host can view pending requests"
        )

    requests_result = await db.execute(
        select(EventParticipant)
        .options(joinedload(EventParticipant.user).joinedload(User.profile))
        .where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.status == "pending",
            )
        )
        .order_by(EventParticipant.created_at.asc())
    )
    participants = requests_result.scalars().all()

    responses = []
    for p in participants:
        resp = EventParticipantResponse.model_validate(p)
        if p.user:
            resp.user = EventUserInfo(
                id=p.user.id,
                email=p.user.email,
                full_name=p.user.profile.full_name if p.user.profile else None,
                profile_photo_url=p.user.profile.profile_photo_url
                if p.user.profile
                else None,
                reliability_score=p.user.reliability_score,
            )
        responses.append(resp)

    return responses


@router.patch(
    "/{event_id}/requests/{request_id}", response_model=EventParticipantResponse
)
async def update_join_request(
    event_id: UUID,
    request_id: UUID,
    status_update: JoinRequestUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Approve or reject a join request. (Host only)
    """
    # 1. Verify event ownership
    event_result = await db.execute(select(Event).where(Event.id == event_id))
    event = event_result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.host_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Only the host can manage join requests"
        )

    # 2. Fetch the join request
    request_result = await db.execute(
        select(EventParticipant)
        .options(joinedload(EventParticipant.user).joinedload(User.profile))
        .where(
            and_(
                EventParticipant.id == request_id, EventParticipant.event_id == event_id
            )
        )
    )
    participant = request_result.scalar_one_or_none()
    if not participant:
        raise HTTPException(status_code=404, detail="Join request not found")

    if participant.status != "pending":
        raise HTTPException(
            status_code=400,
            detail=f"Request has already been processed (Current status: {participant.status})",
        )

    new_status = status_update.status.lower()
    if new_status not in ["approved", "rejected"]:
        raise HTTPException(
            status_code=400, detail="Status must be APPROVED or REJECTED"
        )

    # 3. Check capacity constraints if approving
    if new_status == "approved":
        count_result = await db.execute(
            select(func.count(EventParticipant.id)).where(
                and_(
                    EventParticipant.event_id == event_id,
                    EventParticipant.status == "approved",
                )
            )
        )
        approved_count = count_result.scalar() or 0
        if approved_count >= event.capacity:
            raise HTTPException(
                status_code=400,
                detail="Cannot approve; event capacity has been reached",
            )

    # 4. Perform update
    participant.status = new_status
    participant.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(participant)

    resp = EventParticipantResponse.model_validate(participant)
    if participant.user:
        resp.user = EventUserInfo(
            id=participant.user.id,
            email=participant.user.email,
            full_name=participant.user.profile.full_name
            if participant.user.profile
            else None,
            profile_photo_url=participant.user.profile.profile_photo_url
            if participant.user.profile
            else None,
            reliability_score=participant.user.reliability_score,
        )
    return resp


@router.get("/{event_id}/participants", response_model=List[EventParticipantResponse])
async def get_approved_participants(event_id: UUID, db: AsyncSession = Depends(get_db)):
    """
    Retrieve all approved participants for an event.
    """
    result = await db.execute(
        select(EventParticipant)
        .options(joinedload(EventParticipant.user).joinedload(User.profile))
        .where(
            and_(
                EventParticipant.event_id == event_id,
                EventParticipant.status == "approved",
            )
        )
        .order_by(EventParticipant.created_at.asc())
    )
    participants = result.scalars().all()

    responses = []
    for p in participants:
        resp = EventParticipantResponse.model_validate(p)
        if p.user:
            resp.user = EventUserInfo(
                id=p.user.id,
                email=p.user.email,
                full_name=p.user.profile.full_name if p.user.profile else None,
                profile_photo_url=p.user.profile.profile_photo_url
                if p.user.profile
                else None,
                reliability_score=p.user.reliability_score,
            )
        responses.append(resp)
    return responses


# WebSockets Chat Room Endpoint
@router.websocket("/{event_id}/chat/ws")
async def event_chat_websocket(websocket: WebSocket, event_id: UUID, token: str):
    """
    WebSocket endpoint for real-time event coordination chat.
    Validates user credentials and membership, loads history,
    and broadcasts incoming messages via Redis Pub/Sub.
    """
    # 1. Extract and validate JWT token
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        user_id_str: str = payload.get("sub")
        if user_id_str is None:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        user_id = UUID(user_id_str)
    except (JWTError, ValueError):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # 2. Check if user is an approved participant
    async with SessionLocal() as db:
        # Load user and profile eagerly
        participant_result = await db.execute(
            select(EventParticipant)
            .options(joinedload(EventParticipant.user).joinedload(User.profile))
            .where(
                and_(
                    EventParticipant.event_id == event_id,
                    EventParticipant.user_id == user_id,
                    EventParticipant.status == "approved",
                )
            )
        )
        participant = participant_result.scalar_one_or_none()
        if not participant:
            # Policy violation: User is not authorized to join chat room
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        user_name = (
            participant.user.profile.full_name
            if participant.user.profile
            else participant.user.email
        )

    # 3. Accept the connection
    await websocket.accept()

    # 4. Subscribe to Redis Pub/Sub channel
    pubsub = redis_client.pubsub()
    channel_name = f"event_chat:{event_id}"
    await pubsub.subscribe(channel_name)

    # 5. Define background reader to stream messages from Redis to this WebSocket client
    async def redis_listener():
        try:
            async for message in pubsub.listen():
                if message["type"] == "message":
                    # Send payload to websocket client
                    await websocket.send_text(message["data"])
        except asyncio.CancelledError:
            pass
        except Exception:
            # Connection closed or error
            pass
        finally:
            await pubsub.unsubscribe(channel_name)
            await pubsub.close()

    redis_task = asyncio.create_task(redis_listener())

    # 6. Fetch and transmit last 50 messages from history
    try:
        async with SessionLocal() as db:
            history_result = await db.execute(
                select(ChatMessage)
                .options(joinedload(ChatMessage.user).joinedload(User.profile))
                .where(ChatMessage.event_id == event_id)
                .order_by(ChatMessage.created_at.asc())
                .limit(50)
            )
            history_messages = history_result.scalars().all()
            history_payload = {
                "type": "history",
                "messages": [
                    {
                        "id": str(msg.id),
                        "event_id": str(msg.event_id),
                        "user_id": str(msg.user_id),
                        "user_name": msg.user.profile.full_name
                        if msg.user.profile
                        else msg.user.email,
                        "content": msg.content,
                        "created_at": msg.created_at.isoformat(),
                    }
                    for msg in history_messages
                ],
            }
            await websocket.send_json(history_payload)

        # 7. Listen for new messages from client
        while True:
            data = await websocket.receive_text()
            try:
                msg_json = json.loads(data)
                content = msg_json.get("content", "").strip()
            except Exception:
                continue

            if not content:
                continue

            # Save message to DB
            async with SessionLocal() as db:
                chat_msg = ChatMessage(
                    event_id=event_id, user_id=user_id, content=content
                )
                db.add(chat_msg)
                await db.commit()
                await db.refresh(chat_msg)

                broadcast_payload = {
                    "type": "message",
                    "id": str(chat_msg.id),
                    "event_id": str(event_id),
                    "user_id": str(user_id),
                    "user_name": user_name,
                    "content": content,
                    "created_at": chat_msg.created_at.isoformat(),
                }

            # Publish to Redis channel (which triggers redis_listener on all connections)
            await redis_client.publish(channel_name, json.dumps(broadcast_payload))

    except WebSocketDisconnect:
        pass
    finally:
        # Cancel Redis listener and cleanup connections
        redis_task.cancel()
        await asyncio.gather(redis_task, return_exceptions=True)
