# Angular 18 POC - reproducible build + test image.
# Angular 18.2 supports Node ^18.19.1 || ^20.11.1 || ^22.0.0  -> node:20-bookworm
#
#   docker build --target build -t ng18-poc-build .          # npm ci + ng build
#   docker build --target test  -t ng18-poc-test  .          # npm ci + chromium
#   docker run --rm ng18-poc-test                            # ng test (ChromeHeadlessCI)
#   docker build --target serve -t ng18-poc-serve . && docker run --rm -p 4203:4203 ng18-poc-serve

# --- base with headless chromium for Karma ----------------------------------
FROM node:20-bookworm AS chromium
RUN apt-get update && apt-get install -y --no-install-recommends chromium \
    && rm -rf /var/lib/apt/lists/*
ENV CHROME_BIN=/usr/bin/chromium \
    NG_CLI_ANALYTICS=false

# --- dependencies ---------------------------------------------------------------
FROM node:20-bookworm AS deps
ENV NG_CLI_ANALYTICS=false
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund

# --- production build -----------------------------------------------------------
FROM deps AS build
COPY app/ ./
RUN npx ng version && npx ng build

# --- unit tests -----------------------------------------------------------------
FROM chromium AS test
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY app/ ./
CMD ["npx", "ng", "test", "--watch=false", "--browsers=ChromeHeadlessCI"]

# --- static serve of the production build (SPA fallback to index.html) -------------
FROM node:20-bookworm AS serve
WORKDIR /srv
RUN npm i -g http-server@14
COPY --from=build /app/dist/app/browser ./
EXPOSE 4203
CMD ["http-server", ".", "-p", "4203", "-P", "http://localhost:4203?"]
