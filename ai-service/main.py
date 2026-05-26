from io import BytesIO
from typing import Optional

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from PIL import Image
from sentence_transformers import SentenceTransformer

MODEL_NAME = "clip-ViT-B-32"

app = FastAPI(title="lostit AI embedding service")
model = SentenceTransformer(MODEL_NAME)


def normalize_vector(vector: np.ndarray) -> list[float]:
    norm = np.linalg.norm(vector)
    if norm == 0:
        return vector.astype(float).tolist()
    return (vector / norm).astype(float).tolist()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL_NAME}


@app.post("/generate-embedding")
async def generate_embedding(
    description: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None),
) -> dict[str, list[float]]:
    image_embedding: list[float] = []
    text_embedding: list[float] = []

    try:
        clean_description = (description or "").strip()
        if clean_description:
            text_vector = model.encode(clean_description, convert_to_numpy=True)
            text_embedding = normalize_vector(text_vector)

        if image is not None:
            image_bytes = await image.read()
            if image_bytes:
                pil_image = Image.open(BytesIO(image_bytes)).convert("RGB")
                image_vector = model.encode(pil_image, convert_to_numpy=True)
                image_embedding = normalize_vector(image_vector)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Embedding generation failed: {exc}") from exc

    return {
        "imageEmbedding": image_embedding,
        "textEmbedding": text_embedding,
    }
