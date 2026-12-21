"""Create customer-owned custom mix recipes.

Revision ID: e8b4c6217f30
Revises: d4f2a9c1e7b8
Create Date: 2026-12-19 12:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "e8b4c6217f30"
down_revision: Union[str, None] = "d4f2a9c1e7b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "customer_custom_mixes",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["customer_id"], ["public.users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        schema="public",
    )
    op.create_index(
        "ix_customer_custom_mixes_customer_id",
        "customer_custom_mixes",
        ["customer_id"],
        unique=False,
        schema="public",
    )
    op.create_table(
        "customer_custom_mix_lines",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("mix_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tinter_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tinter_code", sa.String(length=32), nullable=False),
        sa.Column("tinter_description", sa.String(length=160), nullable=False),
        sa.Column("unit", sa.String(length=12), nullable=False),
        sa.Column("ltr", sa.Numeric(8, 3), nullable=False),
        sa.Column("specific_gravity", sa.Numeric(8, 4), nullable=False),
        sa.Column("selling_price_per_liter", sa.Numeric(14, 2), nullable=False),
        sa.Column("weight_g", sa.Numeric(12, 4), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.CheckConstraint("weight_g > 0", name="ck_customer_custom_mix_lines_weight"),
        sa.CheckConstraint("specific_gravity > 0", name="ck_customer_custom_mix_lines_specific_gravity"),
        sa.CheckConstraint("ltr > 0", name="ck_customer_custom_mix_lines_ltr"),
        sa.CheckConstraint("selling_price_per_liter >= 0", name="ck_customer_custom_mix_lines_price"),
        sa.CheckConstraint("unit IN ('GLN', 'LTR')", name="ck_customer_custom_mix_lines_unit"),
        sa.ForeignKeyConstraint(
            ["mix_id"],
            ["public.customer_custom_mixes.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(["tinter_id"], ["public.tinters.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("mix_id", "tinter_id", name="uq_customer_custom_mix_lines_mix_tinter"),
        schema="public",
    )
    op.create_index(
        "ix_customer_custom_mix_lines_mix_id",
        "customer_custom_mix_lines",
        ["mix_id"],
        unique=False,
        schema="public",
    )


def downgrade() -> None:
    op.drop_index("ix_customer_custom_mix_lines_mix_id", table_name="customer_custom_mix_lines", schema="public")
    op.drop_table("customer_custom_mix_lines", schema="public")
    op.drop_index("ix_customer_custom_mixes_customer_id", table_name="customer_custom_mixes", schema="public")
    op.drop_table("customer_custom_mixes", schema="public")
