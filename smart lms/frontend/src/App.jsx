import { useState, useRef, useEffect } from "react";
import "./App.css";

const API = "http://127.0.0.1:8001";

function App() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("teststudent2@example.com");
  const [password, setPassword] = useState("");
  const [courses, setCourses] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [enrollmentStatuses, setEnrollmentStatuses] = useState({});
  const [enrollingId, setEnrollingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [user, setUser] = useState(null);
  const isStudent = user?.role === "student";
  const isTeacher = user?.role === "teacher";
  const [enrollmentRequests, setEnrollmentRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [decisionLoadingId, setDecisionLoadingId] = useState(null);
  const [teacherCourses, setTeacherCourses] = useState([]);
  const [attendanceCourseId, setAttendanceCourseId] = useState("");
  const [attendanceSessions, setAttendanceSessions] = useState([]);
  const [attendanceRoster, setAttendanceRoster] = useState(null);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [materialCourseId, setMaterialCourseId] = useState("");
  const [courseMaterials, setCourseMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [uploadingMaterial, setUploadingMaterial] = useState(false);
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialFile, setMaterialFile] = useState(null);
  const [assignmentCourseId, setAssignmentCourseId] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [creatingAssignment, setCreatingAssignment] = useState(false);
  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentDescription, setAssignmentDescription] = useState("");
  const [assignmentDueDate, setAssignmentDueDate] = useState("");
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionAnswer, setSubmissionAnswer] = useState("");
  const [submissionFile, setSubmissionFile] = useState(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);
  const [mySubmission, setMySubmission] = useState(null);
  const [teacherSubmissions, setTeacherSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [gradingId, setGradingId] = useState(null);
  const [gradeValues, setGradeValues] = useState({});
  const [profilePhoto, setProfilePhoto] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [faceStatus, setFaceStatus] = useState(null);
  const [faceStatusLoading, setFaceStatusLoading] = useState(false);
  const [faceConsent, setFaceConsent] = useState(false);
  const [faceCameraActive, setFaceCameraActive] = useState(false);
  const [faceCaptures, setFaceCaptures] = useState([]);
  const [faceBusy, setFaceBusy] = useState(false);
  const [activeAttendanceSessions, setActiveAttendanceSessions] = useState([]);
  const [attendanceSessionsLoading, setAttendanceSessionsLoading] = useState(false);
  const [attendanceScanBusy, setAttendanceScanBusy] = useState(false);
  const [attendanceCameraSession, setAttendanceCameraSession] = useState(null);
  const [attendanceResult, setAttendanceResult] = useState(null);
  const attendanceVideoRef = useRef(null);
  const attendanceStreamRef = useRef(null);
  const faceVideoRef = useRef(null);
  const faceStreamRef = useRef(null);
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  useEffect(() => {
    if (faceCameraActive && faceVideoRef.current && faceStreamRef.current) {
      faceVideoRef.current.srcObject = faceStreamRef.current;
      faceVideoRef.current.play().catch(() => {});
    }
  }, [faceCameraActive]);

  useEffect(() => {
    if (attendanceCameraSession && attendanceVideoRef.current && attendanceStreamRef.current) {
      attendanceVideoRef.current.srcObject = attendanceStreamRef.current;
      attendanceVideoRef.current.play().catch(() => {});
    }
  }, [attendanceCameraSession]);

  async function login(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const response = await fetch(`${API}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Login failed");
      }

      setToken(data.access_token);
      setUser(data.user);
      await loadProfilePhoto(data.access_token);
      if (data.user?.role === "teacher") {
        await Promise.all([
          loadEnrollmentRequests(data.access_token),
          loadTeacherCourses(data.access_token, data.user.id),
        ]);
      } else {
        await Promise.all([
          loadCourses(data.access_token),
          loadAvailableCourses(data.access_token),
          loadMyEnrollments(data.access_token),
        ]);
      }
    } catch (err) {
      setError(err.message || "Could not connect to backend");
    } finally {
      setLoading(false);
    }
  }

  async function loadCourses(accessToken = token) {
    setError("");
    try {
      const response = await fetch(`${API}/my-courses`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not load courses");
      }
      setCourses(data);
    } catch (err) {
      setError(err.message || "Could not load courses");
    }
  }

  async function loadAvailableCourses(accessToken = token) {
    setCatalogLoading(true);
    try {
      const response = await fetch(`${API}/courses`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not load available courses");
      }
      setAvailableCourses(data);
    } catch (err) {
      setError(err.message || "Could not load available courses");
    } finally {
      setCatalogLoading(false);
    }
  }


  async function loadMyEnrollments(accessToken = token) {
    try {
      const response = await fetch(`${API}/my-enrollments`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not load enrollment statuses");
      }
      const statuses = {};
      data.forEach((enrollment) => {
        statuses[enrollment.course_id] = enrollment.status;
      });
      setEnrollmentStatuses(statuses);
    } catch (err) {
      setError(err.message || "Could not load enrollment statuses");
    }
  }

  async function enrollInCourse(courseId) {
    setEnrollingId(courseId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API}/courses/${courseId}/enroll`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409) {
          await loadMyEnrollments(token);
          setNotice("You already have a request or enrollment for this course. The current status has been refreshed.");
          return;
        }
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not request enrollment"
        );
      }

      await loadMyEnrollments(token);
      setNotice(`Enrollment request sent for “${availableCourses.find((course) => course.id === courseId)?.title || `course ${courseId}`}”. Your teacher must approve it.`);
    } catch (err) {
      setError(err.message || "Could not request enrollment");
    } finally {
      setEnrollingId(null);
    }
  }




  async function loadTeacherCourses(accessToken = token, teacherId = user?.id) {
    try {
      const response = await fetch(`${API}/courses`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not load courses");
      }
      const ownCourses = Array.isArray(data)
        ? data.filter((course) =>
            course.teacher_id === teacherId ||
            course.teacher?.id === teacherId
          )
        : [];
      setTeacherCourses(ownCourses);
    } catch (err) {
      setError(err.message || "Could not load teacher courses");
    }
  }

  async function loadActiveAttendanceSessions(accessToken = token) {
    try {
      const response = await fetch(`${API}/teacher/attendance/sessions/active`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load active attendance sessions");
      setAttendanceSessions(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length && !attendanceRoster) {
        await loadAttendanceRoster(data[0].session_id, accessToken);
      }
    } catch (err) {
      setError(err.message || "Could not load attendance sessions");
    }
  }

  async function loadAttendanceRoster(sessionId, accessToken = token) {
    try {
      const response = await fetch(`${API}/teacher/attendance/sessions/${sessionId}/records`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load attendance roster");
      setAttendanceRoster(data);
    } catch (err) {
      setError(err.message || "Could not load attendance roster");
    }
  }

  async function startAttendanceSession() {
    if (!attendanceCourseId) {
      setError("Please select a course first.");
      return;
    }
    setAttendanceBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/teacher/attendance/sessions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: Number(attendanceCourseId) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not start attendance session");
      setNotice(`Attendance started for ${data.course_title}.`);
      await loadActiveAttendanceSessions(token);
      await loadAttendanceRoster(data.session_id, token);
    } catch (err) {
      setError(err.message || "Could not start attendance session");
    } finally {
      setAttendanceBusy(false);
    }
  }

  async function closeAttendanceSession(sessionId) {
    if (!window.confirm("Close this attendance session? Students will no longer be able to scan.")) return;
    setAttendanceBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API}/teacher/attendance/sessions/${sessionId}/close`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not close attendance session");
      setNotice("Attendance session closed.");
      setAttendanceRoster(null);
      await loadActiveAttendanceSessions(token);
    } catch (err) {
      setError(err.message || "Could not close attendance session");
    } finally {
      setAttendanceBusy(false);
    }
  }

  async function refreshAttendance() {
    setAttendanceBusy(true);
    await loadActiveAttendanceSessions(token);
    if (attendanceRoster?.session_id) await loadAttendanceRoster(attendanceRoster.session_id, token);
    setAttendanceBusy(false);
  }

  useEffect(() => {
    if (activeTab === "Attendance" && isTeacher && token) {
      loadActiveAttendanceSessions(token);
    }
  }, [activeTab, isTeacher, token]);

  async function createCourse(event) {
    event.preventDefault();
    setCreatingCourse(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API}/courses`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: courseTitle.trim(),
          description: courseDescription.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string" ? data.detail : "Could not create course"
        );
      }
      setCourseTitle("");
      setCourseDescription("");
      setNotice(`Course "${data.title || courseTitle}" created successfully.`);
      await Promise.all([
        loadTeacherCourses(token, user?.id),
        loadAvailableCourses(token),
      ]);
    } catch (err) {
      setError(err.message || "Could not create course");
    } finally {
      setCreatingCourse(false);
    }
  }

  async function loadCourseMaterials(courseId, accessToken = token) {
    if (!courseId) {
      setCourseMaterials([]);
      return;
    }

    setMaterialsLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/courses/${courseId}/materials`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string" ? data.detail : "Could not load course materials"
        );
      }
      setCourseMaterials(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load course materials");
      setCourseMaterials([]);
    } finally {
      setMaterialsLoading(false);
    }
  }

  async function uploadCourseMaterial(event) {
    event.preventDefault();
    if (!materialCourseId || !materialTitle.trim() || !materialFile) {
      setError("Choose a course, enter a title, and select a PDF file.");
      return;
    }

    setUploadingMaterial(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("title", materialTitle.trim());
      formData.append("file", materialFile);

      const response = await fetch(
        `${API}/courses/${materialCourseId}/materials`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string" ? data.detail : "Could not upload material"
        );
      }

      setMaterialTitle("");
      setMaterialFile(null);
      const fileInput = document.getElementById("material-file");
      if (fileInput) fileInput.value = "";
      setNotice(`“${data.title || materialTitle}” uploaded successfully.`);
      await loadCourseMaterials(materialCourseId, token);
    } catch (err) {
      setError(err.message || "Could not upload material");
    } finally {
      setUploadingMaterial(false);
    }
  }

  async function downloadCourseMaterial(material) {
    setError("");
    try {
      const response = await fetch(`${API}/materials/${material.id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        let message = "Could not download this material";
        try {
          const data = await response.json();
          if (typeof data.detail === "string") message = data.detail;
        } catch {
          // The server may return a non-JSON error response.
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = material.filename || `${material.title || "course-material"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err.message || "Could not download this material");
    }
  }

  async function loadAssignments(courseId, accessToken = token) {
    if (!courseId) {
      setAssignments([]);
      setSelectedAssignment(null);
      setMySubmission(null);
      setTeacherSubmissions([]);
      return;
    }
    setAssignmentsLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/courses/${courseId}/assignments`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load assignments");
      setAssignments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load assignments");
      setAssignments([]);
    } finally {
      setAssignmentsLoading(false);
    }
  }

  async function createAssignment(event) {
    event.preventDefault();
    if (!assignmentCourseId || !assignmentTitle.trim()) {
      setError("Choose a course and enter an assignment title.");
      return;
    }
    setCreatingAssignment(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("title", assignmentTitle.trim());
      formData.append("description", assignmentDescription.trim());
      if (assignmentDueDate) formData.append("due_date", new Date(assignmentDueDate).toISOString());
      const response = await fetch(`${API}/courses/${assignmentCourseId}/assignments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not create assignment");
      setAssignmentTitle("");
      setAssignmentDescription("");
      setAssignmentDueDate("");
      setNotice(`Assignment "${data.title || assignmentTitle}" created successfully.`);
      await loadAssignments(assignmentCourseId, token);
    } catch (err) {
      setError(err.message || "Could not create assignment");
    } finally {
      setCreatingAssignment(false);
    }
  }

  async function loadMySubmission(assignmentId, accessToken = token) {
    if (!assignmentId) return;
    try {
      const response = await fetch(`${API}/assignments/${assignmentId}/my-submission`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (response.status === 404) {
        setMySubmission(null);
        return;
      }
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load your submission");
      setMySubmission(data);
    } catch (err) {
      setError(err.message || "Could not load your submission");
      setMySubmission(null);
    }
  }

  async function submitAssignment(event) {
    event.preventDefault();
    if (!selectedAssignment) return;
    if (!submissionAnswer.trim() && !submissionFile) {
      setError("Write your answer or attach a file before submitting.");
      return;
    }
    setSubmittingAssignment(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      if (submissionAnswer.trim()) formData.append("answer_text", submissionAnswer.trim());
      if (submissionFile) formData.append("file", submissionFile);
      const response = await fetch(`${API}/assignments/${selectedAssignment.id}/submissions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not submit assignment");
      setNotice("Assignment submitted successfully.");
      setSubmissionAnswer("");
      setSubmissionFile(null);
      const input = document.getElementById("assignment-submission-file");
      if (input) input.value = "";
      await loadMySubmission(selectedAssignment.id, token);
    } catch (err) {
      setError(err.message || "Could not submit assignment");
    } finally {
      setSubmittingAssignment(false);
    }
  }

  async function loadTeacherSubmissions(assignmentId, accessToken = token) {
    if (!assignmentId) {
      setTeacherSubmissions([]);
      return;
    }
    setSubmissionsLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/teacher/assignments/${assignmentId}/submissions`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load submissions");
      setTeacherSubmissions(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load submissions");
      setTeacherSubmissions([]);
    } finally {
      setSubmissionsLoading(false);
    }
  }

  async function gradeSubmission(submissionId) {
    const values = gradeValues[submissionId] || {};
    if (values.marks === undefined || values.marks === "") {
      setError("Enter marks before saving the grade.");
      return;
    }
    setGradingId(submissionId);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("marks", values.marks);
      formData.append("feedback", values.feedback || "");
      const response = await fetch(`${API}/teacher/submissions/${submissionId}/grade`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not save grade");
      setNotice("Grade and feedback saved successfully.");
      await loadTeacherSubmissions(selectedAssignment?.id, token);
    } catch (err) {
      setError(err.message || "Could not save grade");
    } finally {
      setGradingId(null);
    }
  }

  async function loadEnrollmentRequests(accessToken = token) {
    setRequestsLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/teacher/enrollment-requests`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Could not load enrollment requests"
        );
      }
      setEnrollmentRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load enrollment requests");
    } finally {
      setRequestsLoading(false);
    }
  }

  async function decideEnrollment(enrollmentId, status) {
    setDecisionLoadingId(enrollmentId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `${API}/teacher/enrollment-requests/${enrollmentId}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : `Could not ${status === "approved" ? "approve" : "reject"} request`
        );
      }
      setNotice(`Enrollment request ${status}.`);
      await loadEnrollmentRequests(token);
    } catch (err) {
      setError(err.message || "Could not update enrollment request");
    } finally {
      setDecisionLoadingId(null);
    }
  }

  function requestStudentName(request) {
    return request.student_name || request.full_name || request.student?.full_name ||
      request.student_email || request.email || `Student ID: ${request.student_id ?? "Unknown"}`;
  }

  function requestCourseTitle(request) {
    return request.course_title || request.title || request.course?.title ||
      `Course ID: ${request.course_id ?? "Unknown"}`;
  }
  async function loadProfilePhoto(accessToken = token) {
    try {
      const response = await fetch(`${API}/me/profile-photo`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      setProfilePhoto(data.photo_url ? `${API}${data.photo_url}` : "");
    } catch (err) {
      console.error("Could not load profile photo", err);
    }
  }

  async function saveProfilePhoto(file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG, or WEBP image under 5 MB.");
      return;
    }
    setPhotoBusy(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`${API}/me/profile-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not update profile photo");
      setProfilePhoto(`${API}${data.photo_url}?v=${Date.now()}`);
      setPhotoPreview("");
      setNotice("Profile photo updated successfully.");
    } catch (err) {
      setError(err.message || "Could not update profile photo");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function startProfileCamera() {
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is not available in this browser.");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      setError(err.message || "Could not access the camera. Please allow camera permission.");
    }
  }

  function stopProfileCamera() {
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  function captureProfilePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setError("Camera is still starting. Please try again in a moment.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], "profile-photo.jpg", { type: "image/jpeg" });
        setPhotoPreview(URL.createObjectURL(file));
        stopProfileCamera();
        saveProfilePhoto(file);
      }
    }, "image/jpeg", 0.9);
  }

  async function removeProfilePhoto() {
    setPhotoBusy(true);
    setError("");
    try {
      const response = await fetch(`${API}/me/profile-photo`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not remove photo");
      setProfilePhoto("");
      setPhotoPreview("");
      setNotice("Profile photo removed.");
    } catch (err) {
      setError(err.message || "Could not remove photo");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function loadStudentActiveAttendanceSessions(accessToken = token) {
    setAttendanceSessionsLoading(true);
    try {
      const response = await fetch(`${API}/student/attendance/active-sessions`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load active attendance sessions");
      setActiveAttendanceSessions(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load attendance sessions");
      setActiveAttendanceSessions([]);
    } finally {
      setAttendanceSessionsLoading(false);
    }
  }

  async function startAttendanceScanCamera(sessionId) {
    setError("");
    setNotice("");
    setAttendanceResult(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access requires localhost/HTTPS and browser camera permission.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      attendanceStreamRef.current = stream;
      setAttendanceCameraSession(sessionId);
    } catch (err) {
      setError(err.message || "Could not access camera. Please allow camera permission.");
    }
  }

  function stopAttendanceScanCamera() {
    if (attendanceStreamRef.current) {
      attendanceStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    attendanceStreamRef.current = null;
    setAttendanceCameraSession(null);
  }

  async function captureAndScanAttendance(sessionId) {
    const video = attendanceVideoRef.current;
    if (!video || !video.videoWidth) {
      setError("Camera is still starting. Please wait and try again.");
      return;
    }
    setAttendanceScanBusy(true);
    setError("");
    setNotice("");
    setAttendanceResult(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("Could not capture image. Please try again.");
      const imageFile = new File([blob], "attendance-scan.jpg", { type: "image/jpeg" });
      const formData = new FormData();
      formData.append("file", imageFile);
      const response = await fetch(`${API}/student/attendance/sessions/${sessionId}/scan`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = data.detail;
        if (detail && typeof detail === "object") {
          setAttendanceResult({ sessionId, data: detail });
          setNotice(detail.message || "Face verification failed.");
          setError("");
          if (detail.status === "verification_failed") stopAttendanceScanCamera();
        } else {
          throw new Error(detail || "Face scan failed. Please try again.");
        }
        await loadStudentActiveAttendanceSessions(token);
        return;
      }
      setAttendanceResult({ sessionId, data });
      setNotice(data.message || "Attendance marked PRESENT.");
      stopAttendanceScanCamera();
      await loadStudentActiveAttendanceSessions(token);
    } catch (err) {
      setError(err.message || "Attendance scan failed");
    } finally {
      setAttendanceScanBusy(false);
    }
  }

  async function loadFaceRegistrationStatus(accessToken = token) {
    setFaceStatusLoading(true);
    try {
      const response = await fetch(`${API}/me/face-registration`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load face registration status");
      setFaceStatus(data);
    } catch (err) {
      setError(err.message || "Could not load face registration status");
    } finally {
      setFaceStatusLoading(false);
    }
  }

  async function startFaceCamera() {
    setError("");
    setFaceCaptures([]);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access is not available. Use localhost or HTTPS and allow camera permission.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      faceStreamRef.current = stream;
      setFaceCameraActive(true);
    } catch (err) {
      setError(err.message || "Could not access the camera. Please allow camera permission.");
    }
  }

  function stopFaceCamera() {
    if (faceStreamRef.current) faceStreamRef.current.getTracks().forEach((track) => track.stop());
    faceStreamRef.current = null;
    setFaceCameraActive(false);
  }

  function captureFaceFrame() {
    const video = faceVideoRef.current;
    if (!video || !video.videoWidth) {
      setError("Camera is still starting. Please try again.");
      return;
    }
    if (faceCaptures.length >= 5) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Could not capture this image. Please try again.");
        return;
      }
      const next = new File([blob], `face-sample-${faceCaptures.length + 1}.jpg`, { type: "image/jpeg" });
      setFaceCaptures((previous) => [...previous, next].slice(0, 5));
    }, "image/jpeg", 0.9);
  }

  async function submitFaceRegistration() {
    if (!faceConsent) {
      setError("Please read and accept the face-registration consent before continuing.");
      return;
    }
    if (faceCaptures.length !== 5) {
      setError("Please capture all 5 face samples before submitting.");
      return;
    }
    setFaceBusy(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("consent", "true");
      faceCaptures.forEach((file) => formData.append("files", file));
      const response = await fetch(`${API}/me/face-registration`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Face registration failed");
      setNotice(data.message || "Face registration completed.");
      setFaceCaptures([]);
      setFaceConsent(false);
      stopFaceCamera();
      await loadFaceRegistrationStatus(token);
    } catch (err) {
      setError(err.message || "Face registration failed");
    } finally {
      setFaceBusy(false);
    }
  }

  async function removeFaceRegistration() {
    if (!window.confirm("Delete your stored face embedding and withdraw face-registration consent?")) return;
    setFaceBusy(true);
    setError("");
    try {
      const response = await fetch(`${API}/me/face-registration`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not delete face registration");
      setFaceStatus({ registered: false, consent_recorded: false });
      setFaceCaptures([]);
      setFaceConsent(false);
      setNotice(data.message || "Face registration deleted.");
    } catch (err) {
      setError(err.message || "Could not delete face registration");
    } finally {
      setFaceBusy(false);
    }
  }

  function logout() {
    setToken("");
    setUser(null);
    setProfilePhoto("");
    stopProfileCamera();
    stopFaceCamera();
    stopAttendanceScanCamera();
    setActiveAttendanceSessions([]);
    setAttendanceResult(null);
    setFaceStatus(null);
    setFaceCaptures([]);
    setFaceConsent(false);
    setCourses([]);
    setAvailableCourses([]);
    setEnrollmentStatuses({});
    setEnrollmentRequests([]);
    setTeacherCourses([]);
    setCourseTitle("");
    setCourseDescription("");
    setMaterialCourseId("");
    setCourseMaterials([]);
    setMaterialTitle("");
    setMaterialFile(null);
    setAssignmentCourseId("");
    setAssignments([]);
    setSelectedAssignment(null);
    setSubmissionAnswer("");
    setSubmissionFile(null);
    setMySubmission(null);
    setTeacherSubmissions([]);
    setGradeValues({});
    setPassword("");
    setActiveTab("Dashboard");
    setError("");
    setNotice("");
  }

  if (!token) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={login}>
          <div className="login-logo">🎓</div>
          <p className="eyebrow">WELCOME TO SMART LEARNING</p>
          <h1>Smart LMS</h1>
          <p className="login-subtitle">
            Sign in to continue your learning journey.
          </p>

          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && <p className="error-message">{error}</p>}

          <button className="login-button" disabled={loading}>
            {loading ? "Signing in..." : "Sign in →"}
          </button>

          <p className="login-note">
            Use your existing Smart LMS student account.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="lms-app">
      <aside className="sidebar">
        <h2 className="brand">🎓 Smart LMS</h2>
        <p className="sidebar-label">LEARNING MENU</p>

        <nav>
          {[
            ["Dashboard", "🏠"],
            ["My Profile", "👤"],
            ...(isStudent ? [["Browse Courses", "🔍"]] : []),
            ...(isTeacher ? [["Manage Courses", "➕"], ["Enrollment Requests", "📨"]] : []),
            ["My Courses", "📚"],
            ["Course Materials", "📄"],
            ["Assignments", "📝"],
            ["Attendance", "📅"],
            ["AI Study Assistant", "🤖"],
          ].map(([name, icon]) => (
            <button
              key={name}
              className={`menu-item ${activeTab === name ? "active" : ""}`}
              onClick={() => {
                setActiveTab(name);
                if (name === "Attendance" && isStudent) {
                  loadFaceRegistrationStatus(token);
                  loadStudentActiveAttendanceSessions(token);
                }
              }}
            >
              <span>{icon}</span> {name}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          {profilePhoto ? <img className="sidebar-profile-photo" src={profilePhoto} alt="Profile" /> : <div className="avatar">{user?.full_name?.[0] || "S"}</div>}
          <div>
            <strong>{user?.full_name || "User"}</strong>
            <p>{user?.role || "student"}</p>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">YOUR LEARNING JOURNEY</p>
            <h1>{activeTab}</h1>
          </div>
          <button className="text-button" onClick={logout}>
            Log out
          </button>
        </header>

        {error && <p className="error-message">{error}</p>}
        {notice && <p className="success-message" role="status">{notice}</p>}

        {activeTab === "Dashboard" && (
          <>
            <section className="welcome-banner">
              <div>
                <p className="banner-tag">SMART LEARNING • SMART FUTURE</p>
                <h2>Learn something new today!</h2>
                <p>Your learning journey starts here.</p>
                <button
                  className="primary-button"
                  onClick={() => setActiveTab(isStudent ? "Browse Courses" : "My Courses")}
                >
                  {isStudent ? "Explore courses →" : "Explore my courses →"}
                </button>
              </div>
              <div className="banner-illustration">🎓📖</div>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <span className="stat-icon purple">📚</span>
                <p>Enrolled Courses</p>
                <h2>{courses.length}</h2>
                <small>Approved courses in your account</small>
              </div>
              <div className="stat-card">
                <span className="stat-icon blue">📝</span>
                <p>Assignments</p>
                <h2>—</h2>
                <small>Manage and track coursework</small>
              </div>
              <div className="stat-card">
                <span className="stat-icon green">📅</span>
                <p>Attendance</p>
                <h2>—</h2>
                <small>Attendance module not connected yet</small>
              </div>
            </section>

            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR ENROLLMENTS</p>
                <h2>Continue learning</h2>
              </div>
              <button
                className="text-button"
                onClick={() => isTeacher ? loadEnrollmentRequests(token) : loadCourses(token)}
              >
                Refresh ↻
              </button>
            </div>
          </>
        )}

        {activeTab === "My Courses" && (
          <div className="section-heading">
            <div>
              <p className="eyebrow">YOUR ENROLLMENTS</p>
              <h2>My Courses</h2>
            </div>
            <button className="text-button" onClick={() => loadCourses(token)}>
              Refresh ↻
            </button>
          </div>
        )}

        {activeTab === "Browse Courses" && isStudent && (
          <div className="section-heading">
            <div>
              <p className="eyebrow">EXPLORE & ENROLL</p>
              <h2>Available Courses</h2>
            </div>
            <button className="text-button" onClick={() => Promise.all([loadAvailableCourses(token), loadMyEnrollments(token), loadCourses(token)])}>
              Refresh ↻
            </button>
          </div>
        )}

        {(activeTab === "My Courses" || activeTab === "Dashboard") && (
          loading ? (
            <p>Loading your courses...</p>
          ) : courses.length === 0 ? (
            <div className="empty-card">
              <span>📚</span>
              <h3>No enrolled courses found</h3>
              <p>Browse available courses and request enrollment.</p>
              {isStudent && (
                <button className="primary-button" onClick={() => setActiveTab("Browse Courses")}>
                  Browse Courses →
                </button>
              )}
            </div>
          ) : (
            <section className="course-list">
              {courses.map((course) => (
                <article className="course-card" key={course.id}>
                  <div className="course-cover">
                    <span>🧠</span>
                    <span className="course-badge">YOUR COURSE</span>
                  </div>
                  <div className="course-details">
                    <span className="category-tag">LEARNING</span>
                    <h3>{course.title}</h3>
                    <p>{course.description || "Start learning this course."}</p>
                    <div className="course-bottom">
                      <span>Course ID: {course.id}</span>
                      <button className="primary-button" onClick={() => setActiveTab("AI Study Assistant")}>
                        Study tools →
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )
        )}

        {activeTab === "Browse Courses" && isStudent && (
          catalogLoading ? (
            <p>Loading available courses...</p>
          ) : availableCourses.length === 0 ? (
            <div className="empty-card">
              <span>📚</span>
              <h3>No courses available</h3>
              <p>Check back later for new courses.</p>
            </div>
          ) : (
            <section className="course-list">
              {availableCourses.map((course) => {
                const status = enrollmentStatuses[course.id];
                const alreadyApproved = status === "approved" || courses.some((item) => item.id === course.id);
                const alreadyRequested = status === "pending";
                const rejected = status === "rejected";
                const disabled = alreadyApproved || alreadyRequested || rejected || enrollingId === course.id;

                return (
                  <article className="course-card" key={course.id}>
                    <div className="course-cover">
                      <span>🎓</span>
                      <span className="course-badge">COURSE</span>
                    </div>
                    <div className="course-details">
                      <span className="category-tag">SMART LEARNING</span>
                      <h3>{course.title}</h3>
                      <p>{course.description || "Start learning this course."}</p>
                      <div className="course-bottom">
                        <span>Course ID: {course.id}</span>
                        <button
                          className="primary-button"
                          disabled={disabled}
                          onClick={() => enrollInCourse(course.id)}
                        >
                          {alreadyApproved
                            ? "Already enrolled ✓"
                            : alreadyRequested
                            ? "Approval pending ⏳"
                            : rejected
                            ? "Request rejected ✕"
                            : enrollingId === course.id
                            ? "Requesting..."
                            : "Enroll →"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )
        )}


        {activeTab === "Manage Courses" && isTeacher && (
          <>
            <section className="empty-card" style={{ textAlign: "left" }}>
              <h2>Create a course</h2>
              <p>Add a title and description. Students will then see the course in Browse Courses.</p>
              <form onSubmit={createCourse} style={{ display: "grid", gap: "12px", maxWidth: "680px" }}>
                <label htmlFor="course-title">Course title</label>
                <input
                  id="course-title"
                  value={courseTitle}
                  onChange={(event) => setCourseTitle(event.target.value)}
                  placeholder="e.g. Introduction to Machine Learning"
                  required
                  maxLength={150}
                />
                <label htmlFor="course-description">Course description</label>
                <textarea
                  id="course-description"
                  value={courseDescription}
                  onChange={(event) => setCourseDescription(event.target.value)}
                  placeholder="What will students learn in this course?"
                  rows={4}
                  style={{ width: "100%", padding: "12px", borderRadius: "10px", border: "1px solid #d9d6e8", font: "inherit", resize: "vertical" }}
                />
                <div>
                  <button className="primary-button" disabled={creatingCourse}>
                    {creatingCourse ? "Creating..." : "Create Course →"}
                  </button>
                </div>
              </form>
            </section>

            <div className="section-heading" style={{ marginTop: "28px" }}>
              <div>
                <p className="eyebrow">TEACHER WORKSPACE</p>
                <h2>Courses I created</h2>
              </div>
              <button className="text-button" onClick={() => loadTeacherCourses(token, user?.id)}>
                Refresh ↻
              </button>
            </div>
            {teacherCourses.length === 0 ? (
              <div className="empty-card">
                <span>📚</span>
                <h3>No courses found for this teacher</h3>
                <p>Create your first course above. If a course was created earlier, refresh to reload it.</p>
              </div>
            ) : (
              <section className="course-list">
                {teacherCourses.map((course) => (
                  <article className="course-card" key={course.id}>
                    <div className="course-cover">
                      <span>🎓</span>
                      <span className="course-badge">MY COURSE</span>
                    </div>
                    <div className="course-details">
                      <span className="category-tag">TEACHER COURSE</span>
                      <h3>{course.title}</h3>
                      <p>{course.description || "No description added."}</p>
                      <div className="course-bottom">
                        <span>Course ID: {course.id}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}

        {activeTab === "Enrollment Requests" && isTeacher && (
          <section className="teacher-requests">
            <div className="section-heading">
              <div>
                <p className="eyebrow">REVIEW & RESPOND</p>
                <h2>Pending Enrollment Requests</h2>
              </div>
              <button
                className="text-button"
                onClick={() => loadEnrollmentRequests(token)}
                disabled={requestsLoading}
              >
                {requestsLoading ? "Refreshing..." : "Refresh ↻"}
              </button>
            </div>

            {requestsLoading ? (
              <p>Loading enrollment requests...</p>
            ) : enrollmentRequests.length === 0 ? (
              <div className="empty-card">
                <span>📨</span>
                <h3>No pending requests</h3>
                <p>When students request to join your courses, their requests will appear here.</p>
              </div>
            ) : (
              <section className="course-list">
                {enrollmentRequests.map((request) => {
                  const enrollmentId = request.enrollment_id ?? request.id;
                  return (
                    <article className="course-card" key={enrollmentId}>
                      <div className="course-cover">
                        <span>👩‍🎓</span>
                        <span className="course-badge">PENDING</span>
                      </div>
                      <div className="course-details">
                        <span className="category-tag">ENROLLMENT REQUEST</span>
                        <h3>{requestStudentName(request)}</h3>
                        <p>{requestCourseTitle(request)}</p>
                        {request.student_email && <p>Email: {request.student_email}</p>}
                        <div className="course-bottom">
                          <span>Request ID: {enrollmentId}</span>
                          <div className="request-actions">
                            <button
                              className="primary-button"
                              disabled={decisionLoadingId === enrollmentId}
                              onClick={() => decideEnrollment(enrollmentId, "approved")}
                            >
                              {decisionLoadingId === enrollmentId ? "Saving..." : "Approve ✓"}
                            </button>
                            <button
                              className="text-button"
                              disabled={decisionLoadingId === enrollmentId}
                              onClick={() => decideEnrollment(enrollmentId, "rejected")}
                            >
                              Reject ✕
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </section>
        )}

        {activeTab === "Course Materials" && (
          <section className="teacher-requests">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{isTeacher ? "TEACHING RESOURCES" : "LEARNING RESOURCES"}</p>
                <h2>{isTeacher ? "Manage Course Materials" : "Course Materials"}</h2>
              </div>
              <button
                className="text-button"
                onClick={() => loadCourseMaterials(materialCourseId, token)}
                disabled={!materialCourseId || materialsLoading}
              >
                {materialsLoading ? "Refreshing..." : "Refresh ↻"}
              </button>
            </div>

            <section className="empty-card" style={{ textAlign: "left" }}>
              <label htmlFor="material-course">Choose course</label>
              <select
                id="material-course"
                value={materialCourseId}
                onChange={(event) => {
                  const nextCourseId = event.target.value;
                  setMaterialCourseId(nextCourseId);
                  setCourseMaterials([]);
                  if (nextCourseId) loadCourseMaterials(nextCourseId, token);
                }}
                style={{
                  display: "block",
                  width: "100%",
                  maxWidth: "680px",
                  marginTop: "8px",
                  marginBottom: "20px",
                  padding: "12px",
                  borderRadius: "10px",
                  border: "1px solid #d9d6e8",
                  font: "inherit",
                  background: "white",
                }}
              >
                <option value="">Select a course</option>
                {(isTeacher ? teacherCourses : courses).map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>

              {isTeacher && (
                <form onSubmit={uploadCourseMaterial} style={{ display: "grid", gap: "12px", maxWidth: "680px" }}>
                  <h3>Upload PDF material</h3>
                  <label htmlFor="material-title">Material title</label>
                  <input
                    id="material-title"
                    value={materialTitle}
                    onChange={(event) => setMaterialTitle(event.target.value)}
                    placeholder="e.g. Python Chapter 1 Notes"
                    required
                    maxLength={200}
                  />
                  <label htmlFor="material-file">Choose PDF file</label>
                  <input
                    id="material-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(event) => setMaterialFile(event.target.files?.[0] || null)}
                    required
                  />
                  <div>
                    <button
                      className="primary-button"
                      disabled={uploadingMaterial || !materialCourseId}
                    >
                      {uploadingMaterial ? "Uploading..." : "Upload material ↑"}
                    </button>
                  </div>
                </form>
              )}

              {!isTeacher && !materialCourseId && (
                <p>Select one of your approved courses to view its study materials.</p>
              )}
              {isTeacher && teacherCourses.length === 0 && (
                <p>Create a course in Manage Courses first, then you can upload its PDFs here.</p>
              )}
              {!isTeacher && courses.length === 0 && (
                <p>You need an approved course enrollment before you can access course materials.</p>
              )}
            </section>

            {materialCourseId && (
              <>
                <div className="section-heading" style={{ marginTop: "28px" }}>
                  <div>
                    <p className="eyebrow">PDF LIBRARY</p>
                    <h2>Available materials</h2>
                  </div>
                </div>

                {materialsLoading ? (
                  <p>Loading course materials...</p>
                ) : courseMaterials.length === 0 ? (
                  <div className="empty-card">
                    <span>📄</span>
                    <h3>No materials uploaded yet</h3>
                    <p>{isTeacher ? "Upload a PDF above to share it with approved students." : "Your teacher has not uploaded materials for this course yet."}</p>
                  </div>
                ) : (
                  <section className="course-list">
                    {courseMaterials.map((material) => (
                      <article className="course-card" key={material.id}>
                        <div className="course-cover">
                          <span>📄</span>
                          <span className="course-badge">PDF MATERIAL</span>
                        </div>
                        <div className="course-details">
                          <span className="category-tag">COURSE RESOURCE</span>
                          <h3>{material.title}</h3>
                          <p>{material.filename}</p>
                          <div className="course-bottom">
                            <span>
                              {material.uploaded_at
                                ? `Uploaded ${new Date(material.uploaded_at).toLocaleDateString()}`
                                : `Material ID: ${material.id}`}
                            </span>
                            <button
                              className="primary-button"
                              onClick={() => downloadCourseMaterial(material)}
                            >
                              Download PDF ↓
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </section>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === "AI Study Assistant" && (
          <div className="empty-card">
            <span>🤖</span>
            <h3>AI Study Assistant</h3>
            <p>Our GenAI study assistant will be built in the next phase.</p>
          </div>
        )}

        {activeTab === "Assignments" && (
          <section className="assignment-workspace">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{isTeacher ? "TEACHER WORKSPACE" : "YOUR COURSEWORK"}</p>
                <h2>{isTeacher ? "Manage Assignments" : "Assignments"}</h2>
              </div>
              <button
                className="text-button"
                onClick={() => loadAssignments(assignmentCourseId, token)}
                disabled={!assignmentCourseId || assignmentsLoading}
              >
                {assignmentsLoading ? "Refreshing..." : "Refresh ↻"}
              </button>
            </div>

            <section className="empty-card assignment-panel">
              <label htmlFor="assignment-course">Choose course</label>
              <select
                id="assignment-course"
                value={assignmentCourseId}
                onChange={(event) => {
                  const id = event.target.value;
                  setAssignmentCourseId(id);
                  setAssignments([]);
                  setSelectedAssignment(null);
                  setMySubmission(null);
                  setTeacherSubmissions([]);
                  if (id) loadAssignments(id, token);
                }}
              >
                <option value="">Select a course</option>
                {(isTeacher ? teacherCourses : courses).map((course) => (
                  <option key={course.id} value={course.id}>{course.title}</option>
                ))}
              </select>

              {isTeacher && (
                <form className="assignment-form" onSubmit={createAssignment}>
                  <h3>Create a new assignment</h3>
                  <label htmlFor="assignment-title">Assignment title</label>
                  <input id="assignment-title" value={assignmentTitle} onChange={(e) => setAssignmentTitle(e.target.value)} placeholder="e.g. Python Assignment 1" required maxLength={200} />
                  <label htmlFor="assignment-description">Instructions</label>
                  <textarea id="assignment-description" value={assignmentDescription} onChange={(e) => setAssignmentDescription(e.target.value)} placeholder="Describe what students need to complete..." rows={4} />
                  <label htmlFor="assignment-due-date">Due date (optional)</label>
                  <input id="assignment-due-date" type="datetime-local" value={assignmentDueDate} onChange={(e) => setAssignmentDueDate(e.target.value)} />
                  <button className="primary-button" disabled={creatingAssignment || !assignmentCourseId}>
                    {creatingAssignment ? "Creating..." : "Create Assignment +"}
                  </button>
                </form>
              )}

              {!assignmentCourseId && (
                <p>{isTeacher ? "Select one of your courses to create and manage assignments." : "Select an approved course to view its assignments."}</p>
              )}
              {!isTeacher && courses.length === 0 && <p>You need an approved course enrollment to access assignments.</p>}
            </section>

            {assignmentCourseId && (
              <div className="assignment-list">
                <div className="section-heading assignment-list-heading">
                  <h2>Course assignments</h2>
                  <span>{assignments.length} found</span>
                </div>
                {assignmentsLoading ? <p>Loading assignments...</p> : assignments.length === 0 ? (
                  <div className="empty-card"><span>📝</span><h3>No assignments yet</h3><p>{isTeacher ? "Create the first assignment using the form above." : "Your teacher has not added any assignments for this course yet."}</p></div>
                ) : assignments.map((assignment) => (
                  <article className="assignment-card" key={assignment.id}>
                    <div className="assignment-card-top">
                      <span className="category-tag">ASSIGNMENT #{assignment.id}</span>
                      {assignment.due_date && <span className="assignment-due">Due {new Date(assignment.due_date).toLocaleString()}</span>}
                    </div>
                    <h3>{assignment.title}</h3>
                    <p>{assignment.description || "No additional instructions provided."}</p>
                    <div className="assignment-actions">
                      <button className="primary-button" onClick={() => {
                        setSelectedAssignment(assignment);
                        setSubmissionAnswer("");
                        setSubmissionFile(null);
                        if (isStudent) loadMySubmission(assignment.id, token);
                        else loadTeacherSubmissions(assignment.id, token);
                      }}>
                        {isTeacher ? "View submissions →" : "Open assignment →"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {selectedAssignment && (
              <section className="assignment-detail">
                <div className="section-heading">
                  <div><p className="eyebrow">ASSIGNMENT DETAILS</p><h2>{selectedAssignment.title}</h2></div>
                  <button className="text-button" onClick={() => { setSelectedAssignment(null); setMySubmission(null); setTeacherSubmissions([]); }}>Close ✕</button>
                </div>
                <p className="assignment-instructions">{selectedAssignment.description || "No additional instructions provided."}</p>

                {isStudent && (
                  <>
                    {mySubmission && (
                      <div className="submission-status">
                        <strong>Your latest submission</strong>
                        <p>Submitted: {mySubmission.submitted_at ? new Date(mySubmission.submitted_at).toLocaleString() : "Recorded"}</p>
                        {mySubmission.filename && <p>Attached file: {mySubmission.filename}</p>}
                        {mySubmission.marks !== null && mySubmission.marks !== undefined && <p><strong>Marks:</strong> {mySubmission.marks}/100</p>}
                        {mySubmission.feedback && <p><strong>Teacher feedback:</strong> {mySubmission.feedback}</p>}
                      </div>
                    )}
                    <form className="assignment-form submission-form" onSubmit={submitAssignment}>
                      <h3>{mySubmission ? "Submit again / update your work" : "Submit your work"}</h3>
                      <label htmlFor="submission-answer">Your answer</label>
                      <textarea id="submission-answer" rows={5} value={submissionAnswer} onChange={(e) => setSubmissionAnswer(e.target.value)} placeholder="Type your answer here (optional if attaching a file)..." />
                      <label htmlFor="assignment-submission-file">Attach file (PDF, DOC, DOCX, TXT or ZIP)</label>
                      <input id="assignment-submission-file" type="file" accept=".pdf,.doc,.docx,.txt,.zip" onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)} />
                      <button className="primary-button" disabled={submittingAssignment}>{submittingAssignment ? "Submitting..." : "Submit Assignment ↑"}</button>
                    </form>
                  </>
                )}

                {isTeacher && (
                  <div className="submission-review">
                    <div className="section-heading"><h3>Student submissions</h3><button className="text-button" onClick={() => loadTeacherSubmissions(selectedAssignment.id, token)}>Refresh ↻</button></div>
                    {submissionsLoading ? <p>Loading submissions...</p> : teacherSubmissions.length === 0 ? (
                      <div className="empty-card"><span>📭</span><h3>No submissions yet</h3><p>Student submissions will appear here.</p></div>
                    ) : teacherSubmissions.map((submission) => (
                      <article className="submission-card" key={submission.id}>
                        <div><strong>{submission.student_name || submission.full_name || `Student ID: ${submission.student_id}`}</strong><p>{submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : "Submission received"}</p></div>
                        {submission.answer_text && <p className="submission-answer">{submission.answer_text}</p>}
                        {submission.filename && <p className="submission-file">Attached: {submission.filename}</p>}
                        <div className="grade-fields">
                          <label>Marks (out of 100)
                            <input type="number" min="0" max="100" step="0.5" value={gradeValues[submission.id]?.marks ?? submission.marks ?? ""} onChange={(e) => setGradeValues((prev) => ({ ...prev, [submission.id]: { ...prev[submission.id], marks: e.target.value } }))} />
                          </label>
                          <label>Feedback
                            <textarea rows={2} value={gradeValues[submission.id]?.feedback ?? submission.feedback ?? ""} onChange={(e) => setGradeValues((prev) => ({ ...prev, [submission.id]: { ...prev[submission.id], feedback: e.target.value } }))} placeholder="Write feedback for the student..." />
                          </label>
                          <button className="primary-button" disabled={gradingId === submission.id} onClick={() => gradeSubmission(submission.id)}>{gradingId === submission.id ? "Saving..." : "Save grade"}</button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </section>
        )}

        {activeTab === "My Profile" && (
          <section className="profile-page">
            <div className="profile-card">
              <div className="profile-photo-wrap">
                {photoPreview || profilePhoto ? (
                  <img className="profile-photo-large" src={photoPreview || profilePhoto} alt="Your profile" />
                ) : (
                  <div className="profile-photo-placeholder">{user?.full_name?.[0] || "U"}</div>
                )}
              </div>
              <h2>{user?.full_name || "Your profile"}</h2>
              <p className="profile-muted">{user?.email}</p>
              <span className="profile-role">{user?.role || "student"}</span>
              <div className="profile-actions">
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => saveProfilePhoto(event.target.files?.[0])} />
                <button className="primary-button" onClick={() => fileInputRef.current?.click()} disabled={photoBusy}>Upload photo</button>
                <button className="secondary-button" onClick={cameraActive ? stopProfileCamera : startProfileCamera} disabled={photoBusy}>{cameraActive ? "Close camera" : "Take photo"}</button>
                {profilePhoto && <button className="text-button profile-remove" onClick={removeProfilePhoto} disabled={photoBusy}>Remove photo</button>}
              </div>
              {cameraActive && (
                <div className="profile-camera">
                  <video ref={videoRef} autoPlay playsInline muted onLoadedMetadata={(event) => event.currentTarget.play().catch(() => {})} />
                  <button className="primary-button" onClick={captureProfilePhoto}>Capture & save</button>
                </div>
              )}
              <p className="profile-hint">JPG, PNG, or WEBP · Maximum 5 MB. You can upload an existing photo or take one with your webcam.</p>
            </div>
          </section>
        )}

        {activeTab === "Attendance" && isStudent && (
          <section className="face-registration-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">BIOMETRIC ATTENDANCE SETUP</p>
                <h2>Student Face Registration</h2>
              </div>
              <button className="text-button" onClick={() => loadFaceRegistrationStatus(token)} disabled={faceStatusLoading}>
                {faceStatusLoading ? "Checking..." : "Refresh status ↻"}
              </button>
            </div>

            <div className="face-privacy-note">
              <strong>Your choice and privacy matter</strong>
              <p>Face registration is optional. With your consent, five live camera samples are processed to create a face embedding for future attendance matching. The sample images are not retained by this feature; only the embedding and consent timestamp are stored. You can delete the registration later. A non-biometric attendance option should remain available.</p>
            </div>

            <div className="face-status-card">
              <div>
                <span className="category-tag">REGISTRATION STATUS</span>
                <h3>{faceStatusLoading ? "Checking status..." : faceStatus?.registered ? "Face registered" : "Not registered"}</h3>
                <p>{faceStatus?.registered ? "Your face embedding is saved for attendance matching." : "You have not registered a face for attendance yet."}</p>
                {faceStatus?.registered_at && <small>Registered: {new Date(faceStatus.registered_at).toLocaleString()}</small>}
              </div>
              <span className={`face-status-pill ${faceStatus?.registered ? "is-registered" : ""}`}>{faceStatus?.registered ? "Active" : "Pending"}</span>
            </div>

            <div className="face-registration-card">
              <div className="section-heading">
                <div>
                  <h3>Live attendance sessions</h3>
                  <p>Join a class only after your teacher starts attendance.</p>
                </div>
                <button className="secondary-button" onClick={() => loadStudentActiveAttendanceSessions(token)} disabled={attendanceSessionsLoading}>
                  {attendanceSessionsLoading ? "Refreshing..." : "Refresh sessions ↻"}
                </button>
              </div>
              {attendanceSessionsLoading && activeAttendanceSessions.length === 0 ? (
                <p>Loading active sessions...</p>
              ) : activeAttendanceSessions.length === 0 ? (
                <p>No active attendance sessions right now.</p>
              ) : (
                <div className="face-sample-list">
                  {activeAttendanceSessions.map((session) => (
                    <div className="attendance-scan-session" key={session.session_id}>
                      <div>
                        <strong>{session.course_title}</strong>
                        <p>Session started: {new Date(session.started_at).toLocaleString()}</p>
                        {!session.face_registered && <p className="error-message">Register your face first to scan attendance.</p>}
                      </div>
                      {attendanceCameraSession !== session.session_id && (
                        <button className="primary-button" disabled={!session.face_registered || attendanceScanBusy} onClick={() => startAttendanceScanCamera(session.session_id)}>
                          Open scan camera
                        </button>
                      )}
                      {attendanceCameraSession === session.session_id && (
                        <div className="face-camera-panel">
                          <video ref={attendanceVideoRef} autoPlay playsInline muted onLoadedMetadata={(event) => event.currentTarget.play().catch(() => {})} />
                          <p>Keep your face centered, remove sunglasses, and use good lighting.</p>
                          <div className="face-capture-actions">
                            <button className="primary-button" onClick={() => captureAndScanAttendance(session.session_id)} disabled={attendanceScanBusy}>
                              {attendanceScanBusy ? "Verifying face..." : "Scan & mark attendance"}
                            </button>
                            <button className="secondary-button" onClick={stopAttendanceScanCamera} disabled={attendanceScanBusy}>Close camera</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {attendanceResult && (
                <div className="face-status-card attendance-result-card">
                  <div>
                    <span className="category-tag">ATTENDANCE RESULT</span>
                    <h3>{attendanceResult.data.status === "present" ? "✓ PRESENT" : attendanceResult.data.status === "verification_failed" ? "✕ ABSENT — VERIFICATION FAILED" : "⚠ FACE NOT MATCHED"}</h3>
                    <p>{attendanceResult.data.message}</p>
                    {attendanceResult.data.attempts != null && attendanceResult.data.status !== "verification_failed" && <small>Attempts: {attendanceResult.data.attempts}/3 · Remaining: {attendanceResult.data.remaining_attempts}</small>}
                    {attendanceResult.data.marked_at && <small>Marked at: {new Date(attendanceResult.data.marked_at).toLocaleString()}</small>}
                  </div>
                  <span className={`face-status-pill ${attendanceResult.data.status === "present" ? "is-registered" : ""}`}>{attendanceResult.data.status === "present" ? "Present" : attendanceResult.data.status === "verification_failed" ? "Absent" : "Retry"}</span>
                </div>
              )}
            </div>

            {!faceStatus?.registered && (
              <div className="face-registration-card">
                <h3>Register your face</h3>
                <p>Use a well-lit area, keep your face clearly visible, and capture five samples. Slightly change your head angle between captures. Avoid sunglasses or face coverings during registration.</p>
                <label className="face-consent-row">
                  <input type="checkbox" checked={faceConsent} onChange={(event) => setFaceConsent(event.target.checked)} />
                  <span>I voluntarily consent to processing my face images to generate and store a face embedding for Smart LMS attendance. I understand that registration is optional and I can request deletion.</span>
                </label>
                {!faceCameraActive ? (
                  <button className="primary-button" onClick={startFaceCamera} disabled={!faceConsent || faceBusy}>
                    Open camera
                  </button>
                ) : (
                  <div className="face-camera-panel">
                    <video ref={faceVideoRef} autoPlay playsInline muted onLoadedMetadata={(event) => event.currentTarget.play().catch(() => {})} />
                    <p className="face-capture-count">Captured samples: {faceCaptures.length} / 5</p>
                    <div className="face-capture-actions">
                      <button className="primary-button" onClick={captureFaceFrame} disabled={faceCaptures.length >= 5 || faceBusy}>Capture sample {faceCaptures.length + 1}</button>
                      <button className="secondary-button" onClick={stopFaceCamera} disabled={faceBusy}>Close camera</button>
                    </div>
                    <div className="face-sample-list">
                      {faceCaptures.map((file, index) => <span key={`${file.name}-${index}`}>✓ Sample {index + 1}</span>)}
                    </div>
                    <button className="primary-button" onClick={submitFaceRegistration} disabled={faceCaptures.length !== 5 || faceBusy}>
                      {faceBusy ? "Registering..." : "Submit face registration"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {faceStatus?.registered && (
              <div className="face-registration-card">
                <h3>Manage your registration</h3>
                <p>You can withdraw consent and delete your stored face embedding at any time.</p>
                <button className="secondary-button profile-remove" onClick={removeFaceRegistration} disabled={faceBusy}>
                  {faceBusy ? "Please wait..." : "Delete face registration"}
                </button>
              </div>
            )}
          </section>
        )}

        {activeTab === "Attendance" && isTeacher && (
          <section className="face-registration-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">LIVE CLASS ATTENDANCE</p>
                <h2>Teacher Attendance Workspace</h2>
              </div>
              <button className="secondary-button" onClick={refreshAttendance} disabled={attendanceBusy}>Refresh ↻</button>
            </div>

            <div className="face-registration-card">
              <h3>Start an attendance session</h3>
              <p>Select one of your courses. Students can scan only while the session is active.</p>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                <select className="form-input" value={attendanceCourseId} onChange={(e) => setAttendanceCourseId(e.target.value)} style={{ minWidth: "240px" }}>
                  <option value="">Select course</option>
                  {teacherCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
                </select>
                <button className="primary-button" onClick={startAttendanceSession} disabled={attendanceBusy || !attendanceCourseId}>
                  {attendanceBusy ? "Please wait..." : "Start Attendance"}
                </button>
              </div>
              {teacherCourses.length === 0 && <p className="profile-hint">You don't have any courses yet. Create a course first in Manage Courses.</p>}
            </div>

            <div className="face-registration-card">
              <h3>Active sessions</h3>
              {attendanceSessions.length === 0 ? <p>No active attendance sessions.</p> : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {attendanceSessions.map((session) => (
                    <div key={session.session_id} style={{ border: "1px solid #e5e7eb", borderRadius: "12px", padding: "14px", display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                      <div>
                        <strong>{session.course_title}</strong>
                        <p style={{ margin: "6px 0 0" }}>Started: {new Date(session.started_at).toLocaleString()}</p>
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button className="secondary-button" onClick={() => loadAttendanceRoster(session.session_id, token)}>View roster</button>
                        <button className="secondary-button" onClick={() => closeAttendanceSession(session.session_id)} disabled={attendanceBusy}>Close session</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {attendanceRoster && (
              <div className="face-registration-card">
                <div className="section-heading">
                  <div>
                    <h3>{attendanceRoster.course_title} — Attendance</h3>
                    <p>{attendanceRoster.present_count} present · {attendanceRoster.absent_count || 0} absent · {attendanceRoster.verification_failed_count || 0} verification failed / {attendanceRoster.total_enrolled} enrolled</p>
                  </div>
                  <button className="secondary-button" onClick={() => loadAttendanceRoster(attendanceRoster.session_id, token)}>Refresh roster</button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead><tr><th style={{ textAlign: "left", padding: "10px" }}>Student</th><th style={{ textAlign: "left", padding: "10px" }}>Email</th><th style={{ textAlign: "left", padding: "10px" }}>Status</th><th style={{ textAlign: "left", padding: "10px" }}>Marked at</th></tr></thead>
                    <tbody>
                      {attendanceRoster.students.map((student) => (
                        <tr key={student.student_id} style={{ borderTop: "1px solid #e5e7eb" }}>
                          <td style={{ padding: "10px" }}>{student.student_name}</td>
                          <td style={{ padding: "10px" }}>{student.email}</td>
                          <td style={{ padding: "10px" }}><strong>{student.status === "present" ? "PRESENT" : student.status === "absent" ? "ABSENT" : student.status === "verification_failed" ? "ABSENT — VERIFICATION FAILED" : "Not scanned"}</strong>{student.attempts > 0 && <small style={{ display: "block" }}>Failed attempts: {student.attempts}/3</small>}</td>
                          <td style={{ padding: "10px" }}>{student.marked_at ? new Date(student.marked_at).toLocaleTimeString() : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {attendanceRoster.students.length === 0 && <p>No approved students enrolled in this course yet.</p>}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
