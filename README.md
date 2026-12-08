# HospitalIQ — Healthcare Capacity Analytics & Risk Prediction Platform

> **Dual-Backend Healthcare Analytics Microservices** combining **FastAPI (Python)** for ML inference, geospatial analytics, and Gemini AI copilot workflows with **Spring Boot 3.4 (Java 17)** for patient record & vaccination history CRUD, fronted by a **React 19 / TypeScript / Vite 8** dashboard behind **Nginx**.

---

## Architecture Overview

```
React 19 + TypeScript UI (Nginx :3000)
   ├── /api/*         ──► FastAPI Inference & Analytics (:8000)
   │                        ├── 9 Runtime Predictors (8 ML models + 1 deterministic risk formula)
   │                        ├── Gemini AI Health Assistant + SQL Context Fetcher
   │                        └── JWT Auth (HS256 + bcrypt + httpOnly cookies + Google OAuth)
   │
   └── /patient-api/* ──► Spring Boot Patient Service (:8081)
                            ├── Patient Demographics, Vaccine, Travel & Family History
                            └── Shared HS256 JWT Verification
          │
          ▼
   PostgreSQL 16 / SQLite (15 domain & summary tables)
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts, React-Leaflet, Vitest, React Testing Library |
| **ML & Analytics API** | Python 3.11+, FastAPI, SQLAlchemy 2.0, Pydantic v2, XGBoost, scikit-learn, pandas, Google Generative AI, OpenTelemetry, slowapi, structlog |
| **Patient Microservice** | Java 17, Spring Boot 3.4.4, Spring Data JPA, Spring Security, Bean Validation, JJWT 0.12.6, H2 (tests) |
| **Database** | PostgreSQL 16 (Docker Compose / Render) & SQLite (local development) |
| **Infrastructure & CI/CD** | Docker Compose (4 services: `api`, `patient-service`, `frontend`, `db`), Render blueprint (`render.yaml`), GitHub Actions (`.github/workflows/ci.yml`) |

---

## Runtime Predictors (9 Modules)

Loaded at FastAPI startup in `backend/main.py`:

| Predictor | Algorithm | Purpose |
| :--- | :--- | :--- |
| `BedPredictor` | GradientBoostingRegressor | State & ward bed availability / occupancy prediction (`ml_pipeline/train_bed_model.py`, chronological split) |
| `MortalityPredictor` | XGBoost | District/age/cause death-rate prediction |
| `HospitalPredictor` | RandomForestRegressor | Hospital capacity & resource scoring |
| `ForecastPredictor` | XGBoost | Time-series case & mortality forecasting (`ml_pipeline/train_forecast.py`) |
| `ScenarioPredictor` | XGBoost | Pandemic scenario surge & projection (`ml_pipeline/train_scenario.py`, chronological split) |
| `PatientRiskPredictor` | Ensemble (RF + GB + XGB) | Patient-level clinical & comorbidity risk scoring |
| `LockdownPredictor` | Classifier | ML-driven lockdown necessity assessment |
| `R0Predictor` | XGBoost | Effective reproduction number (`R0`) estimation from vaccination rate, mutation factor & density |
| `RiskPredictor` | Deterministic Formula | Non-leaking deterministic regional risk computation |

---

## Key API Endpoints

### FastAPI (`http://localhost:8000`, gateway prefix `/api/v1`)
| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` / `live` / `ready` | Service & DB health probes | Public |
| `POST` | `/api/v1/auth/login` / `register` | HS256 JWT + `httpOnly` cookie authentication | Public |
| `GET` | `/api/v1/auth/google/login` | Google OAuth 2.0 redirect flow | Public |
| `GET` | `/api/v1/stats` | National hospital & outbreak summary stats | JWT |
| `POST` | `/api/v1/predict/beds` | Multi-horizon ward bed capacity forecast | JWT |
| `POST` | `/api/v1/predict/mortality` | Mortality & demographic risk prediction | JWT |
| `GET` | `/api/v1/pandemic/scenario` | Multi-model epidemic & lockdown simulation | JWT |
| `GET` | `/api/v1/patients/{patient_id}/risk` | Patient-level risk assessment | JWT |
| `GET` | `/api/v1/hospitals/rankings` & `distribution` | Ranked hospitals and regional distribution | JWT |
| `GET` | `/api/v1/map/geojson` & `/locations/*` | State/district choropleth and locality analytics | JWT |
| `POST` | `/api/v1/ai/chat` & `GET /suggestions` | Context-aware Gemini AI assistant | JWT |
| `GET` | `/api/v1/health/audit` | Model backtest & MAE/MAPE audit check | JWT |

### Spring Boot Patient Service (`http://localhost:8081`, Nginx prefix `/patient-api/v1`)
| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/patients` | Paginated patient registry | JWT |
| `GET` | `/api/v1/patients/{patientId}` | Detailed profile (vaccines, travel, family history) | JWT |
| `GET` | `/api/v1/patients/stats` | Patient cohort aggregates | JWT |
| `GET` | `/api/v1/patients/viruses/list` | Tracked pathogen registry | JWT |
| `GET` | `/api/v1/health-stats` | Aggregated clinical summary metrics | Public |

---

## Local Development

### Option 1: Docker Compose (Full Stack)
```bash
docker compose up --build
```
Services started: PostgreSQL (`5432`), FastAPI (`8000`), Spring Boot (`8081`), Nginx/React (`3000`).

### Option 2: Run Services Individually

**1. FastAPI Backend**
```bash
pip install -e ".[dev]"
uvicorn backend.main:app --reload --port 8000
```

**2. Spring Boot Patient Service**
```bash
cd patient-service
./mvnw spring-boot:run
```

**3. React + TypeScript Frontend**
```bash
cd frontend
npm install
npm run dev
```

---

## Verification & Testing

```bash
# Python lint & tests
ruff check backend/ ml_pipeline/
python -m pytest backend/tests/ -v

# Frontend typecheck, unit tests & production bundle
cd frontend
npm run typecheck
npm test
npm run build

# Spring Boot unit & integration tests (H2 profile)
cd patient-service
./mvnw test
```
