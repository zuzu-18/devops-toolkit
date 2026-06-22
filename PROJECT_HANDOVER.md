# DevOps Companion App — Project Handover Document

**Document version:** 1.0  
**Audit date:** June 22, 2026  
**Repository path:** `/home/pradeep/devops-toolkit`  
**Active git branch:** `aws-v1` (also: `main`, `pwa`; remotes: `origin/aws-v1`, `origin/pwa`)  
**Last verified commit:** `5b9ca39` — Fix command output display using TextInput

This document was produced by auditing the full codebase, configuration files, Docker/Kubernetes manifests, and runtime dependencies. Items marked **unverified** could not be confirmed from code alone.

---

# Project Overview

## What the project is

**DevOps Companion App** is a multi-platform internal DevOps management tool for operating:

1. **AWS Lightsail** — list instances, reboot, view SSH info, run remote system commands over SSH
2. **Google Kubernetes Engine (GKE)** — hierarchical cluster management (clusters → namespaces → pods → advanced K8s resources)

It ships as three clients against one shared **FastAPI** backend:

| Client | Location | Technology |
|--------|----------|------------|
| Progressive Web App (PWA) | `web-app/` | Vanilla HTML/CSS/JS, service worker, nginx |
| Mobile app | `DevOpsCompanionMobile/` | React Native 0.81 + Expo SDK 54 + TypeScript |
| API only | `backend/` | Python FastAPI |

## Business purpose

Provide a single mobile-first interface for DevOps engineers to monitor and operate cloud infrastructure (Lightsail VMs and GKE workloads) without using separate AWS Console, `kubectl`, and SSH sessions for routine tasks.

## Main features

### AWS Lightsail
- Multi-region instance discovery with CloudWatch CPU metrics
- Instance reboot with confirmation
- SSH connection details (IP, username, key name, suggested SSH command)
- Remote system commands via backend SSH (`free -h`, `df -h`, `systemctl`, cache clear, etc.)

### GKE / Kubernetes
- Cluster, namespace, and pod listing
- Pod restart, delete, logs, describe
- Deployment scaling and rollout restart
- Node listing and `kubectl top` style usage
- Advanced resources: Deployments, Services, Ingresses, Secrets, ServiceAccounts (list + YAML view/edit/download)

### Cross-cutting
- JWT authentication (`admin` / `supersecret` hardcoded in backend)
- Biometric gate for critical mobile actions
- Instance/resource caching on mobile
- Dark/light theme on mobile
- PWA offline shell via service worker

---

# Current Status

## Completed features

### Backend (`backend/`)
- FastAPI app with JWT auth (`POST /token`)
- AWS Lightsail: instances, reboot, SSH info, system-command (subprocess SSH)
- GCP/GKE: full route surface in `main.py` delegating to `GCPService`
- Health check endpoint
- Mangum Lambda handler exported (`handler = Mangum(app)`)
- Pytest test suite (`tests/test_main.py`, `tests/test_gcp_service.py`)
- Production Dockerfile (non-root `appuser`, openssh-client, 4 uvicorn workers)

### Web PWA (`web-app/`)
- Single-page app (`index.html`, ~2,900 lines) with AWS + GKE UIs
- JWT login, session storage
- Hierarchical GKE navigation matching mobile feature set
- YAML editor and download for K8s resources
- Service worker (`sw.js`) and web manifest (`manifest.json`)

### Mobile (`DevOpsCompanionMobile/`)
- Expo/React Native app with bottom-tab navigation (Dashboard, AWS, GKE, Settings)
- JWT auth with `expo-secure-store` (native) / `localStorage` (web)
- Biometric authentication (`BiometricService`)
- Full GKE drill-down via in-screen state (not separate navigators)
- AWS instance management with multi-region cache
- System command execution UI (recent commits focused on terminal output formatting)
- YAML editing via `CodeEditor` (WebView-based)
- Theme context (dark/light)

### Infrastructure
- Docker Compose: production (`docker-compose.yml`), dev overrides (`docker-compose.dev.yml`), mobile dev (`docker-compose.mobile.yml`)
- Kubernetes sample manifest (`k8s/deployment.yaml`)
- Setup scripts: `setup-containers.sh`, `setup-mobile.sh`
- Nginx configs for frontend serving and API proxy patterns

## In-progress / partially completed

| Area | Status | Evidence |
|------|--------|----------|
| Mobile system command output formatting | Partially fixed, user feedback indicates still unsatisfactory | Recent commits `6154cce`–`5b9ca39`; `AWSInstancesScreen.tsx` uses monospace `Text`/`TextInput` |
| PWA icons & screenshots | Manifest references files; directories empty | `web-app/icons/`, `web-app/screenshots/` empty; `generate-icons.py` exists |
| Push notifications | Dependency installed, not implemented in app code | `expo-notifications` in `package.json` + `app.json` plugins; no usage in `src/` |
| Pod metrics | Endpoint exists; returns mock data | `gcp_service.py` line ~482: `# Mock metrics data` |
| Redis / Postgres | Docker services defined; **not used in application code** | `docker-compose.yml`, `docker-compose.dev.yml`; no DB/Redis imports in `main.py` |
| Role-based access | Documented in README; **not implemented** | Only hardcoded `admin` user |
| CI/CD | **Not present** | No `.github/workflows/`, Jenkinsfile, etc. |
| LICENSE file | README claims MIT; **no LICENSE file in repo** | Verified by file search |

