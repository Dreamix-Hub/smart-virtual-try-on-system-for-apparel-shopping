from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core import api_usage_middleware
from core.exceptions import register_exception_handlers
from core.logging_config import logger
from db.session import engine, get_db
from routers.auth import router as auth_router
from routers.api_keys import router as api_keys_router
from routers.catalog import router as catalog_router
from routers.credits import router as credits_router
from routers.google_auth import router as google_auth_router
from routers.tryons import router as tryons_router
from routers.v1 import router as v1_router
from routers.admin import router as admin_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()  # close pooled Postgres connections on shutdown


app = FastAPI(lifespan=lifespan)
register_exception_handlers(app)
api_usage_middleware.install(app)

origins = [
    "http://localhost",
    "http://localhost:3000",
    "http://localhost:8000",
    "http://127.0.0.1",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:8000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, tags=['auth'], prefix='/api/auth')
app.include_router(google_auth_router, tags=['auth'], prefix='/api/auth')
app.include_router(credits_router, tags=['credits'], prefix='/api/credits')
app.include_router(tryons_router, tags=['try-ons'], prefix='/api/tryons')
app.include_router(catalog_router, tags=['catalogue'], prefix='/api/catalog')
app.include_router(api_keys_router, tags=['api keys'], prefix='/api/keys')
app.include_router(v1_router, tags=['developer api v1'], prefix='/api/v1')
app.include_router(admin_router, tags=['admin'], prefix='/api/admin')


@app.get('/')
async def root():
    return {
        'message': 'welcome to smart virtual try-on system'
    }


@app.get('/health')
async def health():
    return {
        'message': 'server running.....'
    }


@app.get('/health/db')
async def health_db(db: AsyncSession = Depends(get_db)):
    """Readiness check: can we reach Postgres?"""
    try:
        await db.execute(text('SELECT 1'))
    except Exception:
        logger.exception('Database health check failed')
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={'message': 'database unavailable'},
        )
    return {'message': 'database ok'}
