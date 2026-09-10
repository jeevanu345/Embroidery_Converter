# Embroidery AI Converter

A full-stack  web platform that converts raster images (PNG/JPEG) into machine-embroidery-ready DST files using computer vision and a stitch intelligence pipeline.

> **Implementation status:** this is a preliminary platform. Several service integrations are exercised through mocks in the test suite, and the digitizer contains development placeholders and exception fallbacks. Do not interpret the architecture diagram as proof that every production integration or conversion-quality target has been validated end to end.

---

## Architecture

```
Browser ──► Nginx (Frontend) ──► Vite SPA
                │
                ▼ /api/*
         Express API (:4000)
           │        │         │
     ┌─────┼─────┐  │    ┌────┴─────┐
     ▼     ▼     ▼  │    ▼          ▼
  Auth   Jobs  Billing  Redis   PostgreSQL
     │     │             │         │
     │     ├──► BullMQ ──┤         │
     │     │    Queue    │         │
     │     ▼             │         │
     │  Worker(s) ───────┤         │
     │     │             │         │
     │     ▼             │         │
     │  Digitizer ───────┘         │
     │  (Python)                   │
     │     │                       │
     └─────┴──► MinIO ◄───────────┘
              (S3-compatible storage)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend API** | Node.js 20, Express, TypeScript (strict), PostgreSQL (raw SQL via `pg`), Redis (BullMQ + ioredis), MinIO (S3) |
| **AI Pipeline** | Python 3.11, FastAPI, SAM (Segment Anything), OpenCV, scikit-learn, Shapely, NumPy, Pillow |
| **Frontend** | Vite 5, React 18, TypeScript, Tailwind CSS v3, React Router v6, TanStack Query v5, Zustand, Framer Motion, Axios |
| **Auth** | JWT (access + refresh), bcrypt, httpOnly cookies |
| **Payments** | Stripe (subscriptions, webhooks) |
| **Infrastructure** | Docker Compose (7 services), Nginx, Multi-stage Dockerfiles |

## Prerequisites

- **Docker** 24+ and Docker Compose v2+
- **Node.js** 20 LTS (for local development)
- **Python** 3.11+ (for local digitizer development)
- **8GB RAM** minimum (16GB recommended if using SAM)
- **macOS** or **Ubuntu 22.04 LTS**

Optional for SAM (higher quality segmentation):
- SAM `vit_h` checkpoint (~2.4GB) — download separately
- GPU with CUDA support

## Quickstart

### 1. Clone and Configure

```bash
git clone <repo-url> embroidery-ai
cd embroidery-ai
cp .env.example .env
```

### 2. (Optional) Download SAM Checkpoint

For higher-quality AI segmentation, download the SAM model:

```bash
mkdir -p models
cd models
wget https://dl.fbaipublicfiles.com/segment_anything/sam_vit_h_4b8939.pth
cd ..
```

If you skip this step, the digitizer will automatically fall back to OpenCV-based segmentation.

### 3. Build and Start

```bash
# Build all Docker images
docker compose build

# Start everything
docker compose up -d

# Check service health
docker compose ps
```

### 4. Open the App

Navigate to **http://localhost:3000** in your browser.

### 5. Seed Test Users

```bash
docker compose exec api npx ts-node src/scripts/seed.ts
```

**Test accounts:**
| Email | Password | Plan |
|-------|----------|------|
| free@test.com | password123 | Free (3 jobs/month) |
| starter@test.com | password123 | Starter (50 jobs/month) |
| pro@test.com | password123 | Pro (200 jobs/month) |

## Services

| Service | Port | Description |
|---------|------|-------------|
| `frontend` | 3000 | Nginx serving Vite SPA, proxies `/api/` to Express |
| `api` | 4000 | Express.js REST API |
| `worker` | — | BullMQ workers (2 replicas) processing digitize jobs |
| `digitizer` | 8001 | Python FastAPI microservice (image → DST) |
| `db` | 5432 | PostgreSQL 15 |
| `redis` | 6379 | Redis 7 (caching, queues, pub/sub) |
| `minio` | 9000 (API), 9001 (Console) | S3-compatible object storage |

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `POSTGRES_USER` | Yes | `embroidery` | PostgreSQL user |
| `POSTGRES_PASSWORD` | Yes | `changeme` | PostgreSQL password |
| `POSTGRES_DB` | Yes | `embroidery_db` | PostgreSQL database name |
| `DATABASE_URL` | Yes | — | Full PostgreSQL connection string |
| `REDIS_URL` | Yes | `redis://redis:6379` | Redis connection URL |
| `MINIO_ACCESS_KEY` | Yes | `minioadmin` | MinIO access key |
| `MINIO_SECRET_KEY` | Yes | `minioadmin` | MinIO secret key |
| `MINIO_BUCKET` | Yes | `embroidery` | MinIO bucket name |
| `JWT_ACCESS_SECRET` | Yes | — | JWT signing secret (access tokens) |
| `JWT_REFRESH_SECRET` | Yes | — | JWT signing secret (refresh tokens) |
| `JWT_ACCESS_EXPIRE` | No | `15m` | Access token expiry |
| `JWT_REFRESH_EXPIRE` | No | `30d` | Refresh token expiry |
| `DIGITIZER_URL` | Yes | `http://digitizer:8001` | Python digitizer service URL |
| `STRIPE_SECRET_KEY` | No | — | Stripe secret key (for payments) |
| `STRIPE_WEBHOOK_SECRET` | No | — | Stripe webhook signing secret |
| `SMTP_HOST` | No | — | SMTP server for email |
| `NODE_ENV` | No | `development` | Environment (`development`/`production`) |
| `FRONTEND_URL` | Yes | `http://localhost:3000` | Frontend URL for CORS |
| `COOKIE_DOMAIN` | No | `localhost` | Cookie domain |

