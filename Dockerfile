# Inventory v3: satu image berisi API (Express) dan web (hasil build Vite) yang disajikan server yang sama.
# Konteks build = folder ini. Rahasia (DB_*, SESSION_SECRET) diisi lewat environment runtime, bukan di image.
# Database tidak ikut: memakai PostgreSQL yang sudah ada.

# 1) Build web
FROM node:22-bookworm-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# 2) Build API (TypeScript ke JavaScript)
FROM node:22-bookworm-slim AS api
WORKDIR /app/api
COPY api/package*.json ./
RUN npm ci
COPY api/ ./
RUN npm run build

# 3) Image akhir: hanya dependensi production + hasil build. Susunan folder meniru repo (api/dist dan web/dist).
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY api/package*.json ./api/
RUN cd api && npm ci --omit=dev && npm cache clean --force
COPY --from=api /app/api/dist ./api/dist
COPY --from=web /app/web/dist ./web/dist
# Folder foto aset: pasang volume di /app/api/uploads supaya tidak hilang saat redeploy.
RUN mkdir api/uploads && chown node:node api/uploads
USER node
EXPOSE 3100
CMD ["node", "api/dist/index.js"]
