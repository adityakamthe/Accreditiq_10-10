# ==========================================
# AccreditIQ Multi-Stage Production Dockerfile
# ==========================================

# Stage 1: Build Frontend SPA
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Node.js API Server
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY server/package*.json ./server/
WORKDIR /app/server
RUN npm ci --only=production

WORKDIR /app
COPY server ./server
COPY --from=frontend-builder /app/dist ./dist

EXPOSE 3001
CMD ["node", "server/src/index.js"]
