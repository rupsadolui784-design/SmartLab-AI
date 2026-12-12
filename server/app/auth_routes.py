from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .database import SessionLocal
from .models import User
from .schemas import (
    LoginRequest,
    LoginResponse,
    SignupRequest,
    SignupResponse,
    CreateUserRequest,
    UserOut,
)
from .auth import (
    hash_password,
    verify_password,
)


# =========================================================
# ROUTER
# =========================================================

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


# =========================================================
# DATABASE DEPENDENCY
# =========================================================

def get_db():

    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()


# =========================================================
# LOG IN
# =========================================================

@router.post(
    "/login",
    response_model=LoginResponse
)
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db)
):

    username = credentials.username.strip()

    if not username:
        raise HTTPException(
            status_code=400,
            detail="Username is required."
        )

    if not credentials.password:
        raise HTTPException(
            status_code=400,
            detail="Password is required."
        )

    user = (
        db.query(User)
        .filter(
            User.username == username
        )
        .first()
    )

    if user is None:

        raise HTTPException(
            status_code=401,
            detail="Invalid username or password."
        )

    if not user.is_active:

        raise HTTPException(
            status_code=403,
            detail="This account has been deactivated."
        )

    if not verify_password(
        credentials.password,
        user.password_hash
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid username or password."
        )

    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
    }


# =========================================================
# SIGN UP
# =========================================================

@router.post(
    "/signup",
    response_model=SignupResponse
)
def signup(
    signup_data: SignupRequest,
    db: Session = Depends(get_db)
):

    full_name = signup_data.full_name.strip()
    username = signup_data.username.strip()

    # -----------------------------------------------------
    # FULL NAME
    # -----------------------------------------------------

    if not full_name:

        raise HTTPException(
            status_code=400,
            detail="Full name is required."
        )

    # -----------------------------------------------------
    # USERNAME
    # -----------------------------------------------------

    if not username:

        raise HTTPException(
            status_code=400,
            detail="Username is required."
        )

    if len(username) < 3:

        raise HTTPException(
            status_code=400,
            detail="Username must contain at least 3 characters."
        )

    # -----------------------------------------------------
    # PASSWORD
    # -----------------------------------------------------

    if len(signup_data.password) < 6:

        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 6 characters."
        )

    # -----------------------------------------------------
    # CONFIRM PASSWORD
    # -----------------------------------------------------

    if (
        signup_data.password
        != signup_data.confirm_password
    ):

        raise HTTPException(
            status_code=400,
            detail="Passwords do not match."
        )

    # -----------------------------------------------------
    # CHECK USERNAME
    # -----------------------------------------------------

    existing_user = (
        db.query(User)
        .filter(
            User.username == username
        )
        .first()
    )

    if existing_user:

        raise HTTPException(
            status_code=409,
            detail="This username is already registered."
        )

    # -----------------------------------------------------
    # CREATE TECHNICIAN
    #
    # IMPORTANT:
    # Public signup can ONLY create teacher accounts.
    # -----------------------------------------------------

    new_user = User(

        username=username,

        password_hash=hash_password(
            signup_data.password
        ),

        full_name=full_name,

        role="teacher",

        is_active=1
    )

    db.add(new_user)

    db.commit()

    db.refresh(new_user)

    return {
        "id": new_user.id,
        "username": new_user.username,
        "full_name": new_user.full_name,
        "role": new_user.role,
    }


# =========================================================
# ADMIN - CREATE TECHNICIAN
# =========================================================

@router.post(
    "/admin/create-user",
    response_model=UserOut
)
def admin_create_user(
    user_data: CreateUserRequest,
    db: Session = Depends(get_db)
):

    username = user_data.username.strip()
    full_name = user_data.full_name.strip()

    if not username:

        raise HTTPException(
            status_code=400,
            detail="Username is required."
        )

    if not full_name:

        raise HTTPException(
            status_code=400,
            detail="Full name is required."
        )

    if len(user_data.password) < 6:

        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 6 characters."
        )

    existing_user = (
        db.query(User)
        .filter(
            User.username == username
        )
        .first()
    )

    if existing_user:

        raise HTTPException(
            status_code=409,
            detail="Username already exists."
        )

    new_user = User(

        username=username,

        password_hash=hash_password(
            user_data.password
        ),

        full_name=full_name,

        role="teacher",

        is_active=1
    )

    db.add(new_user)

    db.commit()

    db.refresh(new_user)

    return new_user


# =========================================================
# GET USERS
# =========================================================

@router.get(
    "/users",
    response_model=list[UserOut]
)
def get_users(
    db: Session = Depends(get_db)
):

    return (
        db.query(User)
        .order_by(User.id)
        .all()
    )


# =========================================================
# DEACTIVATE USER
# =========================================================

@router.patch(
    "/users/{user_id}/deactivate"
)
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db)
):

    user = (
        db.query(User)
        .filter(
            User.id == user_id
        )
        .first()
    )

    if user is None:

        raise HTTPException(
            status_code=404,
            detail="User not found."
        )

    if user.role == "admin":

        raise HTTPException(
            status_code=400,
            detail="Admin accounts cannot be deactivated."
        )

    user.is_active = 0

    db.commit()

    return {
        "message": "User deactivated successfully."
    }


# =========================================================
# ACTIVATE USER
# =========================================================

@router.patch(
    "/users/{user_id}/activate"
)
def activate_user(
    user_id: int,
    db: Session = Depends(get_db)
):

    user = (
        db.query(User)
        .filter(
            User.id == user_id
        )
        .first()
    )

    if user is None:

        raise HTTPException(
            status_code=404,
            detail="User not found."
        )

    user.is_active = 1

    db.commit()

    return {
        "message": "User activated successfully."
    }