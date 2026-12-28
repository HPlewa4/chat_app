# chatApp

> A bilingual, full-stack messaging app with group chats, file sharing, live updates, and a built-in AI chat partner.

chatApp is a real-time messaging application built with React, TypeScript, FastAPI, and MongoDB. Users can chat one-to-one or in groups, share images and files, customize the colors of each conversation, and talk to **Compass**, an AI assistant that replies like any other contact. Changes reach everyone instantly over WebSockets. The interface is available in English and Polish.

## Features

- **Accounts:** registration and login with bcrypt password hashing and JWT authentication on every endpoint
- **Direct chats:** find people by username and start a one-to-one conversation
- **Group chats:** create groups and add people; the group admin can rename the group, set its photo, and remove members; anyone can leave
- **Images and files:** attach by button, paste, or drag and drop (up to 10 MB); images open in a viewer, other files download
- **Live updates:** new messages, group changes, and theme changes appear instantly over WebSockets, with automatic reconnection
- **Compass, the AI assistant:** every user has one chat with Compass; its replies stream in word by word and it remembers the recent conversation. It runs on a local Ollama model or a Groq-hosted model
- **Personalization:** profile pictures and per-conversation background and message colors
- **Feedback:** toast notifications and in-app confirmation dialogs
- **Languages:** English and Polish
- Responsive dark-themed interface

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, React Router, Axios, i18next, Lucide React |
| Backend | FastAPI, Motor, Pydantic, PyJWT, bcrypt, WebSockets |
| Database | MongoDB (files stored in GridFS) |
| AI | OpenAI-compatible API: Ollama (local) or Groq (hosted) |

## Project structure

```text
chat_app/
├── backend/
│   ├── app/
│   │   ├── models/       # Request and response models
│   │   ├── routes/       # User, chat, group, and upload endpoints
│   │   ├── auth.py       # Password hashing and JWT tokens
│   │   ├── bot.py        # Compass, the AI assistant
│   │   ├── database.py   # MongoDB connection and collections
│   │   ├── realtime.py   # WebSocket endpoint and live events
│   │   └── main.py       # FastAPI application
│   ├── .env.example      # Environment variables to copy into .env
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── Components/   # Auth, chat, group, settings, and toast UI
│   │   ├── locales/      # English and Polish translations
│   │   ├── api.ts        # API client and auth token handling
│   │   ├── realtime.ts   # WebSocket client
│   │   └── App.tsx       # Routes and application state
│   └── package.json
├── brun.sh               # Backend development launcher
└── frrun.sh              # Frontend development launcher
```

## Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer and npm
- A running MongoDB instance (local or MongoDB Atlas)
- For Compass, one of:
  - [Ollama](https://ollama.com/) running locally with a model pulled, e.g. `ollama pull llama3.2`
  - a [Groq](https://groq.com/) API key

## Getting started

### 1. Configure the backend

From the repository root, create a virtual environment and install the Python dependencies:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Copy the example environment file and fill in your values:

```bash
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign login tokens. Use a long random string, e.g. `python -c "import secrets; print(secrets.token_urlsafe(32))"`. If unset, a temporary one is generated and everyone is logged out on restart |
| `FRONTEND_URL` | Allowed CORS origin, `http://localhost:3000` by default |
| `HOSTED` | `false` uses local Ollama, `true` uses Groq |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Ollama address and model, used when `HOSTED=false` |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq key and model, used when `HOSTED=true` |

The backend uses the `mydatabase` database and creates its collections as they are needed.

Start the API from the `backend` directory:

```bash
uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`, with interactive documentation at `http://localhost:8000/docs`. On startup the log shows which model Compass uses, e.g. `Compass uses Ollama (llama3.2:latest)`.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:3000`. The frontend calls the API at `http://localhost:8000` by default. Set `REACT_APP_API_URL` to use another address; the WebSocket URL is derived from it (`https://` becomes `wss://`).

## Available scripts

From `frontend/`:

```bash
npm start       # Run the development server
npm run build   # Create a production build
npm test        # Run the test watcher
```

From the repository root, `./brun.sh` and `./frrun.sh` can also start the backend and frontend. The backend script expects its virtual environment at `backend/.venv`.

## API overview

All endpoints except register, login, health, and file downloads require an `Authorization: Bearer <token>` header. The token is returned by login and register.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/users/register` | Create an account |
| `POST` | `/users/login` | Log in with email and password |
| `GET` | `/users/search` | Find users by username |
| `POST` | `/users/avatar` | Upload a profile picture |
| `POST` | `/chat/session` | Find or create a direct conversation |
| `GET` | `/chat/sessions` | List your conversations |
| `POST` | `/chat/message` | Send a message |
| `GET` | `/chat/messages` | List messages in a conversation |
| `POST` | `/chat/session/{id}/attachments` | Send an image or file |
| `POST` | `/chat/session/{id}/bot-reply` | Stream Compass's reply (plain text) |
| `GET` / `PUT` | `/chat/session/{id}/theme` | Get or save a conversation theme |
| `POST` | `/chat/group` | Create a group |
| `PATCH` | `/chat/group/{id}` | Rename a group (admin) |
| `POST` | `/chat/group/{id}/photo` | Set the group photo (admin) |
| `POST` | `/chat/group/{id}/members` | Add a member |
| `DELETE` | `/chat/group/{id}/members/{username}` | Remove a member (admin) or leave |
| `GET` | `/uploads/avatars/{filename}` | Download a profile or group picture |
| `GET` | `/uploads/files/{file_id}` | Download a shared file |
| `WS` | `/ws?token=<token>` | Live update events |
| `GET` | `/health` | Health check |

## Current limitations

- Live updates keep connections in memory, so the backend must run as a single process. Several workers would need a shared broker such as Redis.
- Uploaded files and avatars can be opened by anyone who has the link. Their IDs are random and hard to guess, but the links are not protected.
- Profile picture changes reach other users on their next reload, not live.
- Compass reads text only; attachments are turned off in its chat.

## License

No license has been added yet.
