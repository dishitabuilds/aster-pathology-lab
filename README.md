# Aster Pathology

[![CI](https://github.com/dishitabuilds/aster-pathology-lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dishitabuilds/aster-pathology-lab/actions/workflows/ci.yml)

A demo-ready pathology mini-module built with **Java 17, Spring Boot 3.5, Spring Data JPA, Angular 21 and MySQL 8.4**.

## Features

- **Test master:** create tests with name, unique code, sample type, normal range and price; list and search by name.
- **Test orders:** patient name and phone, one selected test and an order date; generated unique order number; today's orders plus date/history filters.
- **Result entry:** record a value and technician notes, mark completed and reopen the saved report. Completed results cannot be overwritten.
- **Report export:** print a completed report or select **Save as PDF** in the browser's print dialog.
- Input validation, useful API errors, responsive screens, loading/empty states, Flyway migrations and automated API/browser tests.

A [synthetic sample report](docs/sample-report.pdf) and an [assessment walkthrough](docs/assessment.md) are included.

## Screenshots

### Test master

![Test master: create and search tests](docs/screenshots/tests.png)

### Test orders

![Test orders: create requests and filter by date](docs/screenshots/orders.png)

### Result entry

![Result entry: completed laboratory report](docs/screenshots/results.png)

Screenshots use synthetic demonstration data. Printable reports display a demonstration-only disclaimer.

## Architecture

```mermaid
flowchart LR
    UI["Angular: three screens"] --> API["Spring Boot REST API"]
    API --> JPA["Service + Spring Data JPA"]
    JPA --> DB[(MySQL)]
```

```mermaid
erDiagram
    TEST_DEFINITIONS ||--o{ LAB_ORDERS : requested_in
    TEST_DEFINITIONS {
        bigint id PK
        varchar code UK
        varchar name
        varchar sample_type
        varchar normal_range
        decimal price
    }
    LAB_ORDERS {
        bigint id PK
        varchar order_number UK
        bigint test_id FK
        varchar patient_name
        varchar phone
        date order_date
        varchar status
        varchar result_value
        varchar technician_notes
        timestamp completed_at
    }
```

Key fields are shown. Each order also snapshots its test details and price, and stores one result.

## Quick start with Docker (recommended)

Install Git and Docker Desktop, start the Docker engine, then run:

```sh
git clone https://github.com/dishitabuilds/aster-pathology-lab.git
cd aster-pathology-lab
docker compose up --build -d --wait
```

Open **http://127.0.0.1:8091**. API: http://127.0.0.1:8081/api. MySQL is available on `127.0.0.1:3307`. If the UI port is occupied, set `WEB_PORT` in `.env` to another available port.

The first build downloads dependencies and can take several minutes. Compose waits for MySQL and the backend to be ready. It creates the database/schema and seeds four tests and one **synthetic** completed report on an empty catalogue. To begin without sample data, copy `.env.example` to `.env` and set `DEMO_DATA=false` before the first run.

```sh
docker compose logs -f backend  # diagnose startup errors
docker compose down            # stop; database volume is preserved
```

The included passwords are local development defaults. This assignment has no authentication; keep it local and use synthetic patient details.

## Local development

Requirements: JDK 17+, Node.js 24 (or Angular 21-compatible Node), and MySQL 8.4. A global Maven or Angular CLI installation is not needed.

Start only the database with `docker compose up -d db`. Alternatively, create a MySQL database named `pathology` and set the database environment variables below.

**Backend** (terminal 1, from the repository root):

```sh
cd backend
./mvnw spring-boot:run
```

On Windows use `.\mvnw.cmd spring-boot:run`. Set `JAVA_HOME` to your JDK if Java is not on PATH. The API starts on **8081**. Flyway creates the tables and Hibernate validates the schema.

**Frontend** (terminal 2, from the repository root):

```sh
cd frontend
npm ci
npm start
```

Open **http://127.0.0.1:4200**. Angular proxies `/api` to port 8081, so no CORS setup is required. The Docker frontend uses the same pattern through Nginx. Docker build images use the public Amazon ECR mirror of Docker Official Images.

| Backend variable | Default |
| --- | --- |
| `DB_URL` | `jdbc:mysql://localhost:3307/pathology?connectionTimeZone=UTC` |
| `DB_USERNAME` | `pathology` |
| `DB_PASSWORD` | `pathology_dev` |
| `PORT` | `8081` (Docker uses 8080 internally) |
| `APP_ZONE` | `Asia/Kolkata` (defines “today”) |
| `DEMO_DATA` | `false` locally; `true` in Compose |

Set environment variables in the shell when running Java directly; Spring Boot does not automatically load the root `.env` file. Compose reads `.env` itself. Dates are stored as dates; completion timestamps are stored in UTC and displayed in the browser's timezone.

## Demo in two minutes

1. Open **Test master**. Add `Hemoglobin`, code `HB-DEMO`, sample `Whole blood`, range `12–17 g/dL`, price `180`. Search for “hemo”.
2. Open **Test orders**. Enter a synthetic patient, a 7–15 digit phone, select the test and use today's date. Create the order.
3. Click **Enter result** on the order. Enter `14.2 g/dL`, add notes and click **Save & mark completed**.
4. Refresh the page to demonstrate persistence. Open the completed result and click **Print / Save PDF**.

## REST API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Server status and lab-local date |
| GET | `/api/tests?search=hemo` | List/search tests (case-insensitive) |
| GET | `/api/tests/{id}` | Get a test; also resolves the create response's Location header |
| POST | `/api/tests` | Create test |
| GET | `/api/orders` | Today's orders |
| GET | `/api/orders?date=2026-12-09` | Orders on a date |
| GET | `/api/orders?all=true` | All dates |
| POST | `/api/orders` | Create order |
| GET | `/api/orders/{id}` | Order and saved result |
| PUT | `/api/orders/{id}/result` | Save result and complete order |

Request examples and an explanation for assessment are in [docs/assessment.md](docs/assessment.md).

## Verification

```sh
# Backend integration tests with isolated H2 in MySQL mode
cd backend
./mvnw test

# Angular production build
cd ../frontend
npm ci
npm run build

# Browser workflow tests (backend + MySQL must be running)
npx playwright install chromium
npm run test:e2e
```

The backend tests can also run against a **dedicated empty MySQL test database** by setting `TEST_DB_URL`, `TEST_DB_USERNAME` and `TEST_DB_PASSWORD`. These tests delete their test/order records after each case; never point them at the demo or a real database. CI runs them against MySQL 8.4 and then runs the browser workflow.

## Scope decisions

One test per order and one result per order match the brief. Patient details belong to the order; no separate patient registration or doctor workflow is needed. No login, billing, clinical interpretation, edit/delete workflow or multi-test panels are included. Prices use decimal arithmetic. Order numbers use a full random UUID plus an order-date prefix and a database uniqueness constraint. Reference range and price are snapshotted at order creation. Optimistic locking protects simultaneous result completion.
