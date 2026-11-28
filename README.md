# 🎓 Smart LMS – Smart Learning Management System

## 📌 Project Overview

Smart LMS is a web-based Learning Management System designed to simplify and manage academic activities between students and teachers.

The platform provides features such as course management, student enrollment, study material sharing, assignment submission, grading, and AI-based face recognition attendance.

It provides a centralized platform where teachers can manage their courses and students can access learning resources and track their academic activities.

## 🚀 Key Features

### 👨‍🎓 Student Module
- Student Registration and Login
- Browse and Enroll in Courses
- View Course Materials
- Submit Assignments
- View Assignment Grades
- Manage Student Profile
- Face Recognition-Based Attendance

### 👩‍🏫 Teacher Module
- Teacher Registration and Login
- Create and Manage Courses
- Approve Student Enrollment Requests
- Upload Study Materials
- Create and Manage Assignments
- Review Student Submissions
- Grade Assignments
- Manage Attendance Sessions

### 🔐 Authentication & Security
- JWT-Based Authentication
- Password Hashing
- Role-Based Access for Students and Teachers

### 📸 Face Recognition Attendance
- Face Recognition-Based Attendance System
- Face Detection using MTCNN
- Face Recognition using FaceNet
- PyTorch-Based Model Implementation

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend Development |
| Vite | Frontend Build Tool |
| Python | Backend Programming |
| FastAPI | REST API Development |
| MySQL | Database Management |
| SQLAlchemy | ORM |
| JWT | Authentication |
| PyTorch | Deep Learning |
| FaceNet | Face Recognition |
| MTCNN | Face Detection |
| Git & GitHub | Version Control |

## 📂 Project Structure

```text
Smart-LMS/
│
├── backend/
│   └── app/
│       ├── main.py
│       └── ...
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── notebook/
│
├── .gitignore
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/prakratisonare/Smart-LMS.git
```

### 2. Navigate to Project Directory

```bash
cd Smart-LMS
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend will usually run at:

http://localhost:5173

### 4. Backend Setup

Open another terminal:

```bash
cd backend/app
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
venv\Scripts\activate
```

Install backend dependencies:

```bash
pip install fastapi uvicorn sqlalchemy pymysql pwdlib PyJWT "pydantic[email]" numpy
```

Start the backend server:

```bash
uvicorn main:app --reload
```

Backend API:

http://127.0.0.1:8000

API Documentation:

http://127.0.0.1:8000/docs

### 5. Database Configuration

- Install and configure MySQL.
- Create a database named `smart_lms`.
- Configure database connection settings in the backend environment configuration.
- Ensure the backend can connect to the MySQL database before starting the application.

## 🔄 Application Workflow

1. Students and teachers register and log in.
2. Teachers create courses and manage course content.
3. Students request enrollment in available courses.
4. Teachers approve enrollment requests.
5. Teachers upload learning materials and assignments.
6. Students submit assignments.
7. Teachers review and grade submissions.
8. Attendance is managed using face recognition functionality.

## 🎯 Project Objectives

- Simplify online learning management.
- Improve communication between students and teachers.
- Automate academic activities.
- Provide secure user authentication.
- Implement face recognition-based attendance.
- Manage courses, assignments, and learning materials in one platform.

## 🔮 Future Enhancements

- Docker Containerization
- CI/CD Pipeline Integration
- Cloud Deployment using AWS
- Automated Testing
- Application Monitoring and Logging
- Kubernetes Deployment

## 👩‍💻 Author

**Prakrati Sonare**

GitHub: https://github.com/prakratisonare

---

⭐ If you find this project useful, consider giving it a star!