## Pending / not implemented

- Multi-account AWS/GCP support
- Real Google Cloud Monitoring integration for pod metrics
- Database-backed user management
- API rate limiting (env template mentions `RATE_LIMIT_PER_MINUTE`; not enforced in code)
- Team collaboration / audit logging
- Offline sync for mobile (basic cache only)
- `database/init.sql` referenced by `docker-compose.dev.yml` — **file does not exist**
- `backend/env.example` referenced in README — **does not exist** (use root `env.example` or `env.production`)

---

# Architecture Overview

## High-level architecture

```mermaid
flowchart TB
    subgraph Clients
        PWA["Web PWA<br/>web-app/"]
        Mobile["Mobile App<br/>DevOpsCompanionMobile/"]
    end

    subgraph Backend
        API["FastAPI<br/>backend/main.py"]
        GCP["GCPService<br/>backend/services/gcp_service.py"]
    end

    subgraph External
        AWS["AWS Lightsail<br/>+ CloudWatch"]
        GKE["GKE Clusters<br/>via gcloud + kubectl"]
        SSH["Lightsail VMs<br/>via SSH"]
    end

    PWA -->|HTTPS JSON + JWT| API
    Mobile -->|HTTPS JSON + JWT| API
    API -->|boto3| AWS
    API -->|subprocess ssh| SSH
    API --> GCP
    GCP -->|gcloud get-credentials<br/>kubectl subprocess| GKE
    GCP -->|google-cloud-container<br/>google-cloud-monitoring| GKE
```

## ASCII request flow

```
User → Client (PWA or Mobile)
         │
         ├─ POST /token (username, password) → JWT
         │
         └─ API calls with Authorization: Bearer <token>
                │
                ├─ AWS routes → boto3 (Lightsail, CloudWatch)
                │              → subprocess ssh (system-command)
                │
                └─ GCP routes → GCPService
                                 → gcloud container clusters get-credentials
                                 → kubectl subprocess (pods, logs, yaml, etc.)
```

## Technology stack

| Layer | Technology | Version (pinned) |
|-------|------------|----------------|
| Backend runtime | Python | 3.11 (Dockerfile); local venv may be 3.13 |
| API framework | FastAPI | 0.104.1 |
| ASGI server | Uvicorn | 0.24.0 |
| AWS SDK | boto3 | 1.34.0 |
| GCP SDK | google-cloud-container, google-cloud-monitoring, google-auth | 2.32.0, 2.16.0, 2.23.4 |
| Auth | python-jose, passlib | JWT HS256 |
| Serverless adapter | Mangum | 0.17.0 |
| Web frontend | HTML5, CSS3, ES6+ JavaScript | No bundler |
| Web server | nginx:alpine (Docker) or `python -m http.server` (dev) |
| Mobile | React Native + Expo | 0.81.4 / SDK 54 |
| Mobile navigation | React Navigation 7 | Stack + bottom tabs |
| Mobile storage | expo-secure-store, AsyncStorage patterns | — |
| Cache (Docker) | Redis 7 | Not wired to app |
| Orchestration | Docker Compose, sample K8s YAML | — |

---

# Folder Structure Explanation

