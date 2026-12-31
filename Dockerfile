# Stage 1: Build React + TypeScript + Konva frontend
FROM node:22-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Stage 2: Python FastAPI + RapidOCR + LaMa ONNX runtime (Hugging Face Spaces port 7860)
FROM python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    git \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend + built frontend
COPY studio_server.py vision_pipeline.py THIRD_PARTY_LICENSES.md ./
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Pre-download LaMa ONNX inpainting model (198 MB) during image build
RUN mkdir -p /app/models /app/library/templates \
    && curl -fsSL -L -o /app/models/lama.onnx "https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama.onnx" \
    && chmod -R 777 /app/library

ENV PORT=7860
EXPOSE 7860

CMD ["python", "studio_server.py"]
