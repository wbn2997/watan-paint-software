import uuid
from threading import Lock

from sqlalchemy import delete, func, select
from sqlalchemy.orm import selectinload

from app.models.catalog import ActivityEvent, Formula, FormulaLine, Tinter, utc_now
from app.models.catalog_orm import (
    ActivityEventRecord,
    BrandRecord,
    CustomerCustomMixLineRecord,
    CustomerFavorite,
    FormulaHistory,
    FormulaLineRecord,
    FormulaRecord,
    TinterRecord,
)
from app.repositories.user_repository import session_scope


def _uuid(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError):
        return None


def _as_float(value: object, default: float = 0.0) -> float:
    if value is None:
        return default
    return float(value)


def _tinter_from_record(record: TinterRecord) -> Tinter:
    description = (record.description or record.name or "").strip()
    price = _as_float(getattr(record, "price", None), _as_float(record.selling_rate))
    purchase_rate = _as_float(record.purchase_rate, price)
    selling_rate = _as_float(record.selling_rate, price)
    return Tinter(
        id=str(record.id),
        code=record.code,
        description=description,
        unit=record.unit,
        system_type=getattr(record, "system_type", None),  # type: ignore[arg-type]
        ltr=_as_float(getattr(record, "ltr", None), 1.0),
        specific_gravity=_as_float(record.specific_gravity),
        price=price,
        purchase_rate=purchase_rate,
        selling_rate=selling_rate,
        brand=record.brand,
        brand_id=str(record.brand_id) if getattr(record, "brand_id", None) is not None else None,
        category=record.category,
        status=record.status,  # type: ignore[arg-type]
        is_demo=record.is_demo,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def _formula_from_record(record: FormulaRecord) -> Formula:
    return Formula(
        id=str(record.id),
        family_id=str(record.family_id),
        name=record.name,
        car_brand=record.car_brand,
        color_name=record.color_name,
        color_code=record.color_code,
        system_type=getattr(record, "system_type", None),  # type: ignore[arg-type]
        color_description=record.color_description,
        color_hex=record.color_hex,
        version=record.version,
        version_date=record.version_date,
        base_volume=record.base_volume,
        discount_percent=float(getattr(record, "discount_percent", 0.0) or 0.0),
        status=record.status,  # type: ignore[arg-type]
        created_by=record.created_by,
        is_demo=record.is_demo,
        created_at=record.created_at,
        updated_at=record.updated_at,
        lines=[
            FormulaLine(tinter_id=str(line.tinter_id), weight_g=line.weight_g)
            for line in record.lines
        ],
    )


class CatalogRepository:
    """PostgreSQL-backed catalogue store.

    The catalogue is never auto-seeded: only records created through the API (or an explicit
    import) are stored and returned.
    """

    def __init__(self) -> None:
        self._events: list[ActivityEvent] = []
        self._lock = Lock()
        self._events_persisted: bool | None = None

    def reset(self) -> None:
        """Test helper: wipes all catalogue tables. Never call against production data."""
        with session_scope() as db:
            db.execute(delete(CustomerFavorite))
            db.execute(delete(FormulaHistory))
            db.execute(delete(FormulaLineRecord))
            db.execute(delete(FormulaRecord))
            db.execute(delete(TinterRecord))
            if self._events_table_ready():
                db.execute(delete(ActivityEventRecord))
        with self._lock:
            self._events.clear()

    def list_tinters(self) -> list[Tinter]:
        with session_scope() as db:
            records = db.scalars(select(TinterRecord)).all()
            return [_tinter_from_record(record) for record in records]

    def get_tinter(self, tinter_id: str) -> Tinter | None:
        parsed = _uuid(tinter_id)
        if parsed is None:
            return None
        with session_scope() as db:
            record = db.get(TinterRecord, parsed)
            return _tinter_from_record(record) if record is not None else None

    def get_tinter_by_code(self, code: str) -> Tinter | None:
        needle = code.strip().upper()
        with session_scope() as db:
            record = db.scalar(select(TinterRecord).where(TinterRecord.code == needle))
            return _tinter_from_record(record) if record is not None else None

    def get_tinter_by_key(
        self,
        *,
        brand: str,
        system_type: str | None,
        code: str,
    ) -> Tinter | None:
        needle_brand = brand.strip().upper()
        needle_code = code.strip().upper()
        with session_scope() as db:
            query = select(TinterRecord).where(
                func.upper(TinterRecord.brand) == needle_brand,
                TinterRecord.code == needle_code,
            )
            if system_type is None:
                query = query.where(TinterRecord.system_type.is_(None))
            else:
                query = query.where(TinterRecord.system_type == system_type.strip().upper())
            record = db.scalar(query)
            return _tinter_from_record(record) if record is not None else None

    def _resolve_brand_uuid(self, db, tinter: Tinter) -> uuid.UUID:
        parsed_brand = _uuid(tinter.brand_id) if tinter.brand_id else None
        if parsed_brand is not None:
            return parsed_brand
        brand_name = (tinter.brand or "WATAN").strip().upper()
        brand_record = db.scalar(
            select(BrandRecord).where(func.upper(BrandRecord.name) == brand_name)
        )
        if brand_record is None:
            raise ValueError(f"Brand '{brand_name}' does not exist in Brand Master.")
        tinter.brand_id = str(brand_record.id)
        tinter.brand = brand_record.name
        return brand_record.id

    def save_tinter(self, tinter: Tinter) -> Tinter:
        tinter.updated_at = utc_now()
        parsed = _uuid(tinter.id) or uuid.uuid4()
        tinter.id = str(parsed)
        with session_scope() as db:
            brand_uuid = self._resolve_brand_uuid(db, tinter)
            record = db.get(TinterRecord, parsed)
            if record is None:
                record = TinterRecord(id=parsed)
                db.add(record)
            record.code = tinter.code
            record.name = tinter.description[:160]
            record.brand = tinter.brand or "WATAN"
            record.brand_id = brand_uuid
            record.category = tinter.category or "Solid"
            record.unit = tinter.unit
            record.system_type = tinter.system_type
            record.ltr = tinter.ltr
            record.specific_gravity = tinter.specific_gravity
            record.price = tinter.price
            record.purchase_rate = tinter.purchase_rate
            record.selling_rate = tinter.selling_rate
            record.description = tinter.description
            record.status = tinter.status
            record.is_demo = tinter.is_demo
            record.created_at = tinter.created_at
            record.updated_at = tinter.updated_at
        return tinter

    def bulk_upsert_tinters(self, tinters: list[Tinter]) -> None:
        """Atomically insert new tinters and update existing tinters in place, preserving UUIDs."""
        if not tinters:
            return
        now = utc_now()
        with session_scope() as db:
            for tinter in tinters:
                tinter.updated_at = now
                parsed = _uuid(tinter.id) or uuid.uuid4()
                tinter.id = str(parsed)
                brand_uuid = self._resolve_brand_uuid(db, tinter)
                record = db.get(TinterRecord, parsed)
                if record is None:
                    record = TinterRecord(id=parsed, created_at=tinter.created_at)
                    db.add(record)
                record.code = tinter.code
                record.name = tinter.description[:160]
                record.brand = tinter.brand or "WATAN"
                record.brand_id = brand_uuid
                record.category = tinter.category or "Solid"
                record.unit = tinter.unit
                record.system_type = tinter.system_type
                record.ltr = tinter.ltr
                record.specific_gravity = tinter.specific_gravity
                record.price = tinter.price
                record.purchase_rate = tinter.purchase_rate
                record.selling_rate = tinter.selling_rate
                record.description = tinter.description
                record.status = tinter.status
                record.is_demo = tinter.is_demo
                record.updated_at = now

    def get_tinter_reference_counts(self, tinter_id: str) -> tuple[int, int]:
        """Return (admin_formula_line_count, customer_custom_mix_line_count) referencing this tinter."""
        parsed = _uuid(tinter_id)
        if parsed is None:
            return (0, 0)
        with session_scope() as db:
            formula_refs = int(
                db.scalar(
                    select(func.count(FormulaLineRecord.id)).where(
                        FormulaLineRecord.tinter_id == parsed
                    )
                )
                or 0
            )
            custom_mix_refs = int(
                db.scalar(
                    select(func.count(CustomerCustomMixLineRecord.id)).where(
                        CustomerCustomMixLineRecord.tinter_id == parsed
                    )
                )
                or 0
            )
            return (formula_refs, custom_mix_refs)

    def delete_tinter(self, tinter_id: str) -> None:
        parsed = _uuid(tinter_id)
        if parsed is None:
            return
        with session_scope() as db:
            record = db.get(TinterRecord, parsed)
            if record is not None:
                db.delete(record)

    def list_formulas(self) -> list[Formula]:
        with session_scope() as db:
            records = db.scalars(select(FormulaRecord).options(selectinload(FormulaRecord.lines))).all()
            return [_formula_from_record(record) for record in records]

    def get_formula(self, formula_id: str) -> Formula | None:
        parsed = _uuid(formula_id)
        if parsed is None:
            return None
        with session_scope() as db:
            record = db.scalar(
                select(FormulaRecord)
                .options(selectinload(FormulaRecord.lines))
                .where(FormulaRecord.id == parsed)
            )
            return _formula_from_record(record) if record is not None else None

    def save_formula(self, formula: Formula) -> Formula:
        formula.updated_at = utc_now()
        parsed = _uuid(formula.id) or uuid.uuid4()
        formula.id = str(parsed)
        with session_scope() as db:
            record = db.scalar(
                select(FormulaRecord)
                .options(selectinload(FormulaRecord.lines))
                .where(FormulaRecord.id == parsed)
            )
            if record is None:
                self._insert_formula(db, formula)
            else:
                record.family_id = uuid.UUID(formula.family_id)
                record.name = formula.name
                record.car_brand = formula.car_brand
                record.color_name = formula.color_name
                record.color_code = formula.color_code
                record.system_type = formula.system_type
                record.color_description = formula.color_description
                record.color_hex = formula.color_hex
                record.version = formula.version
                record.version_date = formula.version_date
                record.base_volume = formula.base_volume
                record.discount_percent = float(formula.discount_percent or 0.0)
                record.status = formula.status
                record.created_by = formula.created_by
                record.is_demo = formula.is_demo
                record.updated_at = formula.updated_at
                record.lines.clear()
                db.flush()
                for index, line in enumerate(formula.lines):
                    record.lines.append(
                        FormulaLineRecord(
                            tinter_id=uuid.UUID(line.tinter_id),
                            weight_g=line.weight_g,
                            position=index,
                        )
                    )
        return formula

    def delete_formula(self, formula_id: str) -> None:
        parsed = _uuid(formula_id)
        if parsed is None:
            return
        with session_scope() as db:
            record = db.get(FormulaRecord, parsed)
            if record is not None:
                db.delete(record)

    def _events_table_ready(self) -> bool:
        """True when the activity_events migration has been applied."""
        if self._events_persisted is None:
            from sqlalchemy import inspect

            with session_scope() as db:
                self._events_persisted = inspect(db.get_bind()).has_table("activity_events", schema="public")
        return self._events_persisted

    def add_event(self, event: ActivityEvent) -> ActivityEvent:
        if self._events_table_ready():
            with session_scope() as db:
                db.add(
                    ActivityEventRecord(
                        id=uuid.UUID(event.id),
                        event_type=event.event_type,
                        label=event.label[:200],
                        actor_role=event.actor_role,
                        created_at=event.created_at,
                    )
                )
            return event
        with self._lock:
            self._events.append(event)
        return event

    def list_events(self) -> list[ActivityEvent]:
        if self._events_table_ready():
            with session_scope() as db:
                records = db.scalars(
                    select(ActivityEventRecord).order_by(ActivityEventRecord.created_at.desc())
                ).all()
                return [
                    ActivityEvent(
                        event_type=record.event_type,
                        label=record.label,
                        actor_role=record.actor_role,
                        is_demo=False,
                        id=str(record.id),
                        created_at=record.created_at,
                    )
                    for record in records
                ]
        return sorted(self._events, key=lambda event: event.created_at, reverse=True)

    def _insert_formula(self, db, formula: Formula) -> None:
        record = FormulaRecord(
            id=uuid.UUID(formula.id),
            family_id=uuid.UUID(formula.family_id),
            name=formula.name,
            car_brand=formula.car_brand,
            color_name=formula.color_name,
            color_code=formula.color_code,
            system_type=formula.system_type,
            color_description=formula.color_description,
            color_hex=formula.color_hex,
            version=formula.version,
            version_date=formula.version_date,
            base_volume=formula.base_volume,
            discount_percent=float(formula.discount_percent or 0.0),
            status=formula.status,
            created_by=formula.created_by,
            is_demo=formula.is_demo,
            created_at=formula.created_at,
            updated_at=formula.updated_at,
        )
        db.add(record)
        db.flush()
        for index, line in enumerate(formula.lines):
            db.add(
                FormulaLineRecord(
                    formula_id=record.id,
                    tinter_id=uuid.UUID(line.tinter_id),
                    weight_g=line.weight_g,
                    position=index,
                )
            )


catalog_repository = CatalogRepository()
