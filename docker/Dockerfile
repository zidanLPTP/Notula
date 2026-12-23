# Tahap 1: Build seluruh workspace monorepo Notula
FROM node:22-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY packages/nlp/package.json packages/nlp/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci

COPY packages/ packages/
COPY apps/ apps/

ARG VITE_SITE_URL=
ENV VITE_SITE_URL=${VITE_SITE_URL}

RUN npm run build \
  && cp -r apps/api/src/db/migrations apps/api/dist/db/migrations \
  && npm prune --omit=dev

# Tahap 2: Runtime ringan (satu container API melayani SPA statis)
FROM node:22-slim AS runner

ENV NODE_ENV=production
WORKDIR /app

RUN groupadd --system notula && useradd --system --gid notula notula

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/nlp/package.json ./packages/nlp/package.json
COPY --from=builder /app/packages/nlp/dist ./packages/nlp/dist
COPY --from=builder /app/packages/nlp/rules ./packages/nlp/rules
COPY --from=builder /app/packages/nlp/model ./packages/nlp/model
COPY --from=builder /app/apps/web/dist ./apps/web/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist

RUN mkdir -p /app/data/documents && chown -R notula:notula /app/data

USER notula
WORKDIR /app/apps/api

EXPOSE 3001

CMD ["node", "dist/server.js"]
