# Reproducible build + test image for the Angular 22 POC.
# Angular 22.3 requires Node ^22.22.3 || ^24.15.0 || >=26 -> node:24-bookworm.
#
#   docker build -t ng22-poc .                      # npm ci + ng build + ng test (fails image build on red)
#   docker run --rm -p 4205:4205 ng22-poc npm start -- --host 0.0.0.0 --port 4205
FROM node:24-bookworm

ENV NG_CLI_ANALYTICS=false \
    CI=true

WORKDIR /app

# Install dependencies first (layer cache)
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy sources
COPY app/ ./

# Production build (fails the image build if it fails)
RUN npx ng build

# Unit tests: Vitest + jsdom (the CLI default in v22 — no browser needed)
RUN npx ng test --watch=false

EXPOSE 4205
CMD ["npx", "ng", "serve", "--host", "0.0.0.0", "--port", "4205"]
