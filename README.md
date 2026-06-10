# GatherUp — Social Meetup Application (MVP)

GatherUp is a modern, responsive, and secure web application designed to help people discover and coordinate local meetups. It utilizes a location-based discovery mechanism, user trust metrics, and real-time chatrooms for coordination.

---

## Key Features

1. **Seamless Device Compatibility & Responsive Design**
   - Fits perfectly on all viewports (mobile, tablet, desktop).
   - Clean, modern dashboard layout with toggleable search filters.

2. **Onboarding & Profile Verification**
   - User onboarding checklist requiring email and mobile verification.
   - Fully profile-integrated flow: once onboarding is complete, users automatically bypass checklist pages and land directly on the Dashboard.
   - Access and edit profiles anytime via the profile icon in the top-right corner of the dashboard.

3. **Event Creation & Discovery**
   - Create meetups with specific activity types (including custom "Other" categories), date & time, capacity, and custom organizer questions.
   - Location-agnostic lookup: Search for any location via a text search box (no intrusive GPS access required). Focuses on Indian location examples (with primary emphasis on Hyderabad).
   - Toggleable and clean filters on the dashboard.

4. **Real-Time Event Chatrooms**
   - Dedicated interactive chatrooms for each event.
   - Chat in real-time with other event participants to organize logistics.

---

## Tech Stack & Architecture

### Backend
* **FastAPI**: Async framework for routing, requests, and WebSocket-like real-time events.
* **SQLAlchemy 2.0**: Asynchronous ORM utilizing modern Python type annotations.
* **Alembic**: Database schema migrations and versioning.
* **PostgreSQL**: Robust relational database containing tables for users, profiles, events, participants, and chat messages.
* **Redis**: Used for pub/sub mechanisms and quick access cache.

### Frontend
* **Next.js 16 (App Router)**: Fast, server-side optimized frontend.
* **Tailwind CSS v4**: Fluid styling and design system.
* **Lucide React**: Clean vector iconography.

---

## System Requirements

Ensure you have the following installed on your machine:
* **Docker & Docker Compose**: (Recommended) For easy containerized execution.
* *Alternative (Local Dev)*:
  * **Python 3.10+**
  * **Node.js 18+ & npm**
  * **PostgreSQL (v15+)**
  * **Redis (v7+)**

---

## Getting Started (Docker Compose)

The easiest way to boot the entire stack (Database, Cache, Backend, and Frontend) is using Docker Compose.

### 1. Build and Start the Services
Run the following command in the root folder of the project:
```bash
docker compose up --build -d
```
This will spins up:
* **Postgres Database** on port `5433` (mapped from `5432` internally)
* **Redis Cache** on port `6379`
* **FastAPI Backend API** on port `8000`
* **Next.js Frontend** on port `3000`

### 2. Verify Health
* Access the frontend at: [http://localhost:3000](http://localhost:3000)
* Access the backend interactive docs at: [http://localhost:8000/docs](http://localhost:8000/docs)

### 3. Run Database Migrations
To ensure the PostgreSQL database schema is up to date, run the migrations inside the backend container:
```bash
docker compose exec backend alembic upgrade head
```

---

## Local Development (Without Docker)

If you prefer to run services manually on your local system:

### 1. Database Setup
Create a PostgreSQL database named `social_meetup`.
By default, the backend expects the database connection string at:
`postgresql+asyncpg://postgres:password@localhost:5433/social_meetup` (Update host/port/credentials as necessary in config files).

### 2. Run the Backend
1. Navigate to the `/backend` directory.
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   source venv/Scripts/activate  # On Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run migrations:
   ```bash
   alembic upgrade head
   ```
5. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

### 3. Run the Frontend
1. Navigate to the `/frontend` directory.
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Code Linting & Formatting

This project enforces strict code style using `pre-commit` hooks containing `Ruff` and basic validators.
To run hooks manually:
```bash
pre-commit run --all-files
```
The hooks will format codebase and fix errors before allowing git commits.
