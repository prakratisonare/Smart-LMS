
from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session, joinedload
from pwdlib import PasswordHash
import jwt
from datetime import datetime, timedelta, timezone
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from schemas import UserLogin
from pydantic import BaseModel
from typing import Literal
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pathlib import Path
from uuid import uuid4

from database import Base, engine, get_db
import models

from schemas import (
    UserCreate,
    UserResponse,
    UserLogin,
    CourseCreate,
    CourseResponse,
    EnrollmentResponse,
    TeacherCreate,
    EnrollmentDecision,
)





# Initialize the application FIRST
app = FastAPI(
    title="Smart LMS API",
    description="AI-Powered Learning Management System",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

password_hash = PasswordHash.recommended()
SECRET_KEY = "smart-lms-dev-secret-change-before-deployment"
ALGORITHM = "HS256"
bearer_scheme = HTTPBearer()
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )
        user_id = payload.get("sub")

        if user_id is None:
            raise credentials_error

        user_id = int(user_id)

    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise credentials_error

    user = (
        db.query(models.User)
        .filter(models.User.id == user_id)
        .first()
    )

    if user is None:
        raise credentials_error

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive",
        )

    return user
def require_role(*allowed_roles: str):
    def role_checker(
        current_user: models.User = Depends(get_current_user),
    ):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource",
            )
        return current_user

    return role_checker

# Create database tables
Base.metadata.create_all(bind=engine)


