
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Literal


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Literal["student", "teacher"] = "student"


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    is_active: int

    model_config = ConfigDict(from_attributes=True)
class CourseCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str | None = None


class CourseResponse(BaseModel):
    id: int
    title: str
    description: str | None
    teacher_id: int

    model_config = ConfigDict(from_attributes=True)



class EnrollmentResponse(BaseModel):
    id: int
    student_id: int
    course_id: int
    status: str
    model_config = ConfigDict(from_attributes=True)


class TeacherCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class EnrollmentDecision(BaseModel):
    status: Literal["approved", "rejected"]
