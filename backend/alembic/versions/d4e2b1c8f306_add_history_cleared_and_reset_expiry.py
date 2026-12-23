"""Add hidden_from_history on customer_custom_mixes and reset_token_expires_at on users.

Revision ID: d4e2b1c8f306
Revises: c3f1a9e7b204
Create Date: 2026-12-23 12:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d4e2b1c8f306"
down_revision: str | None = "c3f1a9e7b204"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "customer_custom_mixes",
        sa.Column(
            "hidden_from_history",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        schema="public",
    )
    op.add_column(
        "users",
        sa.Column("reset_token_expires_at", sa.DateTime(timezone=True), nullable=True),
        schema="public",
    )


def downgrade() -> None:
    op.drop_column("users", "reset_token_expires_at", schema="public")
    op.drop_column("customer_custom_mixes", "hidden_from_history", schema="public")
