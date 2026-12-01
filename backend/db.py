"""Conexión a MySQL (Aiven) con pool, SSL y sesión de solo lectura."""
from __future__ import annotations

import os
from contextlib import contextmanager
from typing import Any, Iterator

import pymysql
from dbutils.pooled_db import PooledDB

_pool: PooledDB | None = None


def _config() -> dict[str, Any]:
    faltan = [k for k in ("DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME") if not os.getenv(k)]
    if faltan:
        raise RuntimeError(f"Faltan variables de entorno: {', '.join(faltan)} (revisa tu .env)")
    cfg: dict[str, Any] = {
        "host": os.environ["DB_HOST"],
        "port": int(os.getenv("DB_PORT", "3306")),
        "user": os.environ["DB_USER"],
        "password": os.environ["DB_PASSWORD"],
        "database": os.environ["DB_NAME"],
        "charset": "utf8mb4",
        "cursorclass": pymysql.cursors.DictCursor,
        "connect_timeout": 8,
        "read_timeout": 15,
        # Defensa extra: aunque el usuario tuviera permisos de escritura, esta sesión no puede escribir
        "init_command": "SET SESSION TRANSACTION READ ONLY",
    }
    ca = os.getenv("DB_SSL_CA", "").strip()
    if ca:
        cfg["ssl"] = {"ca": ca}
    elif os.getenv("DB_SSL_DESACTIVADO") != "1":
        # Aiven siempre usa SSL; solo se permite sin SSL para una base local de pruebas, y hay que pedirlo explícitamente
        raise RuntimeError("Falta DB_SSL_CA (el certificado CA de Aiven). Para una base local de pruebas usa DB_SSL_DESACTIVADO=1")
    return cfg


def pool() -> PooledDB:
    global _pool
    if _pool is None:
        _pool = PooledDB(creator=pymysql, maxconnections=int(os.getenv("DB_POOL", "5")), mincached=0, blocking=True, ping=1, **_config())
    return _pool


@contextmanager
def cursor() -> Iterator[pymysql.cursors.DictCursor]:
    conn = pool().connection()
    try:
        cur = conn.cursor()
        try:
            yield cur
        finally:
            cur.close()
    finally:
        conn.close()  # regresa la conexión al pool


def consulta(sql: str, params: tuple | dict = ()) -> list[dict[str, Any]]:
    """Ejecuta una consulta parametrizada (nunca se concatenan valores en el SQL)."""
    with cursor() as cur:
        cur.execute(sql, params)
        return list(cur.fetchall())


def una(sql: str, params: tuple | dict = ()) -> dict[str, Any]:
    filas = consulta(sql, params)
    return filas[0] if filas else {}
