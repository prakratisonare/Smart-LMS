
import cv2
from facenet_pytorch import MTCNN

# Initialize pre-trained face detector
detector = MTCNN(keep_all=True, device='cpu')

camera = cv2.VideoCapture(0)

if not camera.isOpened():
    print("Cannot access webcam")
    exit()

print("Face detection started! Press Q to exit.")

while True:
    success, frame = camera.read()

    if not success:
        break

    # Convert OpenCV BGR image to RGB
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

    # Detect faces
    boxes, probabilities = detector.detect(rgb_frame)

    if boxes is not None:
        for box, probability in zip(boxes, probabilities):
            if probability is not None and probability > 0.90:
                x1, y1, x2, y2 = map(int, box)

                cv2.rectangle(
                    frame, (x1, y1), (x2, y2),
                    (0, 255, 0), 2
                )

                cv2.putText(
                    frame,
                    f"Face: {probability:.2f}",
                    (x1, y1 - 10),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (0, 255, 0),
                    2
                )

    cv2.imshow("Smart LMS - Face Detection", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

camera.release()
cv2.destroyAllWindows()
