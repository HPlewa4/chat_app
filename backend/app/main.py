from contextlib import asynccontextmanager
from fastapi import FastAPI
from app import bot
from fastapi.middleware.cors import CORSMiddleware
from app import realtime
from app.routes import user_routes, chat_routes, upload_routes
import os

@asynccontextmanager
async def lifespan(app: FastAPI):
    await bot.ensure_bot_user()
    yield


app = FastAPI(lifespan=lifespan)

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health_check():
    return {"status": "ok"}


app.include_router(user_routes.router, prefix="/users")
app.include_router(chat_routes.router, prefix="/chat")
app.include_router(upload_routes.router, prefix="/uploads")
app.include_router(realtime.router)
