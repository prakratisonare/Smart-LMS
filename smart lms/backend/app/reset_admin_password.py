
from getpass import getpass
from pwdlib import PasswordHash
from database import SessionLocal
import models

email = "admin@smartlms.com"
password_hash = PasswordHash.recommended()

password = getpass("Enter your NEW admin password: ")

if len(password) < 8:
    raise ValueError("Password must be at least 8 characters.")

db = SessionLocal()

try:
    admin = db.query(models.User).filter(
        models.User.email == email,
        models.User.role == "admin",
    ).first()

    if not admin:
        print("Admin account not found.")
    else:
        admin.hashed_password = password_hash.hash(password)
        db.commit()
        print("Admin password reset successfully!")
finally:
    db.close()