## API Reference

Base URL: `http://localhost:4000/api`

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/auth/register` | No | Register new user |
| `POST` | `/auth/login` | No | Login, sets httpOnly cookies |
| `POST` | `/auth/refresh` | Cookie | Refresh access token |
| `POST` | `/auth/logout` | Cookie | Logout, clears cookies |
| `GET` | `/auth/me` | Required | Get current user profile |
| `PATCH` | `/auth/me` | Required | Update profile/password |

### Jobs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/jobs/` | Required | Upload image, create digitize job |
| `GET` | `/jobs/` | Required | List user's jobs (cursor pagination) |
| `GET` | `/jobs/:jobId` | Required | Get job details |
| `GET` | `/jobs/:jobId/stream` | Required | SSE progress stream |
| `GET` | `/jobs/:jobId/download` | Required | Presigned DST download URL |
| `DELETE` | `/jobs/:jobId` | Required | Soft-delete job |
| `POST` | `/jobs/:jobId/feedback` | Required | Submit rating (1-5) |

### Billing

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/billing/plans` | No | Get subscription plans |
| `POST` | `/billing/checkout` | Required | Create Stripe checkout session |
| `POST` | `/billing/portal` | Required | Create Stripe billing portal |
| `POST` | `/billing/webhook` | Stripe | Stripe webhook handler |
| `GET` | `/billing/usage` | Required | Get current usage stats |

### Response Format

All API responses use a consistent envelope:

```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "NOT_FOUND",
    "message": "Resource not found"
  }
}
```

## Development

### Local Development (without Docker)

**1. Start infrastructure services:**

```bash
docker compose up -d db redis minio
```

**2. Start the Python digitizer:**

```bash
cd digitizer
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

**3. Start the Express API:**

```bash
cd api
npm install
npm run dev  # ts-node-dev with hot reload
```

**4. Start the worker (separate terminal):**

```bash
cd api
npm run worker
```

**5. Start the frontend:**

```bash
cd frontend
npm install
npm run dev  # Vite dev server on :5173
```

The Vite dev server proxies `/api/*` to `http://localhost:4000`.

### Database Migrations

```bash
# Run migrations
make migrate

# Create a new migration
make migrate-create name=add_new_table
```

### Running Tests

```bash
# API tests (Vitest)
make test-api

# Digitizer tests (pytest)
make test-digitizer
```

### Code Quality

```bash
# Format all code
make format

# Lint
make lint

# Type checking
make type-check
```

## Project Structure