```
devops-toolkit/
├── backend/                    # FastAPI API server
│   ├── main.py                 # All routes, AWS logic inline, auth, Lambda handler
│   ├── models/gcp_models.py    # Pydantic models for GKE resources
│   ├── services/gcp_service.py # All GCP/kubectl operations (~1,350 lines)
│   ├── tests/                  # pytest unit tests
│   ├── requirements.txt
│   ├── Dockerfile              # Production image
│   └── venv/                   # Local virtualenv (gitignored, ~147 MB)
│
├── web-app/                    # PWA single-page application
│   ├── index.html              # Main UI (~2,900 lines)
│   ├── sw.js                   # Service worker
│   ├── manifest.json           # PWA manifest
│   ├── icons/                  # EMPTY — icons referenced but missing
│   ├── screenshots/            # EMPTY
│   └── generate-icons.py       # Utility to generate PWA icons
│
├── DevOpsCompanionMobile/      # Production mobile app
│   ├── App.tsx                 # Root navigation + auth gate
│   ├── src/
│   │   ├── screens/            # Login, Dashboard, AWS, GKE*, Settings
│   │   ├── components/         # Modals, loaders, CodeEditor, etc.
│   │   ├── services/           # Auth, AWS, GKE, Biometric, ErrorHandler, Cache
│   │   ├── contexts/           # ThemeContext
│   │   ├── navigation/         # EMPTY directory
│   │   ├── types/              # EMPTY after cleanup (was unused navigation types)
│   │   └── utils/              # EMPTY directory
│   └── assets/                 # App icons for Expo
│
├── k8s/                        # Sample Kubernetes deployment manifest
├── ssh-keys/                   # Mount point for Lightsail PEM keys (often empty locally)
├── logs/                       # Backend log mount (gitignored contents)
├── gcp-credentials.json/       # Directory used as Docker volume mount target (may be empty)
│
├── docker-compose.yml          # backend + nginx frontend + redis
├── docker-compose.dev.yml      # Dev hot-reload, postgres-dev, dev-tools
├── docker-compose.mobile.yml   # backend + expo tunnel + redis
├── nginx.conf / nginx.dev.conf
├── setup-containers.sh         # Docker environment bootstrap
├── setup-mobile.sh             # Mobile dev bootstrap
├── env.example                 # Root env template (naming inconsistent with code)
├── env.production              # Production env template (matches code naming)
│
├── README.md                   # Primary project documentation
├── CONTAINERIZATION_GUIDE.md
├── GCP_INTEGRATION_GUIDE.md
├── TDD_DevOps_Companion_App_v2.md  # Original technical design doc
├── backend_fix_prompt.md       # Dev notes for backend testing fixes
└── PROJECT_HANDOVER.md         # This document
```

---

# Database Structure

## Databases used

**None.** The application is stateless. No ORM, no migrations, no SQLite file created despite `DATABASE_URL` appearing in `env.example`.

## Data models (Pydantic only)

### `backend/models/gcp_models.py`
| Model | Purpose |
|-------|---------|
| `Pod`, `PodContainer`, `PodStatus`, `PodResource` | GKE pod representation |
| `Cluster` | GKE cluster summary |
| `Namespace` | K8s namespace |
| `PodActionRequest`, `PodActionResponse` | Pod action API contracts |

### `backend/main.py` (inline)
| Model | Purpose |
|-------|---------|
| `Instance` | AWS Lightsail instance (`name`, `state`, `region`, `cpu_utilization`) |

### Docker-only (unused by app)
- `postgres-dev` in `docker-compose.dev.yml` — would use DB `devops_companion_dev` if started, but backend never connects
- `redis` in `docker-compose.yml` — running container, no client code

---

# Backend Documentation

## Services

### `main.py` — monolithic application module
- JWT creation/validation
- Hardcoded user authentication (`admin` / `supersecret`)
- AWS Lightsail operations (inline boto3 + CloudWatch)
- SSH system commands via `subprocess.run` with `openssh-client`
- GCP route handlers (thin wrappers around `GCPService`)
- CORS middleware (origins: `localhost:3000`, `127.0.0.1:3000` only)
- **Duplicate `/health` handlers** at lines 59 and 157 — FastAPI uses the second (`{"status": "ok"}`)

### `services/gcp_service.py` — `GCPService` class
- Initializes `container_v1.ClusterManagerClient` and `monitoring_v3.MetricServiceClient`
- Uses Application Default Credentials (`google.auth.default()`)
- Cluster listing via GCP API
- All K8s operations via `gcloud container clusters get-credentials` + `kubectl` subprocess
- Methods include: namespaces, pods, restart/delete pod, logs, describe, scale deployment, nodes, deployments/services/ingresses/secrets/serviceaccounts YAML CRUD

## APIs

### Public (no JWT)

| Method | Path | Response |
|--------|------|----------|
| GET | `/` | `{"message": "DevOps Companion API"}` |
| GET | `/health` | `{"status": "ok"}` |
| POST | `/token` | OAuth2 form → `access_token`, `token_type` |

### AWS Lightsail (JWT required)

| Method | Path | Query params |
|--------|------|--------------|
| GET | `/api/instances` | `region` (default `us-east-1`) |
| POST | `/api/instances/{instance_name}/reboot` | `region` |
| GET | `/api/instances/{instance_name}/ssh-info` | `region` |
| POST | `/api/instances/{instance_name}/system-command` | `command`, `region` |

### GCP — authenticated (JWT required)

| Method | Path |
|--------|------|
| GET | `/api/gcp/clusters` |
| GET | `/api/gcp/clusters/{cluster_name}/namespaces` |
| GET | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/pods` |
| POST | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/pods/{pod_name}/restart` |
| DELETE | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/pods/{pod_name}` |
| GET | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/pods/{pod_name}/metrics` |
| GET | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/pods/{pod_name}/logs` |
| GET | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/pods/{pod_name}/describe` |
| POST | `/api/gcp/clusters/{cluster_name}/namespaces/{namespace}/deployments/{deployment_name}/scale` |
| GET | `/api/gcp/clusters/{cluster_name}/pods/all` |
| GET | `/api/gcp/clusters/{cluster_name}/nodes` |
| GET | `/api/gcp/clusters/{cluster_name}/nodes/top` |

