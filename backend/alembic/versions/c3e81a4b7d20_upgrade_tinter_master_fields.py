"""upgrade_tinter_master_fields

Add Tinter Master fields (DESCRIPTION, Unit GLN/LTR, Ltr, S.Gr, Price) to the
existing public.tinters table. Existing rows, formula lines, customers, and
staff accounts are preserved. Legacy columns stay in place so formula costing
and older clients continue to resolve.

Revision ID: c3e81a4b7d20
Revises: b7d41c2a9e10
Create Date: 2026-12-18 21:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c3e81a4b7d20"
down_revision: Union[str, None] = "b7d41c2a9e10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("tinters", sa.Column("ltr", sa.Numeric(8, 3), nullable=True), schema="public")
    op.add_column("tinters", sa.Column("price", sa.Numeric(14, 2), nullable=True), schema="public")

    op.execute(
        sa.text(
            """
            UPDATE public.tinters
            SET
                description = CASE
                    WHEN description IS NULL OR btrim(description) = '' THEN name
                    ELSE description
                END,
                unit = CASE
                    WHEN upper(btrim(unit)) IN ('GLN', 'GAL', 'GALLON') THEN 'GLN'
                    ELSE 'LTR'
                END,
                ltr = CASE
                    WHEN upper(btrim(unit)) IN ('GLN', 'GAL', 'GALLON') THEN 3.600
                    ELSE 1.000
                END,
                price = COALESCE(selling_rate, purchase_rate, 0),
                name = LEFT(
                    CASE
                        WHEN description IS NULL OR btrim(description) = '' THEN name
                        ELSE description
                    END,
                    160
                ),
                selling_rate = COALESCE(selling_rate, purchase_rate, 0),
                purchase_rate = COALESCE(purchase_rate, selling_rate, 0)
            """
        )
    )

    op.alter_column(
        "tinters",
        "name",
        existing_type=sa.String(length=80),
        type_=sa.String(length=160),
        existing_nullable=False,
        schema="public",
    )
    op.alter_column(
        "tinters",
        "specific_gravity",
        existing_type=sa.Float(),
        type_=sa.Numeric(8, 4),
        existing_nullable=False,
        postgresql_using="specific_gravity::numeric(8,4)",
        schema="public",
    )
    op.alter_column("tinters", "ltr", existing_type=sa.Numeric(8, 3), nullable=False, schema="public")
    op.alter_column("tinters", "price", existing_type=sa.Numeric(14, 2), nullable=False, schema="public")
    op.create_check_constraint("ck_tinters_unit", "tinters", "unit IN ('GLN', 'LTR')", schema="public")
    op.create_check_constraint("ck_tinters_ltr", "tinters", "ltr > 0", schema="public")
    op.create_check_constraint("ck_tinters_price", "tinters", "price >= 0", schema="public")
    op.create_index("ix_tinters_unit", "tinters", ["unit"], unique=False, schema="public")


def downgrade() -> None:
    op.drop_index("ix_tinters_unit", table_name="tinters", schema="public")
    op.drop_constraint("ck_tinters_price", "tinters", schema="public", type_="check")
    op.drop_constraint("ck_tinters_ltr", "tinters", schema="public", type_="check")
    op.drop_constraint("ck_tinters_unit", "tinters", schema="public", type_="check")
    op.alter_column(
        "tinters",
        "specific_gravity",
        existing_type=sa.Numeric(8, 4),
        type_=sa.Float(),
        existing_nullable=False,
        postgresql_using="specific_gravity::double precision",
        schema="public",
    )
    op.alter_column(
        "tinters",
        "name",
        existing_type=sa.String(length=160),
        type_=sa.String(length=80),
        existing_nullable=False,
        schema="public",
    )
    op.drop_column("tinters", "price", schema="public")
    op.drop_column("tinters", "ltr", schema="public")
