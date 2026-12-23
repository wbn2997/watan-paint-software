"""Allow deleting tinters not used in official formulas while preserving customer custom mix snapshots.

Revision ID: c3f1a9e7b204
Revises: b2e9c4f8a105
Create Date: 2026-12-23 11:30:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "c3f1a9e7b204"
down_revision: str | None = "b2e9c4f8a105"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "customer_custom_mix_lines",
        "tinter_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
        schema="public",
    )
    op.drop_constraint(
        "customer_custom_mix_lines_tinter_id_fkey",
        "customer_custom_mix_lines",
        schema="public",
        type_="foreignkey",
    )
    op.create_foreign_key(
        "customer_custom_mix_lines_tinter_id_fkey",
        "customer_custom_mix_lines",
        "tinters",
        ["tinter_id"],
        ["id"],
        source_schema="public",
        referent_schema="public",
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        "customer_custom_mix_lines_tinter_id_fkey",
        "customer_custom_mix_lines",
        schema="public",
        type_="foreignkey",
    )
    op.create_foreign_key(
        "customer_custom_mix_lines_tinter_id_fkey",
        "customer_custom_mix_lines",
        "tinters",
        ["tinter_id"],
        ["id"],
        source_schema="public",
        referent_schema="public",
        ondelete="RESTRICT",
    )
    op.alter_column(
        "customer_custom_mix_lines",
        "tinter_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
        schema="public",
    )
