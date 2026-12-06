FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    DEMO_READ_ONLY=true \
    APP_ENV=pod

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY frontend ./frontend
COPY server.js start.sh ./
COPY config ./config

RUN chmod +x /app/start.sh

EXPOSE 3000
CMD ["/app/start.sh"]