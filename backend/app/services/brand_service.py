import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError

from app.models.catalog import utc_now
from app.models.catalog_orm import BrandRecord, TinterRecord
from app.models.user import User
from app.repositories.user_repository import session_scope
from app.schemas.brand import BrandListResponse, BrandPublic, BrandWrite
from app.services.audit_service import audit_service

logger = logging.getLogger(__name__)


def _parse_uuid(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError):
        return None


def _to_brand_public(record: BrandRecord, tinter_count: int = 0) -> BrandPublic:
    return BrandPublic(
        id=str(record.id),
        name=record.name,
        status=record.status,  # type: ignore[arg-type]
        tinter_count=int(tinter_count),
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


class BrandService:
    def list_brands(
        self,
        *,
        search: str | None = None,
        status_filter: str | None = None,
        active_only: bool = False,
    ) -> BrandListResponse:
        with session_scope() as db:
            counts_subq = (
                select(
                    TinterRecord.brand_id,
                    func.count(TinterRecord.id).label("tinter_count"),
                )
                .group_by(TinterRecord.brand_id)
                .subquery()
            )
            stmt = (
                select(BrandRecord, func.coalesce(counts_subq.c.tinter_count, 0))
                .outerjoin(counts_subq, BrandRecord.id == counts_subq.c.brand_id)
                .order_by(BrandRecord.name.asc())
            )
            if active_only:
                stmt = stmt.where(BrandRecord.status == "active")
            elif status_filter and status_filter.strip().lower() in ("active", "inactive"):
                stmt = stmt.where(BrandRecord.status == status_filter.strip().lower())

            rows = db.execute(stmt).all()
            items = [_to_brand_public(record, count) for record, count in rows]

        if search and search.strip():
            needle = search.strip().lower()
            items = [item for item in items if needle in item.name.lower()]

        return BrandListResponse(items=items, total=len(items))

    def get_brand(self, brand_id: str) -> BrandPublic:
        parsed = _parse_uuid(brand_id)
        if parsed is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")
        with session_scope() as db:
            record = db.get(BrandRecord, parsed)
            if record is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")
            count = (
                db.scalar(
                    select(func.count(TinterRecord.id)).where(TinterRecord.brand_id == record.id)
                )
                or 0
            )
            return _to_brand_public(record, int(count))

    def get_brand_record_by_name(self, name: str) -> BrandPublic | None:
        needle = name.strip().upper()
        if not needle:
            return None
        with session_scope() as db:
            record = db.scalar(
                select(BrandRecord).where(func.upper(BrandRecord.name) == needle)
            )
            if record is None:
                return None
            return _to_brand_public(record, 0)

    def create_brand(self, payload: BrandWrite, actor: User) -> BrandPublic:
        now = utc_now()
        try:
            with session_scope() as db:
                existing = db.scalar(
                    select(BrandRecord).where(func.upper(BrandRecord.name) == payload.name)
                )
                if existing is not None:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=f"Brand '{payload.name}' already exists.",
                    )
                record = BrandRecord(
                    id=uuid.uuid4(),
                    name=payload.name,
                    status=payload.status,
                    created_at=now,
                    updated_at=now,
                )
                db.add(record)
                db.flush()
                result = _to_brand_public(record, 0)
        except HTTPException:
            raise
        except IntegrityError as exc:
            logger.warning("Duplicate brand creation blocked by DB constraint: %s", payload.name, exc_info=exc)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Brand '{payload.name}' already exists.",
            ) from exc

        audit_service.log(
            action="brand.created",
            module="brands",
            entity_type="brand",
            entity_id=result.id,
            entity_name=result.name,
            actor=actor,
            new_values={"name": result.name, "status": result.status},
        )
        return result

    def update_brand(self, brand_id: str, payload: BrandWrite, actor: User) -> BrandPublic:
        parsed = _parse_uuid(brand_id)
        if parsed is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")

        before: dict[str, str] = {}
        try:
            with session_scope() as db:
                record = db.get(BrandRecord, parsed)
                if record is None:
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")

                conflict = db.scalar(
                    select(BrandRecord).where(
                        func.upper(BrandRecord.name) == payload.name,
                        BrandRecord.id != record.id,
                    )
                )
                if conflict is not None:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=f"Brand '{payload.name}' already exists.",
                    )

                before = {"name": record.name, "status": record.status}
                name_changed = record.name != payload.name
                record.name = payload.name
                record.status = payload.status
                record.updated_at = utc_now()

                if name_changed:
                    db.execute(
                        update(TinterRecord)
                        .where(TinterRecord.brand_id == record.id)
                        .values(brand=payload.name)
                    )

                db.flush()
                count = (
                    db.scalar(
                        select(func.count(TinterRecord.id)).where(TinterRecord.brand_id == record.id)
                    )
                    or 0
                )
                result = _to_brand_public(record, int(count))
        except HTTPException:
            raise
        except IntegrityError as exc:
            logger.warning("Brand update blocked by DB constraint for %s", brand_id, exc_info=exc)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Brand '{payload.name}' conflicts with an existing brand or tinter code.",
            ) from exc

        audit_service.log(
            action="brand.updated",
            module="brands",
            entity_type="brand",
            entity_id=result.id,
            entity_name=result.name,
            actor=actor,
            previous_values=before,
            new_values={"name": result.name, "status": result.status},
        )
        return result

    def delete_brand(self, brand_id: str, actor: User) -> None:
        parsed = _parse_uuid(brand_id)
        if parsed is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")

        before: dict[str, str] = {}
        try:
            with session_scope() as db:
                record = db.get(BrandRecord, parsed)
                if record is None:
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")

                linked_count = int(
                    db.scalar(
                        select(func.count(TinterRecord.id)).where(TinterRecord.brand_id == record.id)
                    )
                    or 0
                )
                if linked_count > 0:
                    noun = "tinter" if linked_count == 1 else "tinters"
                    verb = "is" if linked_count == 1 else "are"
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            f"Cannot delete brand '{record.name}' because {linked_count} {noun} "
                            f"{verb} currently associated with it. Reassign or delete those tinters first."
                        ),
                    )

                before = {"name": record.name, "status": record.status}
                db.delete(record)
                db.flush()
        except HTTPException:
            raise
        except IntegrityError as exc:
            logger.warning("Brand deletion blocked by DB FK constraint for %s", brand_id, exc_info=exc)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "This brand is currently associated with one or more tinters and cannot be deleted. "
                    "Reassign or delete those tinters first."
                ),
            ) from exc

        audit_service.log(
            action="brand.deleted",
            module="brands",
            entity_type="brand",
            entity_id=brand_id,
            entity_name=before.get("name", brand_id),
            actor=actor,
            previous_values=before,
        )


brand_service = BrandService()
