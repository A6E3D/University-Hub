# Backend image (Abeed, 2026-11-27). Decisions are in docs/docker.md.
FROM python:3.14-slim

# No .pyc files and unbuffered logs (so `docker compose logs` is live).
# PYTHONPATH makes `import backend` work from src/ without installing the
# project itself, so only the (cached) dependency layer has to be rebuilt
# when dependencies change, never when code changes.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/src \
    POETRY_VIRTUALENVS_CREATE=false \
    POETRY_NO_INTERACTION=1

WORKDIR /app
RUN pip install --no-cache-dir poetry

# Dependencies first: this layer is reused until pyproject/poetry.lock change.
# README.md is needed because pyproject.toml names it as the project readme.
COPY pyproject.toml poetry.lock README.md ./
RUN poetry install --only main --no-root

COPY src ./src
COPY sql ./sql

# Don't run as root inside the container.
RUN useradd --create-home app
USER app

EXPOSE 8000
CMD ["uvicorn", "backend.backend_api:app", "--host", "0.0.0.0", "--port", "8000"]
