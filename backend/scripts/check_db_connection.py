"""Read-only database connectivity and schema inspection.

This script never creates, alters, or drops tables.
It does not print DATABASE_URL or credentials.
"""

from __future__ import annotations

import socket
import sys
from urllib.parse import urlparse

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.db.session import _connect_args, get_sqlalchemy_url


def redact(message: str) -> str:
    sanitized = message
    if settings.database_url:
        sanitized = sanitized.replace(settings.database_url, "[DATABASE_URL]")
        parsed = urlparse(settings.database_url.replace("postgresql+psycopg2://", "postgresql://", 1))
        if parsed.password:
            sanitized = sanitized.replace(parsed.password, "***")
        if parsed.username:
            sanitized = sanitized.replace(parsed.username, "***")
    return sanitized


def inspect_dns(hostname: str) -> dict[str, list[str]]:
    records = {"A": [], "AAAA": []}
    try:
        for family, _, _, _, sockaddr in socket.getaddrinfo(hostname, 5432, type=socket.SOCK_STREAM):
            address = sockaddr[0]
            if family == socket.AF_INET and address not in records["A"]:
                records["A"].append(address)
            if family == socket.AF_INET6 and address not in records["AAAA"]:
                records["AAAA"].append(address)
    except socket.gaierror as exc:
        records["error"] = [str(exc)]
    return records


def main() -> int:
    url = get_sqlalchemy_url()
    if not url:
        print("DATABASE_URL is not set.")
        return 1

    parsed = urlparse(url.replace("postgresql+psycopg2://", "postgresql://", 1))
    hostname = parsed.hostname or ""
    print(f"Host: {hostname}")
    print(f"Port: {parsed.port or 5432}")
    print(f"Database: {(parsed.path or '/').lstrip('/')}")

    dns = inspect_dns(hostname) if hostname else {"A": [], "AAAA": []}
    print(f"IPv4 records: {', '.join(dns.get('A') or ['none'])}")
    print(f"IPv6 records: {', '.join(dns.get('AAAA') or ['none'])}")
    if dns.get("error"):
        print(f"DNS error: {dns['error'][0]}")

    engine = create_engine(url, pool_pre_ping=True, connect_args=_connect_args(url))
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            version = connection.execute(text("SHOW server_version")).scalar()
            current_db = connection.execute(text("SELECT current_database()")).scalar()
            rows = connection.execute(
                text(
                    """
                    SELECT table_schema, table_name, table_type
                    FROM information_schema.tables
                    WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
                    ORDER BY table_schema, table_name
                    """
                )
            ).all()
        print("Connection: ok")
        print(f"PostgreSQL version: {version}")
        print(f"Current database: {current_db}")
        print(f"User tables found: {len(rows)}")
        if rows:
            for schema, name, table_type in rows:
                print(f"- {schema}.{name} ({table_type})")
        else:
            print("- none")
        return 0
    except SQLAlchemyError as exc:
        print("Connection: failed")
        print(f"Error type: {type(exc).__name__}")
        print(f"Error: {redact(str(exc.__cause__ or exc))}")
        return 1
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())
