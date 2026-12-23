"""Create public.brands table and link public.tinters.brand_id safely.

Safely migrates all existing distinct tinter brand names (normalized uppercase)
into public.brands, seeds canonical defaults (NUMIX, NCR, WATAN), and backfills
tinters.brand_id without losing or duplicating any existing tinter or formula records.

Revision ID: b2e9c4f8a105
Revises: a7f2b8c4d901
Create Date: 2026-12-23 10:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "b2e9c4f8a105"
down_revision: Union[str, None] = "a7f2b8c4d901"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "brands",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint("name", name="uq_brands_name"),
        sa.CheckConstraint("status IN ('active', 'inactive')", name="ck_brands_status"),
        schema="public",
    )
    op.create_index("ix_brands_status", "brands", ["status"], schema="public")
    op.execute(
        sa.text(
            "CREATE UNIQUE INDEX uq_brands_name_upper ON public.brands (UPPER(name))"
        )
    )

    # Seed canonical defaults + all existing distinct brands from public.tinters
    op.execute(
        sa.text(
            """
            INSERT INTO public.brands (id, name, status)
            SELECT gen_random_uuid(), b.name, 'active'
            FROM (
                SELECT 'NUMIX' AS name
                UNION SELECT 'NCR'
                UNION SELECT 'WATAN'
                UNION SELECT DISTINCT UPPER(TRIM(brand))
                FROM public.tinters
                WHERE brand IS NOT NULL AND TRIM(brand) <> ''
            ) AS b
            ON CONFLICT (name) DO NOTHING
            """
        )
    )

    # Normalize existing tinter brand strings to canonical uppercase
    op.execute(
        sa.text(
            """
            UPDATE public.tinters
            SET brand = CASE
                WHEN brand IS NULL OR TRIM(brand) = '' THEN 'WATAN'
                ELSE UPPER(TRIM(brand))
            END
            WHERE brand IS NULL OR brand <> UPPER(TRIM(brand)) OR TRIM(brand) = ''
            """
        )
    )

    # Add brand_id column, backfill from public.brands, then enforce NOT NULL + FK RESTRICT
    op.add_column(
        "tinters",
        sa.Column("brand_id", postgresql.UUID(as_uuid=True), nullable=True),
        schema="public",
    )
    op.execute(
        sa.text(
            """
            UPDATE public.tinters AS t
            SET brand_id = b.id
            FROM public.brands AS b
            WHERE b.name = UPPER(TRIM(t.brand))
            """
        )
    )
    op.alter_column("tinters", "brand_id", nullable=False, schema="public")
    op.create_foreign_key(
        "fk_tinters_brand_id",
        "tinters",
        "brands",
        ["brand_id"],
        ["id"],
        source_schema="public",
        referent_schema="public",
        ondelete="RESTRICT",
    )
    op.create_index("ix_tinters_brand_id", "tinters", ["brand_id"], schema="public")


def downgrade() -> None:
    op.drop_index("ix_tinters_brand_id", table_name="tinters", schema="public")
    op.drop_constraint("fk_tinters_brand_id", "tinters", type_="foreignkey", schema="public")
    op.drop_column("tinters", "brand_id", schema="public")
    op.execute(sa.text("DROP INDEX IF EXISTS public.uq_brands_name_upper"))
    op.drop_index("ix_brands_status", table_name="brands", schema="public")
    op.drop_table("brands", schema="public")
