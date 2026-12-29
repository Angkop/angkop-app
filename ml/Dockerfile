FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt constraints.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Sentence-BERT is part of the image, at a fixed revision, so a cold start neither downloads it nor
# depends on Hugging Face being up. MODEL_NAME points at the copy: leave it unset when deploying.
RUN python -c "from huggingface_hub import snapshot_download; snapshot_download('sentence-transformers/all-MiniLM-L6-v2', revision='1110a243fdf4706b3f48f1d95db1a4f5529b4d41', local_dir='/opt/all-MiniLM-L6-v2', allow_patterns=['*.json', '*.txt', '1_Pooling/*', 'model.safetensors'])"
ENV MODEL_NAME=/opt/all-MiniLM-L6-v2 \
    HF_HUB_OFFLINE=1 \
    PYTHONUNBUFFERED=1

COPY app ./app

# The NCF weights are downloaded here at startup, never built into the image.
RUN useradd --create-home angkop && mkdir weights && chown angkop weights
USER angkop

EXPOSE 7860

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
