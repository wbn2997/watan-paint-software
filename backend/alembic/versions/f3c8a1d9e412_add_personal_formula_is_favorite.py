"""Add is_favorite column to public.customer_custom_mixes for saving personal formulas.

Revision ID: f3c8a1d9e412
Revises: e9b2f4a7c301
Create Date: 2026-12-21 16:36:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f3c8a1d9e412"
down_revision: Union[str, None] = "e9b2f4a7c301"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "customer_custom_mixes",
        sa.Column("is_favorite", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        schema="public",
    )


def downgrade() -> None:
    op.drop_column("customer_custom_mixes", "is_favorite", schema="public")
