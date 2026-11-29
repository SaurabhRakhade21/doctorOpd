FROM node:22-bookworm-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    DEMO_READ_ONLY=true \
    PYTHON_API_URL=http://127.0.0.1:5000

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY backend/requirements.txt ./backend/requirements.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r backend/requirements.txt
ENV PATH="/opt/venv/bin:${PATH}"

COPY backend ./backend
COPY frontend ./frontend
COPY server.js start.sh ./

RUN chmod +x /app/start.sh

EXPOSE 3000
CMD ["/app/start.sh"]
