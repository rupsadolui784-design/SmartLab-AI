from getpass import getpass

from .database import Base, engine, SessionLocal
from .models import User
from .auth import hash_password


# =========================================================
# CREATE DATABASE TABLES
# =========================================================

Base.metadata.create_all(bind=engine)


# =========================================================
# INITIAL ADMIN SETUP
# =========================================================

def create_admin():

    db = SessionLocal()

    try:
        print()
        print("=" * 55)
        print("        SMARTLAB AI - INITIAL ADMIN SETUP")
        print("=" * 55)
        print()

        existing_admin = (
            db.query(User)
            .filter(User.role == "admin")
            .first()
        )

        if existing_admin:
            print(
                "An Admin account already exists."
            )
            print(
                f"Username: {existing_admin.username}"
            )
            print()
            print(
                "No new Admin account was created."
            )
            return

        # -------------------------------------------------
        # USERNAME
        # -------------------------------------------------

        while True:

            username = input(
                "Choose Admin username: "
            ).strip()

            if not username:
                print(
                    "Username cannot be empty."
                )
                continue

            existing_user = (
                db.query(User)
                .filter(User.username == username)
                .first()
            )

            if existing_user:
                print(
                    "That username already exists."
                )
                continue

            break

        # -------------------------------------------------
        # FULL NAME
        # -------------------------------------------------

        while True:

            full_name = input(
                "Enter Admin full name: "
            ).strip()

            if full_name:
                break

            print(
                "Full name cannot be empty."
            )

        # -------------------------------------------------
        # PASSWORD
        # -------------------------------------------------

        while True:

            password = getpass(
                "Choose Admin password: "
            )

            if not password:
                print(
                    "Password cannot be empty."
                )
                continue

            confirm_password = getpass(
                "Confirm Admin password: "
            )

            if password != confirm_password:
                print(
                    "Passwords do not match."
                )
                print()
                continue

            if len(password) < 6:
                print(
                    "Password must contain at least 6 characters."
                )
                print()
                continue

            break

        # -------------------------------------------------
        # HASH PASSWORD
        # -------------------------------------------------

        password_hash = hash_password(
            password
        )

        # -------------------------------------------------
        # CREATE ADMIN
        # -------------------------------------------------

        admin = User(
            username=username,
            password_hash=password_hash,
            full_name=full_name,
            role="admin",
            is_active=1
        )

        db.add(admin)
        db.commit()

        print()
        print("=" * 55)
        print("Admin account created successfully.")
        print("=" * 55)
        print()
        print(
            f"Username : {username}"
        )
        print(
            f"Full name: {full_name}"
        )
        print(
            "Role     : admin"
        )
        print()
        print(
            "You can now start SmartLab AI and log in."
        )
        print()

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()