"""Add 1K/2K system_type to tinters and custom mix line snapshots.

Preserves all existing tinter records with system_type = NULL so existing records
are never assigned an arbitrary paint system and can be explicitly classified.

Revision ID: f1a9c3e5b201
Revises: e8b4c6217f30
Create Date: 2026-12-21 12:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f1a9c3e5b201"
down_revision: Union[str, None] = "e8b4c6217f30"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tinters",
        sa.Column("system_type", sa.String(length=8), nullable=True),
        schema="public",
    )
    op.create_check_constraint(
        "ck_tinters_system_type",
        "tinters",
        "system_type IS NULL OR system_type IN ('1K', '2K')",
        schema="public",
    )
    op.create_index(
        "ix_tinters_system_type",
        "tinters",
        ["system_type"],
        unique=False,
        schema="public",
    )

    op.add_column(
        "customer_custom_mix_lines",
        sa.Column("system_type", sa.String(length=8), nullable=True),
        schema="public",
    )
    op.create_check_constraint(
        "ck_customer_custom_mix_lines_system_type",
        "customer_custom_mix_lines",
        "system_type IS NULL OR system_type IN ('1K', '2K')",
        schema="public",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_customer_custom_mix_lines_system_type",
        "customer_custom_mix_lines",
        type_="check",
        schema="public",
    )
    op.drop_column("customer_custom_mix_lines", "system_type", schema="public")

    op.drop_index("ix_tinters_system_type", table_name="tinters", schema="public")
    op.drop_constraint(
        "ck_tinters_system_type",
        "tinters",
        type_="check",
        schema="public",
    )
    op.drop_column("tinters", "system_type", schema="public")
