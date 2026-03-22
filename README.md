# 🗳️ VoteChain — Real-Time Electronic Voting System

A full-stack web application simulating a secure electronic voting system with real-time results, admin authentication, and a live dashboard. Built as a portfolio project targeting Software Engineer, Data Analyst, and Data Engineer internship roles.

![Python](https://img.shields.io/badge/Python-3.11-blue?style=flat-square&logo=python)
![Flask](https://img.shields.io/badge/Flask-3.1-lightgrey?style=flat-square&logo=flask)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791?style=flat-square&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker)
![WebSocket](https://img.shields.io/badge/WebSocket-Socket.IO-black?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-16%20passed-success?style=flat-square)

---

## 📸 Demo

| Voter Terminal | Admin Dashboard |
|---|---|
| Verify identity → cast vote → confirmation screen | Live bar chart, click any bar to see voter list |

---

## ✨ Features

- **Voter Terminal** — 3-step flow: verify ID → cast vote → confirmation
- **Admin Dashboard** — live bar chart updating in real-time via WebSocket
- **Voter Drill-down** — click any bar to see the full list of voters for that candidate
- **Admin Authentication** — session-based login with bcrypt password hashing
- **Double-vote Prevention** — database-level locking (pessimistic lock) prevents race conditions
- **Real-time Updates** — WebSocket (Socket.IO) pushes results instantly, no polling
- **Containerized** — entire stack runs with a single `docker compose up` command
- **Automated Tests** — 16 pytest tests covering all critical API endpoints

---

## 🏗️ Architecture

```
┌─────────────────────┐     ┌──────────────────────────┐     ┌─────────────────┐
│   React Frontend    │────▶│     Flask REST API        │────▶│   PostgreSQL    │
│   localhost:3000    │◀────│     localhost:5000        │     │   election_db   │
│                     │     │                           │     │                 │
│  • Voter Terminal   │  WS │  • /authenticate          │     │  • voter        │
│  • Admin Dashboard  │◀───▶│  • /vote                  │     │  • vote         │
│  • Login Page       │     │  • /results (protected)   │     │  • admin        │
└─────────────────────┘     │  • /results/:id/voters    │     └─────────────────┘
                            │  • Socket.IO events       │
                            └──────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 18, Chart.js, Socket.IO Client | UI, real-time chart |
| Backend | Flask, Flask-Login, Flask-Bcrypt | REST API, authentication |
| Database | PostgreSQL 15, SQLAlchemy | Data persistence |
| Real-time | Flask-SocketIO, Eventlet | WebSocket server |
| DevOps | Docker, Docker Compose | Containerization |
| Testing | Pytest, pytest-flask | Automated API tests |

---

## 🚀 Quick Start

### Option 1 — Docker (recommended)

```bash
git clone https://github.com/yourusername/voting-system.git
cd voting-system
docker compose up --build
```

App available at `http://localhost:3000`.

Create the first admin user:

```bash
docker compose exec backend flask shell
>>> from app import db, Admin, bcrypt
>>> db.create_all()
>>> hashed = bcrypt.generate_password_hash('yourpassword').decode('utf-8')
>>> db.session.add(Admin(username='admin', password_hash=hashed))
>>> db.session.commit()
>>> exit()
```

### Option 2 — Local Development

**Backend:**

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
python app.py
```

**Frontend:**

```bash
cd frontend
npm install
npm start
```

> Requires Python 3.11+, Node.js 18+, and PostgreSQL 15 running locally.

---

## 🧪 Running Tests

```bash
cd backend
python -m pytest tests/ -v
```

```
tests/test_api.py::test_register_voter_success          PASSED
tests/test_api.py::test_register_voter_duplicate        PASSED
tests/test_api.py::test_authenticate_success            PASSED
tests/test_api.py::test_authenticate_already_voted      PASSED
tests/test_api.py::test_vote_success                    PASSED
tests/test_api.py::test_vote_double_voting_blocked      PASSED
tests/test_api.py::test_results_requires_login          PASSED
tests/test_api.py::test_results_vote_count_accurate     PASSED
tests/test_api.py::test_login_success                   PASSED
tests/test_api.py::test_login_wrong_password            PASSED
...
============= 16 passed in 1.23s =============
```

Tests use an in-memory SQLite database — completely isolated from production data.

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/voters` | No | Register a new voter |
| `POST` | `/authenticate` | No | Verify voter eligibility |
| `POST` | `/vote` | No | Cast a vote |
| `GET` | `/results` | ✅ Admin | Get vote counts per candidate |
| `GET` | `/results/:id/voters` | ✅ Admin | Get voter list for a candidate |
| `POST` | `/login` | No | Admin login |
| `POST` | `/logout` | ✅ Admin | Admin logout |
| `GET` | `/status` | ✅ Admin | Check session status |

---

## 🔐 Security Highlights

- Passwords hashed with **bcrypt** — never stored in plain text
- `/results` and voter drill-down endpoints protected with `@login_required`
- **Pessimistic locking** (`with_for_update()`) prevents race conditions on concurrent votes
- Session cookies managed securely by Flask-Login
- CORS configured with `supports_credentials=True` for cross-origin cookie handling

---

## 📁 Project Structure

```
voting-system/
├── docker-compose.yml
├── backend/
│   ├── app.py              # Flask app, models, API endpoints
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── pytest.ini
│   └── tests/
│       ├── __init__.py
│       └── test_api.py     # 16 automated tests
└── frontend/
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── App.js           # Voter terminal
        ├── App.css          # Dark election-night theme
        ├── AdminDashboard.js # Live chart + WebSocket
        ├── Login.js          # Admin login form
        └── setupProxy.js     # Dev proxy config
```

---

## 💡 Key Engineering Decisions

**Why pessimistic locking?** Without `with_for_update()`, two concurrent requests could both read `has_voted = False`, both pass the check, and both record a vote — a classic race condition. The lock prevents any other transaction from reading the row until the first one commits.

**Why WebSocket over polling?** The initial implementation used `setInterval` to poll `/results` every 5 seconds. This meant up to 5 seconds of delay and constant unnecessary HTTP requests. Socket.IO pushes the updated results to all connected clients the moment a vote is cast.

**Why Docker Compose?** Eliminates the "works on my machine" problem. PostgreSQL, Flask, and React each run in isolated containers with defined dependencies and networking, reproducible on any machine with Docker installed.

---

## 👤 Author

**Huynh Quoc Dat** — Computer Science, Year 3

Targeting internship roles in Software Engineering, Data Engineering, and Data Analytics.

[GitHub](https://github.com/yourusername) · [LinkedIn](https://linkedin.com/in/yourprofile)