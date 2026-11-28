
from getpass import getpass

from sqlalchemy.orm import Session
from pwdlib import PasswordHash

import models
from database import SessionLocal

password_hash = PasswordHash.recommended()

email = input("Admin email: ").strip().lower()
full_name = input("Admin full name: ").strip()
password = getpass("Admin password (minimum 8 characters): ")

if len(password) < 8:
    raise ValueError("Password must be at least 8 characters.")

db: Session = SessionLocal()

try:
    existing_user = (
        db.query(models.User)
        .filter(models.User.email == email)
        .first()
    )

    if existing_user:
        print("This email already exists. No account was created.")
    else:
        admin = models.User(
            full_name=full_name,
            email=email,
            hashed_password=password_hash.hash(password),
            role="admin",
        )

        db.add(admin)
        db.commit()

        print("Admin account created successfully!")

finally:
    db.close()
