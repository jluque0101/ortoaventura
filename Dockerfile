# syntax=docker/dockerfile:1

# Shared base: Node with the project's dependencies installed from the lockfile.
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Development server with hot reload. Used by `docker compose up`.
FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# Runs every check CI runs. `docker build --target check .` fails if any of them fails.
FROM deps AS check
COPY . .
RUN npm run format:check && npm run lint && npm run typecheck && npm test

# Production build: plain static files in /app/dist.
FROM deps AS build
COPY . .
# All optional and all public once built (they are compiled into the JavaScript).
# With the two Supabase values the game uses the database; without them, the browser only.
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_PUBLISHABLE_KEY=""
# Browser-only mode: PIN for teacher mode. Empty disables teacher mode.
ARG VITE_TEACHER_PIN=""
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_TEACHER_PIN=$VITE_TEACHER_PIN
RUN npm run build

# The built game served by nginx as a non-root user, on port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine AS prod
# Security fixes published for the base image's packages since it was built.
USER root
RUN apk upgrade --no-cache
COPY --from=build /app/dist /usr/share/nginx/html
# Back to the base image's unprivileged user.
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
