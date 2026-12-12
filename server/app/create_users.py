
from .database import SessionLocal
from .models import User
from .auth import hash_password


def create_user(
    username,
    password,
    full_name,
    role
):
    db = SessionLocal()

    try:
        existing = (
            db.query(User)
            .filter(User.username == username)
            .first()
        )

        if existing:
            print(
                f"User '{username}' already exists."
            )
            return

        user = User(
            username=username,
            password_hash=hash_password(password),
            full_name=full_name,
            role=role,
            is_active=1
        )

        db.add(user)
        db.commit()

        print(
            f"Created {role}: {username}"
        )

    finally:
        db.close()
