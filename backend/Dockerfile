FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["sh", "-c", "\
    echo 'Waiting for database...' && \
    RETRIES=30 && \
    until python -c \"import asyncio; import asyncpg; asyncio.run(asyncpg.connect('${DATABASE_URL}'))\" 2>/dev/null || [ $RETRIES -eq 0 ]; do \
        echo \"Database not ready, retrying... ($RETRIES attempts left)\"; \
        RETRIES=$((RETRIES-1)); \
        sleep 2; \
    done && \
    if [ $RETRIES -eq 0 ]; then \
        echo 'Could not connect to database, exiting'; \
        exit 1; \
    fi && \
    echo 'Database is ready!' && \
    alembic upgrade head && \
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload \
"]