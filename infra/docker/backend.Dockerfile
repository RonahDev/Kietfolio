# =============================================================================
# Production Multi-Stage Dockerfile for Kietfolio Backend (Monorepo)
# =============================================================================

# Stage 1: Build TypeScript artifacts
FROM node:24-alpine AS builder

WORKDIR /app

# Copy root workspace configurations
COPY package*.json ./
COPY packages/shared-types/package*.json ./packages/shared-types/
COPY apps/backend/package*.json ./apps/backend/

RUN npm ci

# Copy source files
COPY packages/shared-types/ ./packages/shared-types/
COPY apps/backend/ ./apps/backend/

# Build shared types and backend
RUN npm run build:types
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
RUN npm --prefix apps/backend run prisma:generate
RUN npm run build:backend

# Stage 2: Production Execution Image
FROM node:24-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY packages/shared-types/package*.json ./packages/shared-types/
COPY apps/backend/package*.json ./apps/backend/

RUN npm ci --omit=dev

COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist
COPY --from=builder /app/apps/backend/prisma ./apps/backend/prisma

WORKDIR /app/apps/backend
ENV DATABASE_URL=postgresql://runtime:runtime@db:5432/kietfolio?schema=public
RUN npx prisma generate --schema=prisma/schema.prisma

EXPOSE 5000

USER node

CMD ["sh", "-c", "npx prisma migrate deploy --schema=prisma/schema.prisma && node dist/server.js"]