Common query param: `cluster_location` (default `us-central1`), `lines` for logs.

### GCP — advanced resources (**NO JWT in code — security gap**)

| Method | Path |
|--------|------|
| GET | `/api/gcp/clusters/{cluster_name}/deployments` |
| GET/POST/PUT | `/api/gcp/clusters/{cluster_name}/deployments/{deployment_name}/yaml|rollout|edit` |
| GET | `/api/gcp/clusters/{cluster_name}/services[/{service_name}/yaml]` |
| GET | `/api/gcp/clusters/{cluster_name}/ingresses[/{ingress_name}/yaml]` |
| GET | `/api/gcp/clusters/{cluster_name}/secrets[/{secret_name}/yaml]` |
| GET | `/api/gcp/clusters/{cluster_name}/serviceaccounts[/{sa_name}/yaml]` |

### OpenAPI
- Swagger UI: `http://<host>:8000/docs`
- ReDoc: `http://<host>:8000/redoc`

## Configurations

| File | Purpose |
|------|---------|
| `backend/Dockerfile` | Production image, user `appuser`, port 8000 |
| `backend/requirements.txt` | Python dependencies |
| Root `Dockerfile` | Alternate build from `backend/` context |
| `k8s/deployment.yaml` | K8s Deployment + Service + Secret templates |

### SSH key mapping (system-command)
Backend maps Lightsail key names to local filenames:
- `LightsailDefaultKeyPair` → `lightsail-default-ohio`
- Keys expected at `~/.ssh/{name}.pem` (or `/home/appuser/.ssh/` in Docker)

---

# Frontend Documentation

## Pages

Single page: `web-app/index.html` — all UI is client-side with tab-based AWS/GKE switching.

## Components (logical sections in `index.html`)

- Login modal / JWT session
- AWS instance table with region selector, reboot, SSH modal, system command modal
- GKE hierarchical panels: clusters → namespaces → pods → advanced operations
- YAML viewer/editor modal with download
- Loading overlays and error toasts

## State management

- No framework — vanilla JS
- `sessionStorage` for JWT token
- In-memory variables for selected cluster, namespace, pod, etc.

## API integration

- Base URL hardcoded: `http://127.0.0.1:8000`
- `fetch()` with `Authorization: Bearer` header
- Form-encoded login to `POST /token`

## PWA

| File | Role |
|------|------|
| `manifest.json` | Install metadata, shortcuts for AWS/GKE tabs |
| `sw.js` | Cache-first / offline fallback |
| `test-pwa.html` | Manual PWA testing page |

**Known gap:** `web-app/icons/` and `web-app/screenshots/` are empty; PWA install experience will lack proper icons until `generate-icons.py` is run.

---

# Mobile App Documentation

## Entry point

`DevOpsCompanionMobile/index.ts` → `App.tsx`

## Navigation structure

```
LoginScreen (unauthenticated)
  └── MainTabs (authenticated)
        ├── DashboardScreen
        ├── AWSInstancesScreen
        ├── GKEClustersScreen
        │     ├── GKENamespacesScreen (state-based, not React Navigation stack)
        │     ├── GKEPodsScreen
        │     └── GKEAdvancedOperationsScreen
        └── SettingsScreen
```

GKE uses **in-screen state navigation** inside `GKEClustersScreen`, not separate stack routes.

## Screens

| Screen | File | Purpose |
|--------|------|---------|
| Login | `LoginScreen.tsx` | Username/password → JWT |
| Dashboard | `DashboardScreen.tsx` | Summary / quick links |
| AWS | `AWSInstancesScreen.tsx` | Instance list, actions, system commands |
| GKE Clusters | `GKEClustersScreen.tsx` | Cluster list, drill-down orchestration |
| GKE Namespaces | `GKENamespacesScreen.tsx` | Namespace list |
| GKE Pods | `GKEPodsScreen.tsx` | Pod operations |
| GKE Advanced | `GKEAdvancedOperationsScreen.tsx` | Deployments, services, ingresses, secrets, SAs |
| Settings | `SettingsScreen.tsx` | Theme, logout, app info |

## Components

| Component | Purpose |
|-----------|---------|
| `ActionModal.tsx` | Confirmation dialogs for destructive actions |
| `CodeEditor.tsx` | WebView-based YAML editor |
| `EmptyState.tsx` | Empty list placeholder |
| `LoadingIndicator.tsx` | Spinner |
| `LocationPicker.tsx` | iOS-style region/zone picker with haptics |
| `ShimmerLoader.tsx` / `ShimmerText.tsx` | Skeleton loading |
| `StatusBadge.tsx` | Instance/pod status chips |

## Services

