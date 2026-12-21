"""Add discount_percent column to public.formulas (Admin-only formula discount).

Revision ID: a7f2b8c4d901
Revises: f3c8a1d9e412
Create Date: 2026-12-21 16:48:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7f2b8c4d901"
down_revision: Union[str, None] = "f3c8a1d9e412"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "formulas",
        sa.Column("discount_percent", sa.Float(), nullable=False, server_default=sa.text("0")),
        schema="public",
    )
    op.create_check_constraint(
        "ck_formulas_discount_percent",
        "formulas",
        "discount_percent >= 0 AND discount_percent <= 100",
        schema="public",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_formulas_discount_percent",
        "formulas",
        type_="check",
        schema="public",
    )
    op.drop_column("formulas", "discount_percent", schema="public")
