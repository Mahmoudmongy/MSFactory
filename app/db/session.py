"""Engine and session factory.

Sessions are created per request and committed explicitly by the service
layer, so a single request maps to a single database transaction.

Two engines exist because the database is remote and a round trip is expensive:
``engine`` is the transactional engine used for writes, and ``read_engine`` runs
reads in autocommit. A transactional read pays BEGIN and COMMIT as well as the
statement. The read pool recycles idle connections; if connection acquisition
still fails, ``read_session`` disposes the stale pool and retries acquisition
once. An error raised by the query itself is propagated and never replayed.
"""
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from ..core.config import settings

# On a transaction pooler each transaction lands on a different backend, so a
# prepared statement made in one is gone by the next. Disable preparing there.
_connect_args = {"prepare_threshold": None} if settings.uses_transaction_pooler else {}

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    pool_pre_ping=True,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    echo=settings.db_echo,
    future=True,
)

read_engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    pool_pre_ping=False,
    pool_recycle=settings.db_pool_recycle,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    echo=settings.db_echo,
    isolation_level="AUTOCOMMIT",
    future=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, class_=Session)
ReadSessionLocal = sessionmaker(
    bind=read_engine, autoflush=False, expire_on_commit=False, class_=Session
)


def get_session() -> Iterator[Session]:
    """FastAPI dependency yielding a session that is always closed."""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@contextmanager
def read_session() -> Iterator[Session]:
    """A short-lived autocommit session, retried once on a dropped connection."""
    for attempt in (1, 2):
        session = ReadSessionLocal()
        try:
            yield session
            return
        except OperationalError:
            if attempt == 2:
                raise
        finally:
            session.close()@contextmanager
def read_session() -> Iterator[Session]:
    """Yield an autocommit session, retrying connection acquisition once.

    Only acquisition is retried. Replaying a query after it has started could
    hide a real statement error, so OperationalError from the caller's block
    propagates unchanged.
    """
    session = None
    for attempt in (1, 2):
        candidate = ReadSessionLocal()
        try:
            candidate.connection()
        except OperationalError:
            candidate.close()
            if attempt == 2:
                raise
            read_engine.dispose()
            continue
        session = candidate
        break

    if session is None:  # defensive: the loop either yields or raises
        raise OperationalError("read connection unavailable", {}, None)

    try:
        yield session
    finally:
        session.close()