@app.get("/")
def home():
    return {
        "message": "Welcome to Smart LMS!",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post(
    "/users",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_user(
    user: UserCreate,
    db: Session = Depends(get_db),
):
    existing_user = (
        db.query(models.User)
        .filter(models.User.email == user.email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    new_user = models.User(
        full_name=user.full_name,
        email=user.email,
        hashed_password=password_hash.hash(user.password),
        role="student",
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user
@app.post("/login")
def login(user: UserLogin, db: Session = Depends(get_db)):
    existing_user = (
        db.query(models.User)
        .filter(models.User.email == user.email)
        .first()
    )

    if not existing_user or not password_hash.verify(
        user.password, existing_user.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not existing_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive",
        )

    payload = {
        "sub": str(existing_user.id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=60),
    }

    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": existing_user.id,
            "full_name": existing_user.full_name,
            "email": existing_user.email,
            "role": existing_user.role,
        },
    }
@app.get("/me", response_model=UserResponse)
def read_my_profile(
    current_user: models.User = Depends(get_current_user),
):
    return current_user
@app.get("/admin-check")
def admin_check(
    current_user: models.User = Depends(require_role("admin")),
):
    return {
        "message": "Admin access granted",
        "user": current_user.full_name,
        "role": current_user.role,
    }

@app.post("/admin/teachers", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_teacher(
    teacher: TeacherCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    existing_user = (
        db.query(models.User)
        .filter(models.User.email == teacher.email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    new_teacher = models.User(
        full_name=teacher.full_name,
        email=teacher.email,
        hashed_password=password_hash.hash(teacher.password),
        role="teacher",
    )

    db.add(new_teacher)
    db.commit()
    db.refresh(new_teacher)

    return new_teacher

# Create a course — teachers only
@app.post(
    "/courses",
    response_model=CourseResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_course(
    course: CourseCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    new_course = models.Course(
        title=course.title,
        description=course.description,
        teacher_id=current_user.id,
    )

    db.add(new_course)
    db.commit()
    db.refresh(new_course)

    return new_course


# View all available courses — authenticated users
@app.get("/courses", response_model=list[CourseResponse])
def get_courses(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return db.query(models.Course).order_by(models.Course.id.desc()).all()



# Submit an enrollment request for the logged-in student
@app.post(
    "/courses/{course_id}/enroll",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def enroll_in_course(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    course = (
        db.query(models.Course)
        .filter(models.Course.id == course_id)
        .first()
    )

    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )

    existing_enrollment = (
        db.query(models.Enrollment)
        .filter(
            models.Enrollment.student_id == current_user.id,
            models.Enrollment.course_id == course_id,
        )
        .first()
    )

    if existing_enrollment:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already requested or joined this course",
        )

    enrollment = models.Enrollment(
        student_id=current_user.id,
        course_id=course_id,
        status="pending",
    )

    db.add(enrollment)
    db.commit()
    db.refresh(enrollment)

    return enrollment


# View courses approved for the logged-in student
@app.get("/my-courses", response_model=list[CourseResponse])
def get_my_courses(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    return (
        db.query(models.Course)
        .join(models.Enrollment)
        .filter(
            models.Enrollment.student_id == current_user.id,
            models.Enrollment.status == "approved",
        )
        .order_by(models.Course.id.desc())
        .all()
    )

# Get all enrollment statuses for the logged-in student
@app.get("/my-enrollments")
def get_my_enrollments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    enrollments = (
        db.query(models.Enrollment)
        .filter(models.Enrollment.student_id == current_user.id)
        .order_by(models.Enrollment.id.desc())
        .all()
    )

    return [
        {
            "enrollment_id": enrollment.id,
            "course_id": enrollment.course_id,
            "status": enrollment.status,
        }
        for enrollment in enrollments
    ]


# View pending enrollment requests for the logged-in teacher's courses
@app.get("/teacher/enrollment-requests")
def get_teacher_enrollment_requests(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    requests = (
        db.query(models.Enrollment)
        .join(models.Course)
        .filter(
            models.Course.teacher_id == current_user.id,
            models.Enrollment.status == "pending",
        )
        .options(
            joinedload(models.Enrollment.student),
            joinedload(models.Enrollment.course),
        )
        .order_by(models.Enrollment.id.desc())
        .all()
    )

    return [
        {
            "enrollment_id": request.id,
            "student_id": request.student_id,
            "student_name": request.student.full_name,
            "student_email": request.student.email,
            "course_id": request.course_id,
            "course_title": request.course.title,
            "status": request.status,
            "requested_at": request.enrolled_at,
        }
        for request in requests
    ]


# Approve or reject an enrollment request
@app.patch("/teacher/enrollment-requests/{enrollment_id}")
def decide_enrollment_request(
    enrollment_id: int,
    decision: EnrollmentDecision,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    enrollment = (
        db.query(models.Enrollment)
        .join(models.Course)
        .filter(
            models.Enrollment.id == enrollment_id,
            models.Course.teacher_id == current_user.id,
        )
        .first()
    )

    if enrollment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment request not found for your courses",
        )

    if enrollment.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This enrollment request has already been processed",
        )

    enrollment.status = decision.status
    db.commit()
    db.refresh(enrollment)

    return {
        "message": f"Enrollment {decision.status} successfully",
        "enrollment_id": enrollment.id,
        "status": enrollment.status,
    }


# Course materials: PDFs uploaded by a teacher for their own course.
MATERIALS_DIR = Path(__file__).resolve().parent / "uploads" / "course_materials"
MATERIALS_DIR.mkdir(parents=True, exist_ok=True)

ASSIGNMENTS_DIR = Path(__file__).resolve().parent / "uploads" / "assignment_submissions"
ASSIGNMENTS_DIR.mkdir(parents=True, exist_ok=True)

PROFILE_PHOTOS_DIR = Path(__file__).resolve().parent / "uploads" / "profile_photos"
PROFILE_PHOTOS_DIR.mkdir(parents=True, exist_ok=True)


@app.post("/courses/{course_id}/materials", status_code=status.HTTP_201_CREATED)
async def upload_course_material(
    course_id: int,
    title: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    course = (
        db.query(models.Course)
        .filter(
            models.Course.id == course_id,
            models.Course.teacher_id == current_user.id,
        )
        .first()
    )
    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found or you do not own this course",
        )

    original_name = Path(file.filename or "upload").name
    if Path(original_name).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF files are allowed",
        )

    stored_name = f"{uuid4().hex}.pdf"
    destination = MATERIALS_DIR / stored_name
    try:
        content = await file.read()
        if not content.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="The uploaded file does not appear to be a valid PDF",
            )
        # Keep a reasonable initial limit for uploaded teaching materials.
        if len(content) > 20 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="PDF must be 20 MB or smaller",
            )
        destination.write_bytes(content)

        material = models.CourseMaterial(
            title=title.strip(),
            filename=original_name,
            file_path=str(destination),
            course_id=course.id,
        )
        db.add(material)
        db.commit()
        db.refresh(material)
    except Exception:
        if destination.exists():
            destination.unlink()
        db.rollback()
        raise
    finally:
        await file.close()

    return {
        "id": material.id,
        "title": material.title,
        "filename": material.filename,
        "course_id": material.course_id,
        "uploaded_at": material.uploaded_at,
    }


@app.get("/courses/{course_id}/materials")
def list_course_materials(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    course = db.query(models.Course).filter(models.Course.id == course_id).first()
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")

    # The course's teacher can view its materials; students need approved enrollment.
    if current_user.role == "teacher":
        if course.teacher_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not own this course")
    elif current_user.role == "student":
        enrollment = (
            db.query(models.Enrollment)
            .filter(
                models.Enrollment.course_id == course_id,
                models.Enrollment.student_id == current_user.id,
                models.Enrollment.status == "approved",
            )
            .first()
        )
        if enrollment is None:
            raise HTTPException(status_code=403, detail="Approved enrollment is required")
    else:
        raise HTTPException(status_code=403, detail="This role cannot access course materials")

    materials = (
        db.query(models.CourseMaterial)
        .filter(models.CourseMaterial.course_id == course_id)
        .order_by(models.CourseMaterial.id.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "title": item.title,
            "filename": item.filename,
            "course_id": item.course_id,
            "uploaded_at": item.uploaded_at,
        }
        for item in materials
    ]


@app.get("/materials/{material_id}/download")
def download_course_material(
    material_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    material = (
        db.query(models.CourseMaterial)
        .filter(models.CourseMaterial.id == material_id)
        .first()
    )
    if material is None:
        raise HTTPException(status_code=404, detail="Material not found")

    course = db.query(models.Course).filter(models.Course.id == material.course_id).first()
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")

    if current_user.role == "teacher":
        if course.teacher_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not own this course")
    elif current_user.role == "student":
        enrollment = (
            db.query(models.Enrollment)
            .filter(
                models.Enrollment.course_id == course.id,
                models.Enrollment.student_id == current_user.id,
                models.Enrollment.status == "approved",
            )
            .first()
        )
        if enrollment is None:
            raise HTTPException(status_code=403, detail="Approved enrollment is required")
    else:
        raise HTTPException(status_code=403, detail="This role cannot download course materials")

    file_path = Path(material.file_path).resolve()
    if not file_path.is_file() or file_path.parent != MATERIALS_DIR.resolve():
        raise HTTPException(status_code=404, detail="Stored PDF file not found")

    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=material.filename,
    )


# ---------------------------------------------------------------------------
# Assignments and student submissions
# ---------------------------------------------------------------------------

@app.post("/courses/{course_id}/assignments", status_code=status.HTTP_201_CREATED)
def create_assignment(
    course_id: int,
    title: str = Form(...),
    description: str = Form(...),
    due_date: datetime | None = Form(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    course = (
        db.query(models.Course)
        .filter(
            models.Course.id == course_id,
            models.Course.teacher_id == current_user.id,
        )
        .first()
    )
    if course is None:
        raise HTTPException(
            status_code=404,
            detail="Course not found or you do not own this course",
        )

    if not title.strip():
        raise HTTPException(status_code=400, detail="Assignment title is required")

    assignment = models.Assignment(
        title=title.strip(),
        description=description.strip(),
        due_date=due_date,
        course_id=course.id,
        teacher_id=current_user.id,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)

    return {
        "id": assignment.id,
        "title": assignment.title,
        "description": assignment.description,
        "due_date": assignment.due_date,
        "course_id": assignment.course_id,
        "created_at": assignment.created_at,
    }


@app.get("/courses/{course_id}/assignments")
def list_course_assignments(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    course = db.query(models.Course).filter(models.Course.id == course_id).first()
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")

    if current_user.role == "teacher":
        if course.teacher_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not own this course")
    elif current_user.role == "student":
        enrollment = (
            db.query(models.Enrollment)
            .filter(
                models.Enrollment.course_id == course_id,
                models.Enrollment.student_id == current_user.id,
                models.Enrollment.status == "approved",
            )
            .first()
        )
        if enrollment is None:
            raise HTTPException(status_code=403, detail="Approved enrollment is required")
    else:
        raise HTTPException(status_code=403, detail="This role cannot access assignments")

    assignments = (
        db.query(models.Assignment)
        .filter(models.Assignment.course_id == course_id)
        .order_by(models.Assignment.id.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "title": item.title,
            "description": item.description,
            "due_date": item.due_date,
            "course_id": item.course_id,
            "created_at": item.created_at,
        }
        for item in assignments
    ]


@app.post("/assignments/{assignment_id}/submissions", status_code=status.HTTP_201_CREATED)
async def submit_assignment(
    assignment_id: int,
    answer_text: str = Form(""),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    assignment = (
        db.query(models.Assignment)
        .filter(models.Assignment.id == assignment_id)
        .first()
    )
    if assignment is None:
        raise HTTPException(status_code=404, detail="Assignment not found")

    enrollment = (
        db.query(models.Enrollment)
        .filter(
            models.Enrollment.course_id == assignment.course_id,
            models.Enrollment.student_id == current_user.id,
            models.Enrollment.status == "approved",
        )
        .first()
    )
    if enrollment is None:
        raise HTTPException(status_code=403, detail="Approved enrollment is required")

    if not answer_text.strip() and file is None:
        raise HTTPException(
            status_code=400,
            detail="Provide an answer or attach a file",
        )

    stored_path = None
    original_name = None
    try:
        if file is not None:
            original_name = Path(file.filename or "submission").name
            suffix = Path(original_name).suffix.lower()
            if suffix not in {".pdf", ".doc", ".docx", ".txt", ".zip"}:
                raise HTTPException(
                    status_code=415,
                    detail="Allowed file types: PDF, DOC, DOCX, TXT, ZIP",
                )
            content = await file.read()
            if len(content) > 20 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="File must be 20 MB or smaller")
            if not content:
                raise HTTPException(status_code=400, detail="Uploaded file is empty")

            stored_name = f"{uuid4().hex}{suffix}"
            destination = ASSIGNMENTS_DIR / stored_name
            destination.write_bytes(content)
            stored_path = str(destination)

        submission = models.AssignmentSubmission(
            assignment_id=assignment.id,
            student_id=current_user.id,
            answer_text=answer_text.strip() or None,
            filename=original_name,
            file_path=stored_path,
        )
        db.add(submission)
        db.commit()
        db.refresh(submission)
    except Exception:
        if stored_path:
            stored_file = Path(stored_path)
            if stored_file.exists():
                stored_file.unlink()
        db.rollback()
        raise
    finally:
        if file is not None:
            await file.close()

    return {
        "id": submission.id,
        "assignment_id": submission.assignment_id,
        "student_id": submission.student_id,
        "answer_text": submission.answer_text,
        "filename": submission.filename,
        "submitted_at": submission.submitted_at,
        "status": submission.status,
    }


@app.get("/teacher/assignments/{assignment_id}/submissions")
def list_assignment_submissions(
    assignment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    assignment = (
        db.query(models.Assignment)
        .filter(
            models.Assignment.id == assignment_id,
            models.Assignment.teacher_id == current_user.id,
        )
        .first()
    )
    if assignment is None:
        raise HTTPException(
            status_code=404,
            detail="Assignment not found for your courses",
        )

    submissions = (
        db.query(models.AssignmentSubmission)
        .filter(models.AssignmentSubmission.assignment_id == assignment_id)
        .order_by(models.AssignmentSubmission.submitted_at.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "assignment_id": item.assignment_id,
            "student_id": item.student_id,
            "student_name": item.student.full_name,
            "student_email": item.student.email,
            "answer_text": item.answer_text,
            "filename": item.filename,
            "submitted_at": item.submitted_at,
            "status": item.status,
            "marks": item.marks,
            "feedback": item.feedback,
        }
        for item in submissions
    ]


@app.patch("/teacher/submissions/{submission_id}/grade")
def grade_assignment_submission(
    submission_id: int,
    marks: float = Form(...),
    feedback: str = Form(""),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("teacher")),
):
    submission = (
        db.query(models.AssignmentSubmission)
        .join(models.Assignment)
        .filter(
            models.AssignmentSubmission.id == submission_id,
            models.Assignment.teacher_id == current_user.id,
        )
        .first()
    )
    if submission is None:
        raise HTTPException(status_code=404, detail="Submission not found for your courses")
    if marks < 0 or marks > 100:
        raise HTTPException(status_code=400, detail="Marks must be between 0 and 100")

    submission.marks = marks
    submission.feedback = feedback.strip() or None
    submission.status = "graded"
    db.commit()
    db.refresh(submission)

    return {
        "message": "Submission graded successfully",
        "submission_id": submission.id,
        "marks": submission.marks,
        "feedback": submission.feedback,
        "status": submission.status,
    }


@app.get("/assignments/{assignment_id}/my-submission")
def get_my_assignment_submission(
    assignment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    submission = (
        db.query(models.AssignmentSubmission)
        .filter(
            models.AssignmentSubmission.assignment_id == assignment_id,
            models.AssignmentSubmission.student_id == current_user.id,
        )
        .order_by(models.AssignmentSubmission.id.desc())
        .first()
    )
    if submission is None:
        raise HTTPException(status_code=404, detail="You have not submitted this assignment")

    return {
        "id": submission.id,
        "assignment_id": submission.assignment_id,
        "answer_text": submission.answer_text,
        "filename": submission.filename,
        "submitted_at": submission.submitted_at,
        "status": submission.status,
        "marks": submission.marks,
        "feedback": submission.feedback,
    }


# ---------------------------------------------------------------------------
# User profile photo endpoints
# ---------------------------------------------------------------------------

@app.get("/me/profile-photo")
def get_my_profile_photo(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    photo = db.query(models.UserProfilePhoto).filter(
        models.UserProfilePhoto.user_id == current_user.id
    ).first()
    return {"photo_url": f"/profile-photos/{photo.filename}" if photo else None}


@app.post("/me/profile-photo", status_code=status.HTTP_200_OK)
async def upload_my_profile_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    allowed = {".jpg", ".jpeg", ".png", ".webp"}
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in allowed:
        raise HTTPException(status_code=415, detail="Upload a JPG, PNG, or WEBP image")

    content = await file.read()
    if not content or len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image must be between 1 byte and 5 MB")

    valid_image = (
        (suffix in {".jpg", ".jpeg"} and content.startswith(b"\xff\xd8\xff"))
        or (suffix == ".png" and content.startswith(b"\x89PNG\r\n\x1a\n"))
        or (suffix == ".webp" and content.startswith(b"RIFF") and content[8:12] == b"WEBP")
    )
    if not valid_image:
        raise HTTPException(status_code=415, detail="The uploaded file is not a valid supported image")

    filename = f"{uuid4().hex}{suffix}"
    destination = PROFILE_PHOTOS_DIR / filename
    destination.write_bytes(content)
    photo = db.query(models.UserProfilePhoto).filter(
        models.UserProfilePhoto.user_id == current_user.id
    ).first()
    old_path = Path(photo.file_path) if photo else None
    if photo:
        photo.filename = filename
        photo.file_path = str(destination)
        photo.updated_at = datetime.utcnow()
    else:
        photo = models.UserProfilePhoto(
            user_id=current_user.id, filename=filename, file_path=str(destination)
        )
        db.add(photo)
    try:
        db.commit()
    except Exception:
        db.rollback()
        destination.unlink(missing_ok=True)
        raise
    if old_path and old_path.is_file() and old_path.parent == PROFILE_PHOTOS_DIR.resolve():
        old_path.unlink(missing_ok=True)
    return {"message": "Profile photo updated", "photo_url": f"/profile-photos/{filename}"}


@app.delete("/me/profile-photo")
def delete_my_profile_photo(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    photo = db.query(models.UserProfilePhoto).filter(
        models.UserProfilePhoto.user_id == current_user.id
    ).first()
    if photo is None:
        return {"message": "No profile photo to delete", "photo_url": None}
    file_path = Path(photo.file_path)
    db.delete(photo)
    db.commit()
    if file_path.is_file() and file_path.parent == PROFILE_PHOTOS_DIR.resolve():
        file_path.unlink(missing_ok=True)
    return {"message": "Profile photo removed", "photo_url": None}


@app.get("/profile-photos/{filename}")
def serve_profile_photo(filename: str):
    # Filenames are random UUIDs; only the opaque image URL is exposed to the UI.
    safe_name = Path(filename).name
    file_path = (PROFILE_PHOTOS_DIR / safe_name).resolve()
    if file_path.parent != PROFILE_PHOTOS_DIR.resolve() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Profile photo not found")
    media_types = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
    return FileResponse(file_path, media_type=media_types.get(file_path.suffix.lower(), "application/octet-stream"))


# ---------------------------------------------------------------------------
# Optional face-registration service integration
# The FaceNet model runs in a separate Python 3.11 service on port 8002.
# Only the resulting embedding is stored here; submitted camera samples are
# processed in memory by that service and are not saved as image files.
# ---------------------------------------------------------------------------

import json
import numpy as np
import urllib.request
import urllib.error
import uuid

FACE_SERVICE_URL = "http://127.0.0.1:8002/compute-embedding"


def _request_face_embedding(image_files: list[tuple[str, bytes, str]]) -> list[float]:
    boundary = "----SmartLMS" + uuid.uuid4().hex
    body_parts = []
    for filename, content, content_type in image_files:
        body_parts.append(f"--{boundary}\r\n".encode())
        body_parts.append(
            f'Content-Disposition: form-data; name="files"; filename="{filename}"\r\n'.encode()
        )
        body_parts.append(f"Content-Type: {content_type}\r\n\r\n".encode())
        body_parts.append(content)
        body_parts.append(b"\r\n")
    body_parts.append(f"--{boundary}--\r\n".encode())
    request = urllib.request.Request(
        FACE_SERVICE_URL,
        data=b"".join(body_parts),
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        raise HTTPException(
            status_code=503,
            detail="Face processing service is not running. Start face_service.py in the smartlms-face environment.",
        ) from exc
    except (ValueError, KeyError) as exc:
        raise HTTPException(status_code=502, detail="Face processing service returned an invalid response") from exc

    embedding = result.get("embedding")
    if not isinstance(embedding, list) or len(embedding) != 512:
        raise HTTPException(status_code=502, detail="Face processing service returned an invalid embedding")
    return embedding


@app.get("/me/face-registration")
def get_my_face_registration(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    profile = db.query(models.StudentFaceProfile).filter(
        models.StudentFaceProfile.user_id == current_user.id
    ).first()
    return {
        "registered": profile is not None,
        "consent_recorded": profile is not None,
        "registered_at": profile.created_at if profile else None,
    }


@app.post("/me/face-registration", status_code=status.HTTP_201_CREATED)
async def register_my_face(
    consent: bool = Form(...),
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    if consent is not True:
        raise HTTPException(status_code=400, detail="Explicit consent is required")
    if len(files) != 5:
        raise HTTPException(status_code=400, detail="Exactly five face samples are required")

    image_files = []
    total_bytes = 0
    try:
        for index, upload in enumerate(files, start=1):
            suffix = Path(upload.filename or "").suffix.lower()
            if suffix not in {".jpg", ".jpeg", ".png", ".webp"}:
                raise HTTPException(status_code=415, detail="Face samples must be JPG, PNG, or WEBP images")
            content = await upload.read()
            total_bytes += len(content)
            if not content or len(content) > 5 * 1024 * 1024 or total_bytes > 20 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Each image must be under 5 MB and total upload under 20 MB")
            image_files.append((f"sample-{index}{suffix}", content, upload.content_type or "image/jpeg"))
    finally:
        for upload in files:
            await upload.close()

    embedding = _request_face_embedding(image_files)
    profile = db.query(models.StudentFaceProfile).filter(
        models.StudentFaceProfile.user_id == current_user.id
    ).first()
    now = datetime.utcnow()
    if profile:
        profile.embedding_json = json.dumps(embedding)
        profile.consent_at = now
        profile.updated_at = now
    else:
        profile = models.StudentFaceProfile(
            user_id=current_user.id,
            embedding_json=json.dumps(embedding),
            consent_at=now,
            created_at=now,
            updated_at=now,
        )
        db.add(profile)
    db.commit()
    db.refresh(profile)
    return {
        "message": "Face registration completed. Your sample images were processed and not retained.",
        "registered": True,
        "registered_at": profile.created_at,
    }


@app.delete("/me/face-registration")
def delete_my_face_registration(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("student")),
):
    profile = db.query(models.StudentFaceProfile).filter(
        models.StudentFaceProfile.user_id == current_user.id
    ).first()
    if profile:
        db.delete(profile)
        db.commit()
    return {"message": "Face embedding deleted and registration consent withdrawn.", "registered": False}


# ---------------------------------------------------------------------------
# Attendance sessions and FaceNet-based student check-in
# Images are processed in memory by the FaceNet service and are not persisted.
# ---------------------------------------------------------------------------

class AttendanceSessionCreate(BaseModel):
    course_id: int


def _request_single_face_embedding(filename: str, content: bytes, content_type: str) -> list[float]:
    boundary = "----SmartLMSScan" + uuid.uuid4().hex
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request(
        "http://127.0.0.1:8002/compute-single-embedding",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        try:
            detail = json.loads(exc.read().decode("utf-8")).get("detail", "Face scan failed")
        except Exception:
            detail = "Face scan failed"
        raise HTTPException(status_code=exc.code, detail=detail) from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise HTTPException(status_code=503, detail="Face processing service is unavailable") from exc
    embedding = result.get("embedding")
    if not isinstance(embedding, list) or len(embedding) != 512:
        raise HTTPException(status_code=502, detail="Face processing service returned an invalid embedding")
    return embedding


def _owned_attendance_session(session_id: int, teacher: models.User, db: Session):
    session = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.id == session_id,
        models.AttendanceSession.teacher_id == teacher.id,
    ).first()
    if session is None:
        raise HTTPException(status_code=404, detail="Attendance session not found")
    return session


@app.post("/teacher/attendance/sessions", status_code=status.HTTP_201_CREATED)
def start_attendance_session(
    payload: AttendanceSessionCreate,
    db: Session = Depends(get_db),
    teacher: models.User = Depends(require_role("teacher")),
):
    course = db.query(models.Course).filter(
        models.Course.id == payload.course_id, models.Course.teacher_id == teacher.id
    ).first()
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found for this teacher")
    active = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.course_id == course.id,
        models.AttendanceSession.status == "active",
    ).first()
    if active:
        raise HTTPException(status_code=409, detail="An attendance session is already active for this course")
    session = models.AttendanceSession(course_id=course.id, teacher_id=teacher.id, status="active")
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"session_id": session.id, "course_id": course.id, "course_title": course.title, "status": session.status, "started_at": session.started_at}


@app.get("/teacher/attendance/sessions/active")
def get_teacher_active_sessions(
    db: Session = Depends(get_db),
    teacher: models.User = Depends(require_role("teacher")),
):
    sessions = db.query(models.AttendanceSession).options(joinedload(models.AttendanceSession.course)).filter(
        models.AttendanceSession.teacher_id == teacher.id, models.AttendanceSession.status == "active"
    ).order_by(models.AttendanceSession.started_at.desc()).all()
    return [{"session_id": x.id, "course_id": x.course_id, "course_title": x.course.title, "started_at": x.started_at} for x in sessions]


@app.post("/teacher/attendance/sessions/{session_id}/close")
def close_attendance_session(
    session_id: int,
    db: Session = Depends(get_db),
    teacher: models.User = Depends(require_role("teacher")),
):
    session = _owned_attendance_session(session_id, teacher, db)
    if session.status == "closed":
        return {"message": "Attendance session is already closed", "session_id": session.id, "status": session.status}
    # Finalize the roster: anyone without a successful attendance record becomes absent.
    enrolled = db.query(models.Enrollment).filter(
        models.Enrollment.course_id == session.course_id, models.Enrollment.status == "approved"
    ).all()
    existing_ids = {r.student_id for r in db.query(models.AttendanceRecord).filter(
        models.AttendanceRecord.session_id == session.id
    ).all()}
    for enrollment in enrolled:
        if enrollment.student_id not in existing_ids:
            db.add(models.AttendanceRecord(
                session_id=session.id, student_id=enrollment.student_id, status="absent",
                marked_at=datetime.utcnow(), similarity=None
            ))
    session.status = "closed"
    session.ended_at = datetime.utcnow()
    db.commit()
    return {"message": "Attendance session closed and unmarked students finalized as ABSENT", "session_id": session.id, "status": session.status, "ended_at": session.ended_at}


@app.get("/teacher/attendance/sessions/{session_id}/records")
def get_attendance_roster(
    session_id: int,
    db: Session = Depends(get_db),
    teacher: models.User = Depends(require_role("teacher")),
):
    session = _owned_attendance_session(session_id, teacher, db)
    enrolled = db.query(models.Enrollment).options(joinedload(models.Enrollment.student)).filter(
        models.Enrollment.course_id == session.course_id, models.Enrollment.status == "approved"
    ).all()
    records = {r.student_id: r for r in db.query(models.AttendanceRecord).filter(models.AttendanceRecord.session_id == session.id).all()}
    attempts = {a.student_id: a.attempts for a in db.query(models.AttendanceAttempt).filter(models.AttendanceAttempt.session_id == session.id).all()}
    roster = []
    for enrollment in enrolled:
        student = enrollment.student
        record = records.get(student.id)
        roster.append({
            "student_id": student.id, "student_name": student.full_name, "email": student.email,
            "status": record.status if record else "not_scanned",
            "marked_at": record.marked_at if record else None,
            "similarity": record.similarity if record else None,
            "attempts": attempts.get(student.id, 0),
        })
    return {"session_id": session.id, "course_id": session.course_id, "course_title": session.course.title, "session_status": session.status, "started_at": session.started_at, "ended_at": session.ended_at, "total_enrolled": len(roster), "present_count": sum(1 for x in roster if x["status"] == "present"), "absent_count": sum(1 for x in roster if x["status"] == "absent"), "verification_failed_count": sum(1 for x in roster if x["status"] == "verification_failed"), "students": roster}


@app.get("/student/attendance/active-sessions")
def get_student_active_sessions(
    db: Session = Depends(get_db),
    student: models.User = Depends(require_role("student")),
):
    sessions = db.query(models.AttendanceSession).join(
        models.Enrollment, models.Enrollment.course_id == models.AttendanceSession.course_id
    ).join(models.Course, models.Course.id == models.AttendanceSession.course_id).filter(
        models.Enrollment.student_id == student.id, models.Enrollment.status == "approved",
        models.AttendanceSession.status == "active"
    ).order_by(models.AttendanceSession.started_at.desc()).all()
    profile = db.query(models.StudentFaceProfile).filter(models.StudentFaceProfile.user_id == student.id).first()
    return [{"session_id": x.id, "course_id": x.course_id, "course_title": x.course.title, "started_at": x.started_at, "face_registered": profile is not None} for x in sessions]


@app.post("/student/attendance/sessions/{session_id}/scan")
async def scan_attendance(
    session_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    student: models.User = Depends(require_role("student")),
):
    session = db.query(models.AttendanceSession).filter(
        models.AttendanceSession.id == session_id, models.AttendanceSession.status == "active"
    ).first()
    if session is None:
        raise HTTPException(status_code=409, detail="There is no active attendance session")
    enrollment = db.query(models.Enrollment).filter(
        models.Enrollment.course_id == session.course_id, models.Enrollment.student_id == student.id,
        models.Enrollment.status == "approved"
    ).first()
    if enrollment is None:
        raise HTTPException(status_code=403, detail="You are not approved/enrolled in this course")
    existing = db.query(models.AttendanceRecord).filter(
        models.AttendanceRecord.session_id == session.id, models.AttendanceRecord.student_id == student.id
    ).first()
    if existing:
        if existing.status == "present":
            return {"status": "present", "already_marked": True, "message": "Your attendance is already marked PRESENT", "marked_at": existing.marked_at}
        raise HTTPException(status_code=403, detail={"status": existing.status, "message": "Attendance is finalized for this session. Further scans are blocked."})
    profile = db.query(models.StudentFaceProfile).filter(models.StudentFaceProfile.user_id == student.id).first()
    if profile is None:
        raise HTTPException(status_code=409, detail="Complete face registration before scanning attendance")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".jpg", ".jpeg", ".png", ".webp"}:
        await file.close()
        raise HTTPException(status_code=415, detail="Please upload a JPG, PNG, or WEBP image")
    try:
        content = await file.read()
    finally:
        await file.close()
    if not content or len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image must be non-empty and no larger than 5 MB")
    scan_embedding = _request_single_face_embedding(file.filename or "attendance.jpg", content, file.content_type or "image/jpeg")
    try:
        registered = json.loads(profile.embedding_json)
        a = np.asarray(scan_embedding, dtype=np.float32)
        b = np.asarray(registered, dtype=np.float32)
        if a.shape != (512,) or b.shape != (512,):
            raise ValueError("Invalid embedding shape")
        similarity = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Stored face registration is invalid; please register again") from exc
    # Provisional threshold for local testing only; calibrate with real validation data before deployment.
    if similarity < 0.70:
        attempt = db.query(models.AttendanceAttempt).filter(
            models.AttendanceAttempt.session_id == session.id, models.AttendanceAttempt.student_id == student.id
        ).first()
        if attempt is None:
            attempt = models.AttendanceAttempt(session_id=session.id, student_id=student.id, attempts=0)
            db.add(attempt)
        attempt.attempts += 1
        attempt.last_attempt_at = datetime.utcnow()
        if attempt.attempts >= 3:
            failed_record = models.AttendanceRecord(session_id=session.id, student_id=student.id, status="verification_failed", marked_at=datetime.utcnow(), similarity=similarity)
            db.add(failed_record)
            db.commit()
            raise HTTPException(status_code=403, detail={"status": "verification_failed", "attempts": attempt.attempts, "message": "3 face verification attempts failed. Attendance finalized as ABSENT (verification failed). Further scans are blocked. If this is an error, contact your teacher."})
        db.commit()
        remaining = 3 - attempt.attempts
        raise HTTPException(status_code=403, detail={"status": "mismatch", "attempts": attempt.attempts, "remaining_attempts": remaining, "message": f"Face did not match your registered profile. Attempt {attempt.attempts} of 3. {remaining} attempt(s) remaining. Please adjust lighting and position your face clearly."})
    record = models.AttendanceRecord(session_id=session.id, student_id=student.id, status="present", marked_at=datetime.utcnow(), similarity=similarity)
    db.add(record)
    try:
        db.commit()
    except Exception:
        db.rollback()
        existing = db.query(models.AttendanceRecord).filter(
            models.AttendanceRecord.session_id == session.id, models.AttendanceRecord.student_id == student.id
        ).first()
        if existing:
            return {"status": "present", "already_marked": True, "message": "Your attendance is already marked PRESENT", "marked_at": existing.marked_at}
        raise
    db.refresh(record)
    return {"status": "present", "already_marked": False, "message": "PRESENT — face matched successfully", "marked_at": record.marked_at, "similarity": round(similarity, 4)}