| Service | File | Purpose |
|---------|------|---------|
| `AuthService` | `AuthService.ts` | Login, token storage, `authenticatedRequest()` |
| `AWSService` | `AWSService.ts` | AWS API client + multi-region fetch |
| `GKEService` | `GKEService.ts` | Full GKE API client |
| `BiometricService` | `BiometricService.ts` | Face ID / Touch ID for sensitive ops |
| `ErrorHandler` | `ErrorHandler.ts` | Global 401 handling → auto logout |
| `InstanceCache` | `InstanceCache.ts` | TTL cache for AWS instances |

## API base URL (`AuthService.ts`)

```typescript
const API_BASE_URL = Platform.OS === 'web'
  ? 'http://127.0.0.1:8000'
  : 'http://100.72.113.113:8000';  // Hardcoded Tailscale IP
```

**Important:** Native mobile will not work until this IP is updated to your backend host. Backend must bind `0.0.0.0:8000` (not `127.0.0.1`) for LAN/Tailscale access.

## State management

- React hooks (`useState`, `useEffect`) — no Redux/Zustand
- `ThemeContext` for dark/light mode
- `expo-secure-store` for JWT on iOS/Android

## Running mobile

```bash
cd DevOpsCompanionMobile
npm install --legacy-peer-deps
npx expo start --tunnel   # for physical device via Expo Go
```

Or via Docker: `docker compose -f docker-compose.mobile.yml up --build`

---

# Deployment Documentation

## Development setup

### Prerequisites
- Python 3.9+ (3.11 recommended to match Docker)
- Node.js 18+
- npm, Expo CLI (`npx expo`)
- AWS credentials (env or `~/.aws/credentials`)
- Google Cloud SDK (`gcloud`) with ADC for GKE features
- `kubectl` installed on backend host (used by `GCPService`)
- OpenSSH client + Lightsail PEM keys in `~/.ssh/` or `ssh-keys/`

### Backend (local)

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Create backend/.env (see Environment Variables section)
# SECRET_KEY is REQUIRED — app will fail JWT operations if unset

uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### Web PWA (local)

```bash
cd web-app
python -m http.server 3000 --bind 127.0.0.1
# Open http://127.0.0.1:3000
```

### Mobile (local)

```bash
cd DevOpsCompanionMobile
npm install --legacy-peer-deps
# Edit src/services/AuthService.ts API_BASE_URL for your network
npx expo start --tunnel
```

### Docker (full stack)

```bash
cp env.production .env   # Edit with real values
./setup-containers.sh
docker compose up --build -d
# Frontend: http://localhost:3000
# Backend:  http://localhost:8000
```

### Docker (dev with hot reload)

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

## Staging setup

**Not defined in codebase.** No staging-specific config files or branches. You would typically:
- Deploy `docker-compose.yml` to a staging VM
- Use separate AWS/GCP credentials via `.env`
- Point mobile `AuthService.ts` to staging backend URL

## Production setup

### Option A: Docker Compose on VM

1. Copy `env.production` → `.env`, set strong `SECRET_KEY`, AWS/GCP creds
2. Place SSH keys in `ssh-keys/` with correct permissions (`chmod 600`)
3. Mount GCP service account JSON or use VM service account
4. `docker compose up -d`
5. Put reverse proxy (nginx/Traefik) in front with TLS

### Option B: Kubernetes

1. Build and push image from `backend/Dockerfile` as `devops-companion:latest`
2. Create secrets: `aws-credentials`, `gcp-credentials`, `ssh-keys` (see `k8s/deployment.yaml`)
3. `kubectl apply -f k8s/deployment.yaml`
4. Service type `LoadBalancer` exposes port 80 → 8000

### Option C: AWS Lambda

- `handler = Mangum(app)` at bottom of `main.py`
- **Unverified:** No SAM/Serverless template in repo; Lambda deployment steps are not documented in code

### Production configuration checklist

- [ ] Change `SECRET_KEY` (min 32 chars)
- [ ] Replace hardcoded `admin`/`supersecret` with real user store
- [ ] Add JWT auth to GCP advanced resource endpoints
- [ ] Restrict CORS origins
- [ ] Bind backend behind HTTPS reverse proxy
- [ ] Rotate any credentials that were in local `.env` files
- [ ] Update mobile hardcoded API URL
- [ ] Ensure `gcloud` and `kubectl` available in backend runtime for GKE

---

# Environment Variables

## Variables read by application code

| Variable | Used in | Required | Default | Purpose |
|----------|---------|----------|---------|---------|
| `SECRET_KEY` | `main.py` | **Yes** | none | JWT signing key |
| `ALGORITHM` | `main.py` | No | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `main.py` | No | `30` | Token TTL |
| `AWS_ACCESS_KEY_ID` | boto3 chain | For AWS | — | AWS API auth |
| `AWS_SECRET_ACCESS_KEY` | boto3 chain | For AWS | — | AWS API auth |
| `AWS_DEFAULT_REGION` | boto3 chain | No | `us-east-1` | Default AWS region |
| `GOOGLE_APPLICATION_CREDENTIALS` | GCP SDK | For GCP | — | Path to service account JSON |
| GCP project | via `google.auth.default()` | For GCP | — | Inferred from ADC |

