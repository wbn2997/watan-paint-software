import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class BrandRecord(Base):
    __tablename__ = "brands"
    __table_args__ = (
        UniqueConstraint("name", name="uq_brands_name"),
        CheckConstraint("status IN ('active', 'inactive')", name="ck_brands_status"),
        Index("ix_brands_status", "status"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    tinters: Mapped[list["TinterRecord"]] = relationship(back_populates="brand_record")


class TinterRecord(Base):
    __tablename__ = "tinters"
    __table_args__ = (
        UniqueConstraint("brand", "system_type", "code", name="uq_tinters_brand_system_type_code"),
        CheckConstraint("status IN ('active', 'inactive')", name="ck_tinters_status"),
        CheckConstraint("specific_gravity > 0", name="ck_tinters_specific_gravity"),
        CheckConstraint("unit IN ('GLN', 'LTR')", name="ck_tinters_unit"),
        CheckConstraint("ltr > 0", name="ck_tinters_ltr"),
        CheckConstraint("price >= 0", name="ck_tinters_price"),
        CheckConstraint(
            "system_type IS NULL OR system_type IN ('1K', '2K')",
            name="ck_tinters_system_type",
        ),
        Index("ix_tinters_code", "code"),
        Index("ix_tinters_brand", "brand"),
        Index("ix_tinters_brand_id", "brand_id"),
        Index("ix_tinters_status", "status"),
        Index("ix_tinters_unit", "unit"),
        Index("ix_tinters_system_type", "system_type"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    brand_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.brands.id", ondelete="RESTRICT"),
        nullable=False,
    )
    brand: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    unit: Mapped[str] = mapped_column(String(12), nullable=False)
    system_type: Mapped[str | None] = mapped_column(String(8), nullable=True)
    ltr: Mapped[float] = mapped_column(Numeric(8, 3), nullable=False)
    specific_gravity: Mapped[float] = mapped_column(Numeric(8, 4), nullable=False)
    price: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    purchase_rate: Mapped[float] = mapped_column(Float, nullable=False)
    selling_rate: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    brand_record: Mapped[BrandRecord] = relationship(back_populates="tinters")


class FormulaRecord(Base):
    __tablename__ = "formulas"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_formulas_status"),
        CheckConstraint("base_volume > 0", name="ck_formulas_base_volume"),
        CheckConstraint(
            "discount_percent >= 0 AND discount_percent <= 100",
            name="ck_formulas_discount_percent",
        ),
        CheckConstraint(
            "system_type IS NULL OR system_type IN ('1K', '2K')",
            name="ck_formulas_system_type",
        ),
        Index("ix_formulas_family_id", "family_id"),
        Index("ix_formulas_car_brand", "car_brand"),
        Index("ix_formulas_color_code", "color_code"),
        Index("ix_formulas_status", "status"),
        Index("ix_formulas_system_type", "system_type"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    family_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    car_brand: Mapped[str] = mapped_column(String(80), nullable=False)
    color_name: Mapped[str] = mapped_column(String(80), nullable=False)
    color_code: Mapped[str] = mapped_column(String(40), nullable=False)
    system_type: Mapped[str | None] = mapped_column(String(8), nullable=True)
    color_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    color_hex: Mapped[str] = mapped_column(String(7), nullable=False, default="#3DDC55")
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    version_date: Mapped[str] = mapped_column(String(20), nullable=False)
    base_volume: Mapped[float] = mapped_column(Float, nullable=False)
    discount_percent: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    created_by: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    lines: Mapped[list["FormulaLineRecord"]] = relationship(
        back_populates="formula",
        cascade="all, delete-orphan",
        order_by="FormulaLineRecord.position",
    )


class FormulaLineRecord(Base):
    __tablename__ = "formula_lines"
    __table_args__ = (
        UniqueConstraint("formula_id", "tinter_id", name="uq_formula_lines_formula_tinter"),
        CheckConstraint("weight_g > 0", name="ck_formula_lines_weight"),
        Index("ix_formula_lines_formula_id", "formula_id"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    formula_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.formulas.id", ondelete="CASCADE"),
        nullable=False,
    )
    tinter_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.tinters.id", ondelete="RESTRICT"),
        nullable=False,
    )
    weight_g: Mapped[float] = mapped_column(Float, nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    formula: Mapped[FormulaRecord] = relationship(back_populates="lines")


class CustomerFavorite(Base):
    __tablename__ = "customer_favorites"
    __table_args__ = (
        UniqueConstraint("customer_id", "formula_id", name="uq_customer_favorites_customer_formula"),
        Index("ix_customer_favorites_customer_id", "customer_id"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.users.id", ondelete="CASCADE"),
        nullable=False,
    )
    formula_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.formulas.id", ondelete="CASCADE"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class CustomerFavoriteTinter(Base):
    __tablename__ = "customer_favorite_tinters"
    __table_args__ = (
        UniqueConstraint("customer_id", "tinter_id", name="uq_customer_favorite_tinters_customer_tinter"),
        Index("ix_customer_favorite_tinters_customer_id", "customer_id"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.users.id", ondelete="CASCADE"),
        nullable=False,
    )
    tinter_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.tinters.id", ondelete="CASCADE"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class FormulaHistory(Base):
    __tablename__ = "formula_history"
    __table_args__ = (
        Index("ix_formula_history_customer_id", "customer_id"),
        Index("ix_formula_history_viewed_at", "viewed_at"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.users.id", ondelete="CASCADE"),
        nullable=False,
    )
    formula_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.formulas.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_volume: Mapped[float] = mapped_column(Float, nullable=False)
    viewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class CustomerCustomMixRecord(Base):
    __tablename__ = "customer_custom_mixes"
    __table_args__ = (
        Index("ix_customer_custom_mixes_customer_id", "customer_id"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.users.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False, default="Custom mix")
    is_favorite: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    hidden_from_history: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    lines: Mapped[list["CustomerCustomMixLineRecord"]] = relationship(
        back_populates="mix",
        cascade="all, delete-orphan",
        order_by="CustomerCustomMixLineRecord.position",
    )


class CustomerCustomMixLineRecord(Base):
    __tablename__ = "customer_custom_mix_lines"
    __table_args__ = (
        UniqueConstraint("mix_id", "tinter_id", name="uq_customer_custom_mix_lines_mix_tinter"),
        CheckConstraint("weight_g > 0", name="ck_customer_custom_mix_lines_weight"),
        CheckConstraint("specific_gravity > 0", name="ck_customer_custom_mix_lines_specific_gravity"),
        CheckConstraint("ltr > 0", name="ck_customer_custom_mix_lines_ltr"),
        CheckConstraint("selling_price_per_liter >= 0", name="ck_customer_custom_mix_lines_price"),
        CheckConstraint("unit IN ('GLN', 'LTR')", name="ck_customer_custom_mix_lines_unit"),
        CheckConstraint(
            "system_type IS NULL OR system_type IN ('1K', '2K')",
            name="ck_customer_custom_mix_lines_system_type",
        ),
        Index("ix_customer_custom_mix_lines_mix_id", "mix_id"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    mix_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.customer_custom_mixes.id", ondelete="CASCADE"),
        nullable=False,
    )
    tinter_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("public.tinters.id", ondelete="SET NULL"),
        nullable=True,
    )
    tinter_code: Mapped[str] = mapped_column(String(32), nullable=False)
    tinter_description: Mapped[str] = mapped_column(String(160), nullable=False)
    system_type: Mapped[str | None] = mapped_column(String(8), nullable=True)
    unit: Mapped[str] = mapped_column(String(12), nullable=False)
    ltr: Mapped[float] = mapped_column(Numeric(8, 3), nullable=False)
    specific_gravity: Mapped[float] = mapped_column(Numeric(8, 4), nullable=False)
    selling_price_per_liter: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False)
    weight_g: Mapped[float] = mapped_column(Numeric(12, 4), nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    mix: Mapped[CustomerCustomMixRecord] = relationship(back_populates="lines")


class ActivityEventRecord(Base):
    """Persistent portal usage events (searches, downloads, catalogue updates)."""

    __tablename__ = "activity_events"
    __table_args__ = (
        Index("ix_activity_events_event_type", "event_type"),
        Index("ix_activity_events_created_at", "created_at"),
        {"schema": "public"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)
    label: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    actor_role: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