```
embroidery-ai/
├── api/                          # Node.js Express backend
│   ├── src/
│   │   ├── config/               # Environment config, validated at startup
│   │   ├── db/
│   │   │   ├── pool.ts           # pg Pool singleton
│   │   │   ├── migrations/       # SQL migration files
│   │   │   └── repositories/     # Typed raw SQL query functions
│   │   ├── middleware/            # Auth, validation, rate-limit, quota, errors
│   │   ├── routes/                # auth.ts, jobs.ts, billing.ts
│   │   ├── services/              # MinIO storage, Stripe, email, digitizer client
│   │   ├── queue/                 # BullMQ producer + worker
│   │   ├── types/                 # TypeScript interfaces
│   │   ├── utils/                 # Logger, asyncHandler, API response helpers
│   │   └── index.ts               # Express bootstrap + graceful shutdown
│   ├── tests/
│   │   ├── integration/           # Auth, jobs, billing integration tests
│   │   └── unit/                  # Repository unit tests
│   ├── Dockerfile
│   └── package.json
│
├── digitizer/                    # Python FastAPI AI microservice
│   ├── app/
│   │   ├── main.py               # FastAPI /digitize endpoint
│   │   ├── pipeline.py           # Orchestrator: image → DST
│   │   ├── preprocessor.py       # Denoise, quantize, background removal
│   │   ├── segmenter.py          # SAM or OpenCV fallback
│   │   ├── classifier.py         # Run/satin/fill decision tree
│   │   ├── stitch_generator.py   # Stitch patterns (run, satin, tatami fill)
│   │   ├── path_optimizer.py     # Color ordering, nearest-neighbor TSP
│   │   ├── dst_writer.py         # Tajima DST binary format encoder
│   │   └── preview_generator.py  # Replay stitches → PNG preview
│   ├── scripts/                   # test_pipeline.py, validate_dst.py
│   ├── tests/                     # pytest test suite
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/                     # Vite + React SPA
│   ├── src/
│   │   ├── api/                   # Axios client, auth/jobs/billing modules
│   │   ├── components/
│   │   │   ├── ui/                # Button, Input, Badge, Modal, Tooltip, etc.
│   │   │   ├── layout/            # Sidebar, TopBar, DashboardLayout
│   │   │   ├── upload/            # DropZone, ImagePreview, SettingsPanel
│   │   │   ├── jobs/              # JobCard, ThreadSwatch
│   │   │   └── billing/           # PlanCard, QuotaMeter
│   │   ├── pages/                 # Landing, Login, Register, Digitize, Jobs, Settings, Billing
│   │   ├── hooks/                 # useAuth, useSSE, useInfiniteJobs
│   │   ├── store/                 # Zustand (auth state, app state)
│   │   ├── utils/                 # Formatters
│   │   └── App.tsx                # React Router setup + auth guard
│   ├── nginx.conf                 # Nginx with SPA fallback + API proxy
│   ├── Dockerfile                 # Multi-stage: build → nginx
│   └── package.json
│
├── docker-compose.yml             # Production orchestration (7 services)
├── docker-compose.dev.yml         # Dev overrides (hot reload, volume mounts)
├── .env.example                   # All environment variables
├── Makefile                       # Common commands
└── README.md
```

## Architecture Decisions

### Why a Python Microservice instead of a Python library in Node?

PyTorch, SAM, OpenCV, scikit-learn, and scipy have heavy native dependencies. Isolating the ML pipeline in a separate Python container via FastAPI over HTTP keeps Node.js dependency-free and allows independent scaling. The Node.js worker orchestrates: download from MinIO → HTTP call to Python → upload results → update DB.

### Why raw SQL instead of an ORM?

Raw SQL with typed `query<T>()` helpers gives full control over query performance (critical for cursor pagination, JSONB operations, and complex joins). TypeScript generics provide type safety without ORM overhead. All queries use parameterized `$1, $2,...` — no SQL injection risk.

### Why no SSR / Next.js?

The app is a single-page application behind authentication. Server-side rendering provides no benefit for a dashboard-heavy tool. Vite + React provides faster builds, simpler deployment (static files on Nginx), and clear separation of concerns.

### Why httpOnly cookies for auth?

JWT tokens stored in httpOnly cookies are inaccessible to JavaScript, eliminating XSS token theft. The `SameSite=Strict` flag prevents CSRF. The refresh token flow handles transparent token renewal without user interruption.

## Stitch Pipeline

The digitization pipeline converts images to embroidery in 7 stages:

1. **Preprocessing** — Denoise, remove background, quantize colors (K-means)
2. **Segmentation** — SAM or OpenCV divides image into regions
3. **Classification** — Each region gets a stitch type: run, satin, or fill (tatami)
4. **Stitch Generation** — Generates stitch points for each region at specified density
5. **Path Optimization** — Orders colors (largest first), nearest-neighbor within colors
6. **DST Writing** — Encodes stitches into Tajima DST binary format (3 bytes/stitch)
7. **Preview Generation** — Replays stitch list as a PNG visualization

## Contributing

1. Fork the repository
2. Create a feature branch
3. Run tests: `make test-api && make test-digitizer`
4. Ensure type checking passes: `make type-check`
5. Submit a pull request

## License

MIT
