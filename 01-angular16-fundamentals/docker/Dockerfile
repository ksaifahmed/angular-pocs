# Node 18 (inside Angular 16's supported range) + Chromium for headless Karma tests
FROM node:18-bookworm
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium \
 && rm -rf /var/lib/apt/lists/*
ENV CHROME_BIN=/usr/bin/chromium \
    NG_CLI_ANALYTICS=false
WORKDIR /app
