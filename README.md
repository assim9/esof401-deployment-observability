# ESOF401 – From Code to Production

**Package, deploy and observe a small application**

| | |
|---|---|
| Student | Asim Selim Abdelhamid Selim |
| Student ID | 20222022366 |
| Course | ESOF401 – Software Deployment and Maintenance (2026–27) |
| Repository | https://github.com/assim9/esof401-deployment-observability |

A small **Notes API** (Node.js + Express) that is packaged with **Docker**, built and tested automatically with **GitHub Actions**, monitored with **Prometheus + Grafana**, and its logs collected with **Grafana Loki** (bonus tool).

## Chosen tools

| Phase | Tool | What it does here |
|---|---|---|
| Packaging | Docker + Docker Compose | Builds the app image and starts the app and all tools with one command |
| Deployment (CI/CD) | GitHub Actions | On every push: build → test → package (Docker image) → smoke test → push to GitHub Container Registry |
| Monitoring | Prometheus + Grafana | Prometheus scrapes `/metrics` every 5 s; Grafana shows the dashboard; alert rules for errors and downtime |
| Logging (bonus) | Grafana Loki + Grafana Alloy | Alloy reads the app's JSON logs from Docker and sends them to Loki; Grafana searches and filters them by level |

## Architecture

```
                       git push
  Developer ─────────────────────────► GitHub repository
                                              │
                                              ▼
                                  GitHub Actions pipeline
                     build (npm ci) → test (npm test) → package (docker build)
                                → smoke test (/health) → push image
                                              │
                                              ▼
                                GitHub Container Registry (ghcr.io)

  docker compose up (local machine)
  ┌───────────────────────────────────────────────────────────────────┐
  │                                                                   │
  │   Notes API (app:3000) ──/metrics──► Prometheus (9090) ──┐        │
  │        │                                                 ├──► Grafana (3001)
  │        └──JSON logs──► Alloy (12345) ──► Loki (3100) ────┘        │
  │                                                                   │
  └───────────────────────────────────────────────────────────────────┘
```

## The application

| Endpoint | Description |
|---|---|
| `GET /health` | Status of the application (used by Docker's healthcheck and the pipeline smoke test) |
| `GET /metrics` | Prometheus metrics (request counter, response-time histogram, notes gauge, Node.js process metrics) |
| `GET /notes` | List all notes |
| `GET /notes/:id` | Get one note |
| `POST /notes` | Create a note: `{"title": "...", "body": "..."}` |
| `DELETE /notes/:id` | Delete a note |

- Logs are structured JSON (pino) with the levels `info`, `warn` and `error`. Every log line contains the student name and ID.
- `FAIL_RATE` and `SLOW_RATE` (0–1) make a share of requests fail or become slow on purpose, so errors and slow requests appear in the tools during the demonstration. Docker Compose sets both to `0.05`.
- Notes are stored in memory, so they are lost when the container restarts.

## Requirements

- Docker Desktop (Docker Engine + Compose v2), at least 8 GB RAM
- Node.js 22 (only to run the tests and the traffic script outside Docker)
- Free ports: 3000, 3001, 3100, 9090, 12345

## How to run everything

```bash
git clone https://github.com/assim9/esof401-deployment-observability.git
cd esof401-deployment-observability
docker compose up -d --build
docker compose ps
```

Wait about 30 seconds until all five containers are up (`notes-api` shows `healthy`).

| Service | URL | Login |
|---|---|---|
| Notes API | http://localhost:3000/health | – |
| Grafana dashboard | http://localhost:3001/d/esof401-notes-api | `admin` / `admin` |
| Prometheus targets | http://localhost:9090/targets | – |
| Prometheus alerts | http://localhost:9090/alerts | – |
| Loki (API only) | http://localhost:3100/ready | – |
| Alloy pipeline | http://localhost:12345 | – |

To use another Grafana password, create a local `.env` file (it is ignored by Git) with `GRAFANA_ADMIN_PASSWORD=yourpassword`.

## Generate traffic

```bash
npm ci
node scripts/traffic.js 400
```

This sends 400 requests (normal requests, 400/404 client errors and some 500 errors). The dashboard refreshes every 5 seconds.

Manual examples:

```bash
curl -X POST localhost:3000/notes -H "Content-Type: application/json" -d '{"title":"First note","body":"hello"}'
curl localhost:3000/notes
curl -X DELETE localhost:3000/notes/1
```

## Search and filter logs (Loki)

In Grafana open **Explore**, choose the **Loki** data source and run:

```
{service="app"} | json
{service="app", level="error"}
{service="app", level="warn"} | json | route="/notes/:id"
```

The dashboard also has the panels *Log lines per minute by level*, *Error logs* and *All app logs*.

## Run the tests

```bash
npm ci
npm test
```

## Stop

```bash
docker compose down        # stop and remove the containers, keep the data volumes
docker compose down -v     # also delete the Prometheus, Grafana and Loki data
```

## Repository structure

```
.
├── .github/workflows/ci.yml        # GitHub Actions pipeline
├── Dockerfile                      # app image
├── .dockerignore
├── docker-compose.yml              # app + Prometheus + Grafana + Loki + Alloy
├── monitoring/
│   ├── prometheus/prometheus.yml   # scrape configuration
│   ├── prometheus/alerts.yml       # alert rules
│   ├── grafana/provisioning/       # data sources and dashboard provider
│   ├── grafana/dashboards/         # dashboard as JSON
│   ├── loki/loki-config.yaml       # Loki storage and retention
│   └── alloy/config.alloy          # log collection from Docker to Loki
├── scripts/traffic.js              # traffic generator
├── src/                            # application code
└── test/app.test.js                # automated tests
```

## Secrets

No passwords, tokens or keys are stored in this repository. The pipeline logs in to the registry with the temporary `GITHUB_TOKEN` that GitHub creates for every run. The Grafana password comes from an environment variable.

## AI assistance

Claude (Anthropic) was used to explain concepts, draft configuration files and help debug errors. All configurations were run, tested and checked on my own machine.
