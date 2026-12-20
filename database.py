import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()
url = os.getenv("DATABASE_URL", "sqlite:///./app.db")
if url.startswith(("postgres://", "postgresql://")):
    url = "postgresql+psycopg://" + url.split("://", 1)[1]
if os.getenv("RENDER") and url.startswith("sqlite"):
    raise RuntimeError("Configure persistent PostgreSQL on Render")
engine = create_engine(url, pool_pre_ping=True, connect_args=(
    {"check_same_thread": False} if url.startswith("sqlite") else {}
))
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
