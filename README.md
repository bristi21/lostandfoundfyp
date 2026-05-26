# lostit

Lost and found web app with a Node.js/Express backend, MongoDB storage, and a separate FastAPI AI embedding service.

## Backend

From the `server` folder:

```bash
npm install
npm run dev
```

The backend defaults to `http://localhost:5000`.

Optional environment variables:

```bash
MONGO_URI=mongodb://127.0.0.1:27017/lostit
AI_SERVICE_URL=http://localhost:8000
AI_MATCH_THRESHOLD=0.7
```

## AI Service

From the `ai-service` folder:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The service loads the sentence-transformers CLIP model `clip-ViT-B-32` and exposes:

```text
POST /generate-embedding
```

The backend sends the uploaded item image and item description to this endpoint. If the AI service is down, times out, or does not return both embeddings, the item still saves and its `aiMatchingStatus` is set to `pending`.

## AI Matching

Each item stores:

```text
imageEmbedding
textEmbedding
category
aiMatchingStatus
```

When a lost item is created it is compared with found items, and when a found item is created it is compared with lost items.

Final score:

```text
image similarity * 0.50
text similarity * 0.30
category match * 0.10
location match * 0.10
```

Only the top 5 matches with `finalScore >= 0.70` are returned.
