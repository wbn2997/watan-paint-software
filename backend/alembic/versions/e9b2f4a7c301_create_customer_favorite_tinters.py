"""Create public.customer_favorite_tinters table for customer Saved Tinters.

Revision ID: e9b2f4a7c301
Revises: d7a1e5c3b812
Create Date: 2026-12-21 16:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "e9b2f4a7c301"
down_revision: Union[str, None] = "d7a1e5c3b812"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "customer_favorite_tinters",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "customer_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("public.users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "tinter_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("public.tinters.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint(
            "customer_id",
            "tinter_id",
            name="uq_customer_favorite_tinters_customer_tinter",
        ),
        schema="public",
    )
    op.create_index(
        "ix_customer_favorite_tinters_customer_id",
        "customer_favorite_tinters",
        ["customer_id"],
        schema="public",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_customer_favorite_tinters_customer_id",
        table_name="customer_favorite_tinters",
        schema="public",
    )
    op.drop_table("customer_favorite_tinters", schema="public")
