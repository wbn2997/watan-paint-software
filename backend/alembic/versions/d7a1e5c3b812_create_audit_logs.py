"""Create append-only public.audit_logs table for WATAN Audit Trail.

Revision ID: d7a1e5c3b812
Revises: c4d8e2f1a905
Create Date: 2026-12-21 15:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "d7a1e5c3b812"
down_revision: Union[str, None] = "c4d8e2f1a905"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "actor_user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("public.users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("actor_name", sa.String(length=120), nullable=False, server_default="System"),
        sa.Column("actor_role", sa.String(length=24), nullable=False, server_default="system"),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("module", sa.String(length=32), nullable=False),
        sa.Column("entity_type", sa.String(length=40), nullable=False, server_default=""),
        sa.Column("entity_id", sa.String(length=64), nullable=True),
        sa.Column("entity_name", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("previous_values", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("new_values", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("result", sa.String(length=16), nullable=False, server_default="success"),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("request_id", sa.String(length=64), nullable=True),
        sa.Column("metadata_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("result IN ('success', 'failure')", name="ck_audit_logs_result"),
        schema="public",
    )
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], schema="public")
    op.create_index("ix_audit_logs_module", "audit_logs", ["module"], schema="public")
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"], schema="public")
    op.create_index("ix_audit_logs_actor_user_id", "audit_logs", ["actor_user_id"], schema="public")
    op.create_index("ix_audit_logs_actor_role", "audit_logs", ["actor_role"], schema="public")
    op.create_index("ix_audit_logs_result", "audit_logs", ["result"], schema="public")
    op.create_index("ix_audit_logs_entity_id", "audit_logs", ["entity_id"], schema="public")
    op.create_index("ix_audit_logs_request_id", "audit_logs", ["request_id"], schema="public")


def downgrade() -> None:
    op.drop_index("ix_audit_logs_request_id", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_entity_id", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_result", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_actor_role", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_actor_user_id", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_action", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_module", table_name="audit_logs", schema="public")
    op.drop_index("ix_audit_logs_created_at", table_name="audit_logs", schema="public")
    op.drop_table("audit_logs", schema="public")
