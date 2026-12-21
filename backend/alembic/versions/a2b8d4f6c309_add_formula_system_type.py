"""Add nullable 1K/2K system_type column to formulas.

Existing formulas remain NULL (displayed as Unclassified until verified).

Revision ID: a2b8d4f6c309
Revises: f1a9c3e5b201
Create Date: 2026-12-21 13:02:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a2b8d4f6c309"
down_revision: Union[str, None] = "f1a9c3e5b201"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "formulas",
        sa.Column("system_type", sa.String(length=8), nullable=True),
        schema="public",
    )
    op.create_check_constraint(
        "ck_formulas_system_type",
        "formulas",
        "system_type IS NULL OR system_type IN ('1K', '2K')",
        schema="public",
    )
    op.create_index(
        "ix_formulas_system_type",
        "formulas",
        ["system_type"],
        unique=False,
        schema="public",
    )


def downgrade() -> None:
    op.drop_index("ix_formulas_system_type", table_name="formulas", schema="public")
    op.drop_constraint(
        "ck_formulas_system_type",
        "formulas",
        type_="check",
        schema="public",
    )
    op.drop_column("formulas", "system_type", schema="public")
