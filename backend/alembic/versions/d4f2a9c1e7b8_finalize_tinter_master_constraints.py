"""Finalize Tinter Master required-field constraints

Revision ID: d4f2a9c1e7b8
Revises: c3e81a4b7d20
Create Date: 2026-12-18 21:50:55.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = "d4f2a9c1e7b8"
down_revision: Union[str, None] = "c3e81a4b7d20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE public.tinters
        SET
            code = btrim(code),
            description = LEFT(
                CASE
                    WHEN description IS NULL OR btrim(description) = '' THEN name
                    ELSE btrim(description)
                END,
                160
            )
        WHERE code IS DISTINCT FROM btrim(code)
           OR description IS NULL
           OR btrim(description) = ''
           OR description IS DISTINCT FROM btrim(description)
        """
    )
    op.create_check_constraint(
        "ck_tinters_code_not_blank",
        "tinters",
        "btrim(code) <> ''",
        schema="public",
    )
    op.create_check_constraint(
        "ck_tinters_description_not_blank",
        "tinters",
        "btrim(description) <> ''",
        schema="public",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_tinters_description_not_blank",
        "tinters",
        schema="public",
        type_="check",
    )
    op.drop_constraint(
        "ck_tinters_code_not_blank",
        "tinters",
        schema="public",
        type_="check",
    )
