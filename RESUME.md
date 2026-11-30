# Angular POCs: Resume Snapshot (paused 2026-11-26)

Work was paused mid-run. Each POC folder has its own `STATUS.md` (written by its agent at pause time) with exact progress and the commands to resume. This file is the overall index.

## Layout

| Folder | Scope | Runtime | Build | Tests | Remaining |
|---|---|---|---|---|---|
| `01-angular16-fundamentals` | Components, signals, change detection, forms, RxJS | Angular 16.2 in Docker (node:18; image `ng16poc-chromium`, volume `ng16poc_node_modules`). Local Node 22 build hangs. | ✅ prod | ⚠️ 70/72 | Fix 2 diagnosed failures: the signals equality assumption (test + doc 02) and an NG0100 bug on the shareReplay page. Re-run tests, rebuild, VALIDATION.md |
| `02-angular16-auth-rbac` | Routing, RBAC guards, JWT/refresh interceptors, file download, ProblemDetails | .NET 10 API + Angular 16.2, both local (no Docker) | ✅ API, ✅ web (rebuild needed) | ✅ .NET 34/34, ✅ smoke; ❌ Karma never run (11 spec files) | Run `ng test`, fix failures, rebuild, VALIDATION.md, optional serve on 4202 |
| `03-angular17-18` | v17 + v18 features | Angular 18.2 in Docker (node:20; `ng18poc-chromium`, `ng18-poc-*`, `ng18poc_node_modules`) | ✅ | ✅ 58/58 | docs/06-v18-misc.md, proofread 05-zoneless.md, VALIDATION.md, README.md |
| `04-angular19-20` | v19 + v20 features (zoneless + SSR) | Angular 20.3 in Docker (node:22; `ng1920-poc-base`, `ng1920-poc:test`, `ng1920_node_modules`) | ✅ (7 routes prerendered) | ✅ 46/46 | Rebuild with the `allowedHosts` fix and re-check SSR, add a note to doc 04, run tests from the image, VALIDATION.md, README.md |
| `05-angular21-22` | v21 + v22 features | Angular 22.3 in Docker (node:24, Vitest; `ng22-poc`, `ng22-node-modules`) | ✅ | ✅ 54/54 | docs 10–12 (injectAsync/debounced, misc v22, upgrading 16→22), VALIDATION.md, README.md, update PLAN.md |

All containers and processes were stopped at pause. Verified: no POC containers or node/dotnet processes left running.

## Prerequisites for resuming

```bash
# Docker CLI is not on PATH by default in Git Bash:
export PATH="/c/Users/SaifKhan/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
# Git Bash volume mounts need:
export MSYS_NO_PATHCONV=1
# Local Chrome (for any local Karma runs):
export CHROME_BIN="C:/Program Files/Google/Chrome/Application/chrome.exe"
```

Docker Desktop must be running. Don't prune the images or named volumes listed above, because they hold the installed node_modules. Without them, resuming means reinstalling everything.

## How to resume

Tell Claude: *"Resume the Angular POCs from D:\angular-pocs\RESUME.md"*. Each POC agent continues from its `STATUS.md` → finishes the remaining steps in `PLAN.md` → runs build + tests → writes `VALIDATION.md`.

Original requirements for every POC: PLAN.md first → topic docs (explanation, then interview Q&A, then code from the POC) → working POC → build → tests must pass honestly (no deleting/skipping) → VALIDATION.md + README.md. Ports: API 5080, dev servers 4201–4205.
