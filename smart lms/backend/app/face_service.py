from io import BytesIO

import numpy as np
import torch
from PIL import Image, UnidentifiedImageError
from fastapi import FastAPI, UploadFile, File, HTTPException
from facenet_pytorch import MTCNN, InceptionResnetV1

app = FastAPI(title="Smart LMS Face Processing Service", version="1.0.0")

DEVICE = torch.device("cpu")
detector = MTCNN(keep_all=False, device=DEVICE, image_size=160, margin=20)
recognizer = InceptionResnetV1(pretrained="vggface2").eval().to(DEVICE)


@app.get("/health")
def health():
    return {"status": "healthy", "model": "FaceNet VGGFace2", "device": "cpu"}


@app.post("/compute-embedding")
async def compute_embedding(files: list[UploadFile] = File(...)):
    if len(files) != 5:
        raise HTTPException(status_code=400, detail="Exactly five face samples are required")

    vectors = []
    try:
        for index, upload in enumerate(files, start=1):
            raw = await upload.read()
            if not raw or len(raw) > 5 * 1024 * 1024:
                raise HTTPException(status_code=413, detail=f"Sample {index} is empty or too large")
            try:
                image = Image.open(BytesIO(raw)).convert("RGB")
            except (UnidentifiedImageError, OSError):
                raise HTTPException(status_code=415, detail=f"Sample {index} is not a valid image")

            face = detector(image)
            if face is None:
                raise HTTPException(
                    status_code=422,
                    detail=f"No clear face detected in sample {index}. Please retake all five samples in good lighting.",
                )
            with torch.no_grad():
                vector = recognizer(face.unsqueeze(0).to(DEVICE)).squeeze(0)
                vector = torch.nn.functional.normalize(vector, p=2, dim=0)
            vectors.append(vector.cpu().numpy())
    finally:
        for upload in files:
            await upload.close()

    average = np.mean(np.stack(vectors), axis=0)
    norm = np.linalg.norm(average)
    if norm == 0:
        raise HTTPException(status_code=422, detail="Could not create a stable face embedding")
    average = average / norm
    return {"embedding": average.astype(float).tolist(), "samples_processed": len(vectors)}


@app.post("/compute-single-embedding")
async def compute_single_embedding(file: UploadFile = File(...)):
    """Create one normalized face embedding for an attendance scan."""
    try:
        raw = await file.read()
        if not raw or len(raw) > 5 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image is empty or larger than 5 MB")
        try:
            image = Image.open(BytesIO(raw)).convert("RGB")
        except (UnidentifiedImageError, OSError):
            raise HTTPException(status_code=415, detail="Uploaded file is not a valid image")
        face = detector(image)
        if face is None:
            raise HTTPException(status_code=422, detail="No clear face detected. Adjust lighting and camera position, then try again.")
        with torch.no_grad():
            vector = recognizer(face.unsqueeze(0).to(DEVICE)).squeeze(0)
            vector = torch.nn.functional.normalize(vector, p=2, dim=0)
        return {"embedding": vector.cpu().numpy().astype(float).tolist()}
    finally:
        await file.close()