## Variables in templates but NOT read by code

| Variable | File | Notes |
|----------|------|-------|
| `JWT_SECRET_KEY` | `env.example` | **Wrong name** — code uses `SECRET_KEY` |
| `JWT_ALGORITHM` | `env.example` | **Wrong name** — code uses `ALGORITHM` |
| `DATABASE_URL` | `env.example` | Not implemented |
| `REDIS_URL` / `REDIS_HOST` | `env.example`, `env.production` | Redis runs in Docker but app ignores it |
| `DEBUG`, `LOG_LEVEL` | Docker Compose | Passed to container; not read in `main.py` |
| `CORS_ORIGINS` | `env.production` | CORS hardcoded in `main.py`, not from env |
| `RATE_LIMIT_PER_MINUTE` | `env.production` | Not implemented |
| `POSTGRES_*` | `env.production`, compose | Not connected to backend |

## Local env files (gitignored)

- `/home/pradeep/devops-toolkit/.env` — may exist locally
- `/home/pradeep/devops-toolkit/backend/.env` — may exist locally with real credentials

**Security:** Rotate AWS keys if `backend/.env` was shared or committed accidentally (it is gitignored but may exist on disk).

---

# CI/CD Workflow

**Not implemented.** No GitHub Actions, GitLab CI, Jenkins, or similar configuration exists in the repository.

Recommended minimum pipeline (not present):
1. `pytest` in `backend/tests/`
2. ESLint/TypeScript check for mobile (no config present)
3. Docker image build on tag
4. Secret scanning

---

# Data Flow

## Authentication flow

```
1. User enters admin / supersecret in client
2. POST /token (application/x-www-form-urlencoded)
3. Backend authenticate_user() checks hardcoded credentials
4. Returns JWT (HS256, sub=username, exp=now+30min)
5. Client stores token (sessionStorage / SecureStore)
6. Subsequent requests: Authorization: Bearer <token>
7. get_current_user() decodes JWT on protected routes
8. 401 → mobile ErrorHandler triggers logout
```

## AWS instance list flow

```
Client GET /api/instances?region=us-east-2
  → JWT validation
  → boto3 lightsail.get_instances()
  → per instance: cloudwatch.get_metric_data(CPUUtilization)
  → return List[Instance]
```

Mobile additionally calls multiple regions in parallel and caches via `InstanceCache`.

## System command flow

```
Client POST /api/instances/{name}/system-command?command=free%20-h&region=...
  → get_instance_ssh_info() via Lightsail API
  → subprocess: ssh -i ~/.ssh/{key}.pem user@ip command
  → return {stdout, stderr, return_code, status, command, message}
```

SSH host key checking is disabled (`StrictHostKeyChecking=no`).

## GKE pod list flow

```
Client GET /api/gcp/clusters/{cluster}/namespaces/{ns}/pods?cluster_location=...
  → GCPService.get_pods()
  → gcloud container clusters get-credentials
  → kubectl get pods -n {ns} -o json
  → parse → List[Pod]
```

---

# User Flow

## Web PWA

1. Open `http://host:3000`
2. Login with credentials
3. Choose AWS or GKE tab
4. **AWS:** browse instances → reboot / SSH info / run command
5. **GKE:** select cluster → namespace → pod → actions (logs, restart, scale) or advanced resources

## Mobile

1. Open Expo Go / installed app
2. Login (optional biometric for subsequent sensitive actions)
3. Bottom tabs: Dashboard, AWS, GKE, Settings
4. **AWS:** pull-to-refresh instances → tap instance → action sheet
5. **GKE:** tap cluster → namespaces → pods → advanced ops → YAML edit/download

---

# Third-Party Integrations

| Service | Integration method | Used for |
|---------|-------------------|----------|
| AWS Lightsail | boto3 | Instance CRUD, reboot, SSH metadata |
| AWS CloudWatch | boto3 | CPU utilization metrics |
| AWS Lightsail VMs | OpenSSH subprocess | Remote system commands |
| Google Container API | google-cloud-container | List GKE clusters |
| Google Cloud Monitoring | google-cloud-monitoring | Client initialized; pod metrics mocked |
| gcloud CLI | subprocess | Cluster credential setup |
| kubectl | subprocess | All K8s resource operations |
| Expo / React Native | Mobile runtime | iOS/Android app |
| Tailscale | Network (hardcoded IP) | Mobile-to-backend connectivity |
| Redis | Docker only | Not integrated |
| nginx | Docker | Static PWA serving |

---

# Known Issues

