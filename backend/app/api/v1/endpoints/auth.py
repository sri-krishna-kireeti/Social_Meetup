from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core import security
from app.core.config import settings
from app.db.session import get_db
from app.models.user import User
from app.models.profile import Profile
from app.schemas.user import UserCreate, UserLogin, UserResponse, Token
from app.api import deps

router = APIRouter()


@router.post(
    "/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
async def signup(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    """
    Register a new user. Initializes an empty profile automatically.
    """
    # Check if email exists
    email_result = await db.execute(select(User).where(User.email == user_in.email))
    if email_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    # Check if mobile exists
    mobile_result = await db.execute(select(User).where(User.mobile == user_in.mobile))
    if mobile_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Mobile number already registered")

    # Create User
    db_user = User(
        email=user_in.email,
        mobile=user_in.mobile,
        hashed_password=security.get_password_hash(user_in.password),
    )
    db.add(db_user)
    await db.flush()  # Populates db_user.id

    # Create Profile (Automatically link to User)
    # Extracts first name from email as placeholder for full_name
    default_name = user_in.email.split("@")[0].capitalize()
    db_profile = Profile(user_id=db_user.id, full_name=default_name, interests=[])
    db.add(db_profile)

    # Commit is handled automatically by get_db yield block, but we commit here for session cleanup
    await db.commit()
    await db.refresh(db_user)

    # Eagerly load the profile for the response
    from sqlalchemy.orm import selectinload

    res = await db.execute(
        select(User).options(selectinload(User.profile)).where(User.id == db_user.id)
    )
    return res.scalar_one()


@router.post("/login", response_model=Token)
async def login_json(user_in: UserLogin, db: AsyncSession = Depends(get_db)):
    """
    Login using email and password via JSON payload.
    """
    result = await db.execute(select(User).where(User.email == user_in.email))
    user = result.scalar_one_or_none()
    if not user or not security.verify_password(user_in.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return {
        "access_token": security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        "token_type": "bearer",
    }


@router.post("/login-form", response_model=Token)
async def login_form(
    form_data: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)
):
    """
    OAuth2 compatible token login, for Swagger UI compatibility.
    Accepts username (which maps to email) and password.
    """
    result = await db.execute(select(User).where(User.email == form_data.username))
    user = result.scalar_one_or_none()
    if not user or not security.verify_password(
        form_data.password, user.hashed_password
    ):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return {
        "access_token": security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        "token_type": "bearer",
    }


@router.post("/verify-email")
async def verify_email(
    code: str,
    current_user: User = Depends(deps.get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Verify email with code. For MVP local development, any 6-digit code acts as successful verification.
    """
    if len(code) != 6:
        raise HTTPException(status_code=400, detail="Invalid verification code")

    current_user.is_email_verified = True
    db.add(current_user)
    await db.commit()
    return {"message": "Email verified successfully"}


@router.post("/verify-otp")
async def verify_otp(
    otp: str,
    current_user: User = Depends(deps.get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Verify mobile OTP. For MVP local development, any 6-digit code acts as successful verification.
    """
    if len(otp) != 6:
        raise HTTPException(status_code=400, detail="Invalid OTP")

    current_user.is_mobile_verified = True
    db.add(current_user)
    await db.commit()
    return {"message": "Mobile number verified successfully"}
