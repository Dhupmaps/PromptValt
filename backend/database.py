import os
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# Load env from a local file if present (Neon DATABASE_URL, etc.)
load_dotenv(".env")  # falls back silently if missing
load_dotenv(".env.local")

# Prefer DATABASE_URL from environment; fall back to Neon Postgres if missing
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://neondb_owner:npg_Pa31HnlgYsXh@ep-odd-band-af6ae5uy-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require",
)

# Ensure we use the async driver for Postgres
if DATABASE_URL and DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+asyncpg://", 1)
elif DATABASE_URL and DATABASE_URL.startswith("postgresql://"):
     if "asyncpg" not in DATABASE_URL:
        DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)

# Remove incompatible query params for asyncpg and move to connect_args
# asyncpg doesn't support channel_binding, so we strip all query params
if "?" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.split("?")[0]

engine = create_async_engine(
    DATABASE_URL,
    echo=True, # Set to False in production
    future=True,
    connect_args={"ssl": "require"} if "postgresql" in DATABASE_URL else {}
)

SessionLocal = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

Base = declarative_base()

async def get_db():
    async with SessionLocal() as session:
        yield session