| Issue | Severity | Details |
|-------|----------|---------|
| Hardcoded credentials | Critical | `admin`/`supersecret` in `main.py` |
| GCP advanced routes unauthenticated | Critical | Deployments, secrets YAML endpoints lack `Depends(get_current_user)` |
| `SECRET_KEY` can be None | High | `os.getenv("SECRET_KEY")` with no validation |
| Mobile API URL hardcoded | High | Tailscale IP `100.72.113.113` in `AuthService.ts` |
| CORS limited / not env-driven | Medium | Only localhost:3000; mobile/native not in CORS list (may work without browser CORS) |
| Duplicate `/health` endpoint | Low | Two handlers; second wins |
| Pod metrics are mock data | Medium | `get_pod_metrics()` returns static values |
| PWA icons missing | Medium | Empty `web-app/icons/` |
| `env.example` naming mismatch | Low | `JWT_SECRET_KEY` vs `SECRET_KEY` |
| README references missing `backend/env.example` | Low | Misleading setup docs |
| `database/init.sql` missing | Low | Breaks postgres-dev first boot if used |
| Mobile system command formatting | Medium | Ongoing UX issue per recent commits |
| `gcp-credentials.json` is a directory | Low | Unusual mount point; may confuse setup |
| No CI/CD | Medium | No automated tests on push |
| `expo-notifications` unused | Low | Dead dependency until push feature built |
| K8s manifest mounts SSH to `/root/.ssh` | Medium | Backend Docker uses `/home/appuser/.ssh` — inconsistency |

---

# Technical Debt

1. **Monolithic `main.py`** (~990 lines) — AWS logic should move to `services/aws_service.py`
2. **No user database** — authentication is a single hardcoded user
3. **kubectl via subprocess** — fragile; consider official K8s Python client or dedicated agent
4. **No structured logging** — print/uvicorn only
5. **No request rate limiting** despite env template
6. **Redis provisioned but unused** — remove or implement session/cache
7. **Dead code removed in audit** — see Cleanup Summary
8. **Empty mobile directories** — `navigation/`, `utils/` should be populated or removed
9. **README contains stale dev notes** at bottom (informal command snippets)
10. **Test coverage** — tests exist but coverage of GCP subprocess paths is limited

---

# Pending Tasks

### Security (priority)
- [ ] Replace hardcoded credentials with env-based or DB users
- [ ] Add JWT auth to all GCP advanced endpoints
- [ ] Load CORS origins from environment
- [ ] Validate `SECRET_KEY` at startup
- [ ] Enable SSH host key verification or known_hosts management

### Features
- [ ] Implement real pod metrics via Cloud Monitoring API
- [ ] Push notifications (`expo-notifications` already a dependency)
- [ ] Generate and commit PWA icons
- [ ] Configurable API base URL in mobile (env / expo-constants)
- [ ] Multi-region GCP location picker parity with web

### Infrastructure
- [ ] Add CI/CD (pytest + docker build)
- [ ] Create `database/init.sql` or remove postgres-dev service
- [ ] Align `env.example` with `env.production` naming
- [ ] Add `backend/env.example` or fix README
- [ ] Add LICENSE file (README claims MIT)

### Mobile UX
- [ ] Fix system command terminal output formatting (consider `react-native-terminal` or WebView terminal)
- [ ] Remove unused dependencies (`expo-notifications` if not planned soon)

---

# Recommendations

1. **Immediate security hardening** before any external exposure: change secrets, auth-guard all routes, HTTPS only.
2. **Extract `AWSService` Python module** mirroring the mobile service layer pattern.
3. **Centralize config** in a `backend/config.py` reading env with validation (pydantic-settings).
4. **Mobile config via `expo-constants` + `.env`** instead of hardcoded Tailscale IP.
5. **Run icon generation** (`web-app/generate-icons.py`) and commit assets.
6. **Add GitHub Actions** with `pytest` and dependabot.
7. **Document or remove** unused Docker services (Redis, postgres-dev).
8. **For GKE at scale**, consider running a dedicated kubectl proxy sidecar rather than shelling out from the API process.

---

# Cleanup Summary

The following items were removed during the June 2026 audit because they were verified as unused, empty, or abandoned.

| Removed | Type | Reason |
|---------|------|--------|
| `DevOpsCompanionMobile/4` | Empty 0-byte file | Accidental/ stray tracked file with no purpose |
| `DevOpsCompanionMobile-Fixed/` | Entire directory | Abandoned default Expo scaffold; not referenced anywhere; production app is `DevOpsCompanionMobile/` |
| `DevOpsCompanionMobile/src/screens/PodManagementScreen.tsx` | Dead screen | Never imported; GKE flow uses `GKEPodsScreen` instead |
| `DevOpsCompanionMobile/src/screens/DeploymentManagementScreen.tsx` | Dead screen | Never imported; functionality in `GKEAdvancedOperationsScreen` |
| `DevOpsCompanionMobile/src/components/ShimmerOverlay.tsx` | Dead component | 0-byte file, zero imports in codebase |
| `DevOpsCompanionMobile/src/types/navigation.ts` | Dead types | Never imported; `App.tsx` defines navigation types inline |
| `devops-mastery-path/` | Empty placeholder | Empty `project-1-terraform-static-site/` subfolder; unrelated to app |

