"""Replace global uq_tinters_code with composite unique constraint (brand, system_type, code).

Allows preserving original manufacturer tinter codes (e.g. 100, 244, 317) across
different brands (NUMIX, NCR, WATAN) and paint systems (1K, 2K) without modifying
or deleting any existing tinter or formula records.

Revision ID: b9e3f7a2c418
Revises: a2b8d4f6c309
Create Date: 2026-12-21 13:58:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = "b9e3f7a2c418"
down_revision: Union[str, None] = "a2b8d4f6c309"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint("uq_tinters_code", "tinters", type_="unique", schema="public")
    op.create_unique_constraint(
        "uq_tinters_brand_system_type_code",
        "tinters",
        ["brand", "system_type", "code"],
        schema="public",
    )
    op.create_index("ix_tinters_code", "tinters", ["code"], unique=False, schema="public")


def downgrade() -> None:
    op.drop_index("ix_tinters_code", table_name="tinters", schema="public")
    op.drop_constraint(
        "uq_tinters_brand_system_type_code",
        "tinters",
        type_="unique",
        schema="public",
    )
    op.create_unique_constraint("uq_tinters_code", "tinters", ["code"], schema="public")
