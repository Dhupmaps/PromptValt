import asyncio
from database import engine, Base
import models # Import models to register them with Base

async def init_db():
    async with engine.begin() as conn:
        print("Creating all tables...")
        await conn.run_sync(Base.metadata.create_all)
        print("Tables Created!")

if __name__ == "__main__":
    asyncio.run(init_db())



















