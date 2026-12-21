from sqlalchemy import text

from app.db.session import SessionLocal

db = SessionLocal()
try:
    print("tinters", db.execute(text("select count(*) from public.tinters")).scalar())
    print("formulas", db.execute(text("select count(*) from public.formulas")).scalar())
    print(
        "approved_customers",
        db.execute(
            text("select count(*) from public.users where role='customer' and status='approved'")
        ).scalar(),
    )
    print("alembic", db.execute(text("select version_num from public.alembic_version")).scalar())
finally:
    db.close()