### Intentionally NOT removed

| Item | Reason |
|------|--------|
| `backend/venv/`, `node_modules/`, `__pycache__/` | Gitignored build/cache artifacts; local dev environments |
| `ssh-keys/`, `logs/` | Required Docker volume mount points |
| `web-app/icons/`, `screenshots/` | Referenced by manifest; need content, not deletion |
| `backend_fix_prompt.md` | Useful dev context for backend test fixes |
| `TDD_DevOps_Companion_App_v2.md`, guides | Historical design documentation |
| Redis/Postgres in Docker Compose | Infrastructure scaffolding; removing would break compose files |

---

# Quick Start Guide

## Fastest path — local development

```bash
# 1. Clone
git clone <repository-url>
cd devops-toolkit
git checkout aws-v1

# 2. Backend env
cat > backend/.env << 'EOF'
SECRET_KEY=change-me-to-a-long-random-string-min-32-chars
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
EOF

# 3. GCP (for GKE features)
gcloud auth application-default login
gcloud config set project YOUR_PROJECT_ID

# 4. SSH keys for system commands
mkdir -p ssh-keys
cp ~/.ssh/lightsail-default-ohio.pem ssh-keys/  # adjust name/region
chmod 600 ssh-keys/*.pem

# 5. Start backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# 6. Start web (new terminal)
cd web-app
python -m http.server 3000 --bind 127.0.0.1

# 7. Login at http://127.0.0.1:3000
#    Username: admin  Password: supersecret

# 8. Mobile (optional, new terminal)
cd DevOpsCompanionMobile
npm install --legacy-peer-deps
# Edit src/services/AuthService.ts → set API_BASE_URL to your machine IP
npx expo start --tunnel
```

## Docker quick start

```bash
cp env.production .env   # edit values
./setup-containers.sh
docker compose up --build -d
curl http://localhost:8000/health
```

## Run tests

```bash
cd backend
source venv/bin/activate
python -m pytest tests/ -v
```

---

# Future Development Guide

## For a new developer

### 1. Orient yourself
- Read this document and `README.md`
- Skim `TDD_DevOps_Companion_App_v2.md` for original design intent
- Open `http://localhost:8000/docs` with backend running for live API schema

### 2. Pick a workstream

| Goal | Start here |
|------|------------|
| AWS features | `backend/main.py` (AWS section), `AWSService.ts`, `AWSInstancesScreen.tsx` |
| GKE features | `backend/services/gcp_service.py`, `GKEService.ts`, `GKE*Screen.tsx` |
| Mobile UX | `DevOpsCompanionMobile/src/screens/`, `ThemeContext.tsx` |
| Web UX | `web-app/index.html` (large file — search by function name) |
| Auth/security | `main.py` auth functions, `AuthService.ts` |
| Deployment | `docker-compose*.yml`, `backend/Dockerfile`, `k8s/deployment.yaml` |

### 3. Development conventions observed in codebase
- **Backend:** FastAPI route per feature; thin handlers; GCP logic in service class
- **Mobile:** Static service classes (`AuthService`, `AWSService`); screens call services directly
- **No shared types** between frontend and backend (duplicate interfaces in TS and Pydantic)
- **Commits:** Short imperative messages (e.g., "Fix mobile app system command error handling")

### 4. Testing changes
- Backend: `pytest tests/`
- API manual: Swagger UI at `/docs`
- Mobile: Expo Go with `--tunnel` for physical devices
- Web: refresh browser; no hot reload

### 5. Branch strategy (observed)
- `aws-v1` — active development branch with latest mobile/AWS fixes
- `pwa` — PWA-focused branch on remote
- `main` — exists locally; relationship to `aws-v1` **unverified**

### 6. Before production
Complete all items in **Pending Tasks → Security** and rotate any credentials that existed in local `.env` files during development.

---

## Appendix: Git-tracked file count

After cleanup: **~77 source/config files** tracked (down from ~84). Excludes gitignored `venv/`, `node_modules/`, `.env`.

## Appendix: Related documentation files

| File | Description |
|------|-------------|
| `README.md` | User-facing setup and feature list |
| `CONTAINERIZATION_GUIDE.md` | Docker deployment details |
| `GCP_INTEGRATION_GUIDE.md` | GCP setup and API overview |
| `TDD_DevOps_Companion_App_v2.md` | Original technical design |
| `web-app/PWA_SETUP.md` | PWA installation |
| `web-app/PWA_TESTING_CHECKLIST.md` | PWA QA checklist |
| `DevOpsCompanionMobile/README.md` | Mobile-specific notes |

---

*End of handover document.*
