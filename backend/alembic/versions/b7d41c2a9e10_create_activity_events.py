"""create_activity_events

Persist portal usage events (formula searches, downloads, catalogue updates) so dashboard
statistics survive API restarts. Additive only: no existing table is changed.

Revision ID: b7d41c2a9e10
Revises: 621e88978c07
Create Date: 2026-12-18 21:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b7d41c2a9e10'
down_revision: Union[str, None] = '621e88978c07'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'activity_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('event_type', sa.String(length=40), nullable=False),
        sa.Column('label', sa.String(length=200), nullable=False),
        sa.Column('actor_role', sa.String(length=20), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        schema='public',
    )
    op.create_index('ix_activity_events_event_type', 'activity_events', ['event_type'], unique=False, schema='public')
    op.create_index('ix_activity_events_created_at', 'activity_events', ['created_at'], unique=False, schema='public')


def downgrade() -> None:
    op.drop_index('ix_activity_events_created_at', table_name='activity_events', schema='public')
    op.drop_index('ix_activity_events_event_type', table_name='activity_events', schema='public')
    op.drop_table('activity_events', schema='public')
