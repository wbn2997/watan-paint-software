"""Verify active tinters in PostgreSQL grouped by System Type and Brand.

Usage (from backend/):
    .\\.venv\\Scripts\\python.exe scripts\\verify_tinters.py
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models.catalog_orm import TinterRecord


def main() -> int:
    if SessionLocal is None:
        print("ERROR: DATABASE_URL is not configured.")
        return 1

    db = SessionLocal()
    try:
        by_type = db.execute(
            select(
                func.coalesce(TinterRecord.system_type, "UNCLASSIFIED").label("system_type"),
                func.count(TinterRecord.id).label("total"),
            )
            .where(TinterRecord.status == "active")
            .group_by(TinterRecord.system_type)
            .order_by(TinterRecord.system_type)
        ).all()

        by_brand_type = db.execute(
            select(
                TinterRecord.brand,
                func.coalesce(TinterRecord.system_type, "UNCLASSIFIED").label("system_type"),
                func.count(TinterRecord.id).label("total"),
            )
            .where(TinterRecord.status == "active")
            .group_by(TinterRecord.brand, TinterRecord.system_type)
            .order_by(TinterRecord.brand, TinterRecord.system_type)
        ).all()

        total_active = sum(row.total for row in by_type)
        print("=== ACTIVE TINTERS BY SYSTEM TYPE ===")
        for row in by_type:
            print(f"  {row.system_type:<14}: {row.total}")
        print(f"  {'TOTAL ACTIVE':<14}: {total_active}")

        print("\n=== ACTIVE TINTERS BY BRAND & SYSTEM TYPE ===")
        for row in by_brand_type:
            print(f"  {row.brand:<10} | {row.system_type:<14}: {row.total}")
    finally:
        db.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
