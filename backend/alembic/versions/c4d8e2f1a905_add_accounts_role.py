"""Add 'accounts' role to public.roles and update ck_roles_name check constraint.

Preserves all existing roles (admin, sales, customer) and all user accounts.

Revision ID: c4d8e2f1a905
Revises: b9e3f7a2c418
Create Date: 2026-12-21 15:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c4d8e2f1a905"
down_revision: Union[str, None] = "b9e3f7a2c418"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint("ck_roles_name", "roles", type_="check", schema="public")
    op.create_check_constraint(
        "ck_roles_name",
        "roles",
        "name IN ('admin', 'accounts', 'sales', 'customer')",
        schema="public",
    )
    op.execute(
        sa.text(
            "INSERT INTO public.roles (id, name, description) "
            "VALUES (gen_random_uuid(), 'accounts', 'Read-only accounts staff') "
            "ON CONFLICT (name) DO NOTHING"
        )
    )


def downgrade() -> None:
    op.execute(sa.text("DELETE FROM public.roles WHERE name = 'accounts'"))
    op.drop_constraint("ck_roles_name", "roles", type_="check", schema="public")
    op.create_check_constraint(
        "ck_roles_name",
        "roles",
        "name IN ('admin', 'sales', 'customer')",
        schema="public",
    )
