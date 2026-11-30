# Angular 19/20 POC - reproducible install, build and test in a container.
# Angular 20 supports Node ^20.19 || ^22.12 || ^24.0  -> node:22-bookworm
FROM node:22-bookworm AS base
ENV NG_CLI_ANALYTICS=false \
    CHROME_BIN=/usr/bin/chromium \
    CI=true
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- deps (cached layer) ----
FROM base AS deps
COPY app/package.json app/package-lock.json ./
RUN npm ci

# ---- source + build ----
FROM deps AS build
COPY app/ ./
RUN npx ng version && npx ng build

# ---- default command runs the unit tests (headless chromium) ----
FROM build AS test
CMD ["npx", "ng", "test", "--watch=false", "--browsers=ChromeHeadlessCI"]
