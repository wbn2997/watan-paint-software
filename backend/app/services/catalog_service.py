import csv
import io
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError

from app.models.catalog import ActivityEvent, Formula, FormulaLine, Tinter
from app.models.user import User
from app.repositories.catalog_repository import CatalogRepository, catalog_repository
from app.repositories.user_repository import UserRepository, user_repository
from app.schemas.catalog import (
    AnalyticsResponse,
    CustomerTinterListResponse,
    CustomerTinterPublic,
    DashboardResponse,
    FormulaCosting,
    FormulaLinePublic,
    FormulaListResponse,
    FormulaPublic,
    FormulaWrite,
    TinterImportFieldChange,
    TinterImportResult,
    TinterImportRowPreview,
    TinterListResponse,
    TinterPublic,
    TinterWrite,
)
from app.services.audit_service import audit_service
from app.services.brand_service import brand_service
from app.services.catalog_calculations import clone_lines, compute_formula_totals, formula_name
from app.services.customer_service import to_customer_public

logger = logging.getLogger(__name__)

TINTER_IN_USE_DETAIL = (
    "This tinter is currently used in one or more formulas and cannot be deleted. "
    "Remove it from the associated formulas first."
)


def _tinter_snapshot(tinter: Tinter) -> dict:
    return {
        "code": tinter.code,
        "description": tinter.description,
        "brand": tinter.brand,
        "system_type": tinter.system_type,
        "unit": tinter.unit,
        "ltr": tinter.ltr,
        "specific_gravity": tinter.specific_gravity,
        "price": tinter.price,
        "status": tinter.status,
    }


def _formula_snapshot(formula: Formula) -> dict:
    return {
        "name": formula.name,
        "car_brand": formula.car_brand,
        "color_name": formula.color_name,
        "color_code": formula.color_code,
        "system_type": formula.system_type,
        "version": formula.version,
        "version_date": formula.version_date,
        "base_volume": formula.base_volume,
        "discount_percent": formula.discount_percent,
        "status": formula.status,
        "tinter_count": len(formula.lines),
    }

CAN_VIEW_COSTING = {"admin", "accounts"}
TINTER_CSV_FIELDS = [
    "code",
    "description",
    "brand",
    "system_type",
    "unit",
    "ltr",
    "specific_gravity",
    "price",
    "status",
]


def ensure_compatible_system_types(tinters: list[Tinter]) -> None:
    """Prevent mixing incompatible 1K and 2K tinters in the same formula or custom mix."""
    classified = {item.system_type for item in tinters if item.system_type in ("1K", "2K")}
    if len(classified) > 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Incompatible paint systems: 1K and 2K tinters cannot be mixed in the same formula.",
        )


def resolve_formula_system_type(
    tinters: list[Tinter],
    requested: str | None = None,
    fallback: str | None = None,
) -> str | None:
    """Resolve and validate formula system_type strictly from selected tinters and explicit value.

    Never infers system_type from formula name or color code.
    """
    ensure_compatible_system_types(tinters)
    classified = {item.system_type for item in tinters if item.system_type in ("1K", "2K")}
    tinter_type = next(iter(classified)) if len(classified) == 1 else None
    if tinter_type and requested and requested != tinter_type:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Formula system type ({requested}) does not match selected {tinter_type} tinters.",
        )
    return tinter_type or requested or fallback


def can_view_costing(user: User) -> bool:
    return user.role in CAN_VIEW_COSTING


def to_tinter_public(tinter: Tinter, user: User) -> TinterPublic:
    show_cost = can_view_costing(user)
    staff = user.role in {"admin", "accounts", "sales"}
    return TinterPublic(
        id=tinter.id,
        code=tinter.code,
        description=tinter.description,
        name=tinter.description,
        system_type=tinter.system_type,
        needs_classification=tinter.system_type is None,
        unit=tinter.unit,
        ltr=tinter.ltr,
        specific_gravity=tinter.specific_gravity,
        price=tinter.price if staff else None,
        purchase_rate=tinter.purchase_rate if show_cost else None,
        selling_rate=tinter.selling_rate if staff else None,
        brand=tinter.brand,
        brand_id=tinter.brand_id,
        category=tinter.category,
        status=tinter.status,
        is_demo=tinter.is_demo,
        created_at=tinter.created_at,
        updated_at=tinter.updated_at,
    )


class CatalogService:
    def __init__(
        self,
        repository: CatalogRepository,
        users: UserRepository,
    ) -> None:
        self.repository = repository
        self.users = users

    def _tinters_by_id(self) -> dict[str, Tinter]:
        return {tinter.id: tinter for tinter in self.repository.list_tinters()}

    def _record(self, event_type: str, label: str, user: User, is_demo: bool = False) -> None:
        self.repository.add_event(
            ActivityEvent(
                event_type=event_type,
                label=label,
                actor_role=user.role,
                is_demo=is_demo,
            )
        )

    def list_tinters(
        self,
        user: User,
        *,
        search: str | None,
        brand: str | None = None,
        category: str | None = None,
        unit: str | None = None,
        system_type: str | None = None,
        status_filter: str | None,
        sort_by: str,
        sort_dir: str,
        page: int,
        page_size: int,
        active_only: bool = False,
    ) -> TinterListResponse:
        all_tinters = self.repository.list_tinters()
        items = list(all_tinters)
        if user.role == "sales" or active_only:
            items = [item for item in items if item.status == "active"]
        unclassified_count = sum(1 for item in items if item.system_type is None)
        if search:
            needle = search.strip().lower()
            items = [
                item
                for item in items
                if needle in item.code.lower()
                or needle in item.description.lower()
                or needle in item.brand.lower()
            ]
        if unit:
            items = [item for item in items if item.unit.upper() == unit.strip().upper()]
        if system_type:
            normalized_type = system_type.strip().upper()
            if normalized_type == "UNCLASSIFIED":
                items = [item for item in items if item.system_type is None]
            else:
                items = [item for item in items if (item.system_type or "").upper() == normalized_type]
        if brand:
            items = [item for item in items if item.brand.lower() == brand.lower()]
        if category:
            items = [item for item in items if item.category.lower() == category.lower()]
        if status_filter:
            items = [item for item in items if item.status == status_filter]

        reverse = sort_dir.lower() == "desc"
        sort_key = {
            "code": lambda item: item.code.lower(),
            "description": lambda item: item.description.lower(),
            "name": lambda item: item.description.lower(),
            "system_type": lambda item: (item.system_type or "ZZ"),
            "unit": lambda item: item.unit.lower(),
            "ltr": lambda item: item.ltr,
            "specific_gravity": lambda item: item.specific_gravity,
            "price": lambda item: item.price,
            "purchase_rate": lambda item: item.purchase_rate,
            "selling_rate": lambda item: item.selling_rate,
            "status": lambda item: item.status,
            "updated_at": lambda item: item.updated_at,
        }.get(sort_by, lambda item: item.code.lower())
        items = sorted(items, key=sort_key, reverse=reverse)

        units = sorted({item.unit for item in all_tinters})
        brands = sorted(
            b.name for b in brand_service.list_brands(active_only=True).items
        )
        total = len(items)
        start = (page - 1) * page_size
        page_items = items[start : start + page_size]
        return TinterListResponse(
            items=[to_tinter_public(item, user) for item in page_items],
            total=total,
            page=page,
            page_size=page_size,
            units=units or ["GLN", "LTR"],
            brands=brands,
            system_types=["1K", "2K"],
            unclassified_count=unclassified_count,
        )

    def get_tinter(self, tinter_id: str, user: User) -> TinterPublic:
        tinter = self.repository.get_tinter(tinter_id)
        if tinter is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tinter not found.")
        if user.role == "sales" and tinter.status != "active":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tinter not found.")
        return to_tinter_public(tinter, user)

    def create_tinter(self, payload: TinterWrite, user: User) -> TinterPublic:
        brand_record = brand_service.get_brand_record_by_name(payload.brand)
        if brand_record is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Brand '{payload.brand}' does not exist in Brand Master. Select an existing active brand.",
            )
        if brand_record.status != "active":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Brand '{brand_record.name}' is inactive. Select an active brand from Brand Master.",
            )
        if self.repository.get_tinter_by_key(
            brand=brand_record.name,
            system_type=payload.system_type,
            code=payload.code,
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A tinter with this code already exists for this brand and system type.",
            )
        tinter = Tinter(
            code=payload.code.upper(),
            description=payload.description.strip(),
            brand=brand_record.name,
            brand_id=brand_record.id,
            system_type=payload.system_type,
            unit=payload.unit,
            ltr=float(payload.ltr),
            specific_gravity=float(payload.specific_gravity),
            price=float(payload.price),
            purchase_rate=float(payload.price),
            selling_rate=float(payload.price),
            status=payload.status,
            is_demo=False,
        )
        self.repository.save_tinter(tinter)
        self._record("tinter_update", f"Created {tinter.code} {tinter.description}", user)
        audit_service.log(
            action="tinter.created",
            module="tinters",
            entity_type="tinter",
            entity_id=tinter.id,
            entity_name=f"{tinter.code} — {tinter.description}",
            actor=user,
            new_values=_tinter_snapshot(tinter),
        )
        return to_tinter_public(tinter, user)

    def update_tinter(self, tinter_id: str, payload: TinterWrite, user: User) -> TinterPublic:
        tinter = self.repository.get_tinter(tinter_id)
        if tinter is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tinter not found.")
        brand_record = brand_service.get_brand_record_by_name(payload.brand)
        if brand_record is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Brand '{payload.brand}' does not exist in Brand Master. Select an existing brand.",
            )
        brand_changed = brand_record.id != tinter.brand_id
        if brand_changed and brand_record.status != "active":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Brand '{brand_record.name}' is inactive. Select an active brand from Brand Master.",
            )
        existing = self.repository.get_tinter_by_key(
            brand=brand_record.name,
            system_type=payload.system_type,
            code=payload.code,
        )
        if existing is not None and existing.id != tinter.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A tinter with this code already exists for this brand and system type.",
            )
        before = _tinter_snapshot(tinter)
        tinter.code = payload.code.upper()
        tinter.description = payload.description.strip()
        tinter.brand = brand_record.name
        tinter.brand_id = brand_record.id
        tinter.system_type = payload.system_type
        tinter.unit = payload.unit
        tinter.ltr = float(payload.ltr)
        tinter.specific_gravity = float(payload.specific_gravity)
        tinter.price = float(payload.price)
        tinter.purchase_rate = float(payload.price)
        tinter.selling_rate = float(payload.price)
        tinter.status = payload.status
        tinter.is_demo = False
        self.repository.save_tinter(tinter)
        self._record("tinter_update", f"Updated {tinter.code} {tinter.description}", user)
        audit_service.log(
            action="tinter.updated",
            module="tinters",
            entity_type="tinter",
            entity_id=tinter.id,
            entity_name=f"{tinter.code} — {tinter.description}",
            actor=user,
            previous_values=before,
            new_values=_tinter_snapshot(tinter),
        )
        return to_tinter_public(tinter, user)

    def delete_tinter(self, tinter_id: str, user: User) -> None:
        tinter = self.repository.get_tinter(tinter_id)
        if tinter is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tinter not found.")
        formula_refs, _ = self.repository.get_tinter_reference_counts(tinter.id)
        if formula_refs > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=TINTER_IN_USE_DETAIL,
            )
        before = _tinter_snapshot(tinter)
        try:
            self.repository.delete_tinter(tinter_id)
        except IntegrityError as exc:
            logger.warning(
                "Tinter deletion blocked by foreign-key constraint for tinter_id=%s",
                tinter_id,
                exc_info=exc,
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=TINTER_IN_USE_DETAIL,
            ) from exc
        except Exception as exc:
            logger.exception("Unexpected error deleting tinter_id=%s", tinter_id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Unable to delete tinter due to an unexpected server error.",
            ) from exc
        self._record("tinter_update", f"Deleted {tinter.code} {tinter.description}", user)
        audit_service.log(
            action="tinter.deleted",
            module="tinters",
            entity_type="tinter",
            entity_id=tinter.id,
            entity_name=f"{tinter.code} — {tinter.description}",
            actor=user,
            previous_values=before,
        )

    def export_tinters_csv(self, user: User) -> str:
        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=TINTER_CSV_FIELDS)
        writer.writeheader()
        exported_count = 0
        for tinter in sorted(self.repository.list_tinters(), key=lambda item: item.code):
            if user.role == "sales" and tinter.status != "active":
                continue
            exported_count += 1
            writer.writerow(
                {
                    "code": tinter.code,
                    "description": tinter.description,
                    "brand": tinter.brand,
                    "system_type": tinter.system_type or "",
                    "unit": tinter.unit,
                    "ltr": tinter.ltr,
                    "specific_gravity": tinter.specific_gravity,
                    "price": tinter.price,
                    "status": tinter.status,
                }
            )
        audit_service.log(
            action="tinter.exported",
            module="tinters",
            entity_type="tinter_catalogue",
            entity_name="Tinter Master CSV Export",
            actor=user,
            metadata={"exported_count": exported_count},
        )
        return output.getvalue()

    def import_tinters(
        self,
        csv_text: str,
        user: User,
        *,
        dry_run: bool = False,
    ) -> TinterImportResult:
        reader = csv.DictReader(io.StringIO(csv_text))
        if not reader.fieldnames:
            raise HTTPException(status_code=422, detail="The import file is missing a header row.")

        normalized_headers = {h.strip().lower() for h in reader.fieldnames if h}

        def _pick(row: dict[str, Any], aliases: tuple[str, ...]) -> tuple[bool, str]:
            for key, val in row.items():
                if key is None:
                    continue
                if key.strip().lower() in aliases:
                    return True, "" if val is None else str(val).strip()
            return False, ""

        def _num_changed(a: float, b: float) -> bool:
            return abs(float(a) - float(b)) > 1e-6

        existing_by_key: dict[tuple[str, str, str], Tinter] = {}
        for item in self.repository.list_tinters():
            k = (
                (item.brand or "WATAN").strip().upper(),
                (item.system_type or "").strip().upper(),
                item.code.strip().upper(),
            )
            existing_by_key[k] = item

        brands_by_name = {
            brand.name.strip().upper(): brand
            for brand in brand_service.list_brands().items
        }

        staged_by_key: dict[tuple[str, str, str], Tinter] = {}
        staged_order: list[tuple[str, str, str]] = []
        created = 0
        updated = 0
        unchanged = 0
        failed = 0
        errors: list[str] = []
        preview_rows: list[TinterImportRowPreview] = []

        for index, row in enumerate(reader, start=2):
            if not any((v or "").strip() for v in row.values() if v is not None):
                continue

            _, raw_code = _pick(row, ("code", "tinter_code"))
            has_desc, raw_desc = _pick(row, ("description", "name", "tinter_name"))
            has_brand, raw_brand = _pick(row, ("brand",))
            has_type, raw_type = _pick(row, ("system_type", "system type", "type"))
            has_unit, raw_unit = _pick(row, ("unit",))
            has_ltr, raw_ltr = _pick(row, ("ltr", "ltr.", "pack_ltr", "volume"))
            has_sg, raw_sg = _pick(row, ("specific_gravity", "specific gravity", "s.gr", "s_gr", "sg"))
            has_price, raw_price = _pick(row, ("price", "selling_rate", "purchase_rate", "rate"))
            has_status, raw_status = _pick(row, ("status",))

            code_norm = raw_code.strip().upper()
            brand_norm = (raw_brand or "WATAN").strip().upper() or "WATAN"
            type_norm = raw_type.strip().upper() if raw_type else ""

            if not code_norm:
                msg = f"Row {index}: Missing required tinter code."
                errors.append(msg)
                failed += 1
                preview_rows.append(
                    TinterImportRowPreview(
                        row_number=index,
                        action="invalid",
                        code=code_norm,
                        brand=brand_norm,
                        system_type=type_norm or None,
                        description=raw_desc,
                        error="Missing required tinter code.",
                    )
                )
                continue

            if type_norm not in ("1K", "2K"):
                msg = f"Row {index} ({code_norm}): System Type must be 1K or 2K."
                errors.append(msg)
                failed += 1
                preview_rows.append(
                    TinterImportRowPreview(
                        row_number=index,
                        action="invalid",
                        code=code_norm,
                        brand=brand_norm,
                        system_type=type_norm or None,
                        description=raw_desc,
                        error="System Type must be 1K or 2K.",
                    )
                )
                continue

            comp_key = (brand_norm.upper(), type_norm, code_norm)
            existing = staged_by_key.get(comp_key) or existing_by_key.get(comp_key)

            try:
                if existing is not None:
                    merged_desc = raw_desc if (has_desc and raw_desc) else existing.description
                    merged_unit = raw_unit.upper() if (has_unit and raw_unit) else existing.unit
                    merged_ltr = float(raw_ltr) if (has_ltr and raw_ltr != "") else float(existing.ltr)
                    merged_sg = float(raw_sg) if (has_sg and raw_sg != "") else float(existing.specific_gravity)
                    merged_price = float(raw_price) if (has_price and raw_price != "") else float(existing.price)
                    merged_status = raw_status.lower() if (has_status and raw_status) else existing.status

                    payload = TinterWrite.model_validate(
                        {
                            "code": code_norm,
                            "description": merged_desc,
                            "brand": existing.brand,
                            "system_type": type_norm,
                            "unit": merged_unit,
                            "ltr": merged_ltr,
                            "specific_gravity": merged_sg,
                            "price": merged_price,
                            "status": merged_status,
                        }
                    )

                    changes: list[TinterImportFieldChange] = []
                    if payload.description != existing.description:
                        changes.append(
                            TinterImportFieldChange(
                                field="description",
                                label="Description",
                                before=existing.description,
                                after=payload.description,
                            )
                        )
                    if payload.unit != existing.unit:
                        changes.append(
                            TinterImportFieldChange(
                                field="unit",
                                label="Unit",
                                before=existing.unit,
                                after=payload.unit,
                            )
                        )
                    if _num_changed(payload.ltr, existing.ltr):
                        changes.append(
                            TinterImportFieldChange(
                                field="ltr",
                                label="Ltr",
                                before=float(existing.ltr),
                                after=float(payload.ltr),
                            )
                        )
                    if _num_changed(payload.specific_gravity, existing.specific_gravity):
                        changes.append(
                            TinterImportFieldChange(
                                field="specific_gravity",
                                label="Specific Gravity",
                                before=float(existing.specific_gravity),
                                after=float(payload.specific_gravity),
                            )
                        )
                    if _num_changed(payload.price, existing.price):
                        changes.append(
                            TinterImportFieldChange(
                                field="price",
                                label="Price",
                                before=float(existing.price),
                                after=float(payload.price),
                            )
                        )
                    if payload.status != existing.status:
                        changes.append(
                            TinterImportFieldChange(
                                field="status",
                                label="Status",
                                before=existing.status,
                                after=payload.status,
                            )
                        )

                    if not changes:
                        unchanged += 1
                        preview_rows.append(
                            TinterImportRowPreview(
                                row_number=index,
                                action="unchanged",
                                code=payload.code,
                                brand=existing.brand,
                                system_type=type_norm,
                                description=payload.description,
                                price=float(payload.price),
                                existing_id=existing.id,
                            )
                        )
                        continue

                    updated_tinter = Tinter(
                        id=existing.id,
                        code=payload.code,
                        description=payload.description,
                        brand=existing.brand,
                        brand_id=existing.brand_id,
                        category=existing.category,
                        system_type=payload.system_type,
                        unit=payload.unit,
                        ltr=float(payload.ltr),
                        specific_gravity=float(payload.specific_gravity),
                        price=float(payload.price),
                        purchase_rate=float(payload.price),
                        selling_rate=float(payload.price),
                        status=payload.status,
                        is_demo=False,
                        created_at=existing.created_at,
                    )
                    if comp_key not in staged_by_key:
                        staged_order.append(comp_key)
                    staged_by_key[comp_key] = updated_tinter
                    updated += 1
                    preview_rows.append(
                        TinterImportRowPreview(
                            row_number=index,
                            action="update",
                            code=payload.code,
                            brand=existing.brand,
                            system_type=type_norm,
                            description=payload.description,
                            price=float(payload.price),
                            existing_id=existing.id,
                            changes=changes,
                        )
                    )
                else:
                    brand_record = brands_by_name.get(brand_norm)
                    if brand_record is None:
                        raise ValueError(
                            f"Brand '{brand_norm}' does not exist in Brand Master. Create it first."
                        )
                    if brand_record.status != "active":
                        raise ValueError(
                            f"Brand '{brand_record.name}' is inactive and cannot be used for new tinters."
                        )
                    payload = TinterWrite.model_validate(
                        {
                            "code": code_norm,
                            "description": raw_desc,
                            "brand": brand_record.name,
                            "system_type": type_norm,
                            "unit": raw_unit.upper() if raw_unit else "LTR",
                            "ltr": raw_ltr if raw_ltr != "" else None,
                            "specific_gravity": float(raw_sg) if raw_sg != "" else 0,
                            "price": float(raw_price) if raw_price != "" else 0,
                            "status": raw_status.lower() if raw_status else "active",
                        }
                    )
                    new_tinter = Tinter(
                        code=payload.code,
                        description=payload.description,
                        brand=brand_record.name,
                        brand_id=brand_record.id,
                        system_type=payload.system_type,
                        unit=payload.unit,
                        ltr=float(payload.ltr),
                        specific_gravity=float(payload.specific_gravity),
                        price=float(payload.price),
                        purchase_rate=float(payload.price),
                        selling_rate=float(payload.price),
                        status=payload.status,
                        is_demo=False,
                    )
                    staged_order.append(comp_key)
                    staged_by_key[comp_key] = new_tinter
                    created += 1
                    preview_rows.append(
                        TinterImportRowPreview(
                            row_number=index,
                            action="insert",
                            code=payload.code,
                            brand=payload.brand,
                            system_type=type_norm,
                            description=payload.description,
                            price=float(payload.price),
                        )
                    )
            except Exception as exc:  # noqa: BLE001 - collect per-row validation errors
                err_text = str(exc)
                errors.append(f"Row {index} ({code_norm}): {err_text}")
                failed += 1
                preview_rows.append(
                    TinterImportRowPreview(
                        row_number=index,
                        action="invalid",
                        code=code_norm,
                        brand=brand_norm,
                        system_type=type_norm or None,
                        description=raw_desc,
                        error=err_text,
                    )
                )

        if not dry_run and staged_order:
            to_persist = [staged_by_key[key] for key in staged_order]
            self.repository.bulk_upsert_tinters(to_persist)
            self._record(
                "tinter_update",
                f"Imported tinters ({created} inserted, {updated} updated)",
                user,
            )

        if not dry_run:
            audit_service.log(
                action="tinter.imported",
                module="tinters",
                entity_type="tinter_catalogue",
                entity_name="Tinter Master Bulk Import",
                actor=user,
                result="success" if not errors or (created + updated + unchanged) > 0 else "failure",
                metadata={
                    "created": created,
                    "updated": updated,
                    "unchanged": unchanged,
                    "failed": failed,
                    "columns": sorted(normalized_headers),
                },
            )

        return TinterImportResult(
            created=created,
            updated=updated,
            unchanged=unchanged,
            skipped=unchanged,
            failed=failed,
            dry_run=dry_run,
            errors=errors,
            rows=preview_rows,
        )

    def import_tinters_from_bytes(
        self,
        filename: str,
        content: bytes,
        user: User,
        *,
        dry_run: bool = False,
    ) -> TinterImportResult:
        lower = filename.lower()
        if lower.endswith(".csv"):
            return self.import_tinters(content.decode("utf-8-sig"), user, dry_run=dry_run)
        if lower.endswith(".xlsx"):
            try:
                from openpyxl import load_workbook
            except ImportError as exc:
                raise HTTPException(
                    status_code=status.HTTP_501_NOT_IMPLEMENTED,
                    detail="Excel import requires openpyxl.",
                ) from exc
            workbook = load_workbook(io.BytesIO(content), data_only=True)
            sheet = workbook.active
            rows = list(sheet.iter_rows(values_only=True))
            if not rows:
                raise HTTPException(status_code=422, detail="The Excel file is empty.")
            headers = [str(cell).strip() if cell is not None else "" for cell in rows[0]]
            output = io.StringIO()
            writer = csv.writer(output)
            writer.writerow(headers)
            for row in rows[1:]:
                writer.writerow(["" if cell is None else cell for cell in row])
            return self.import_tinters(output.getvalue(), user, dry_run=dry_run)
        raise HTTPException(status_code=422, detail="Upload a CSV or Excel (.xlsx) file.")

    def _latest_formulas(self) -> list[Formula]:
        latest: dict[str, Formula] = {}
        for formula in self.repository.list_formulas():
            current = latest.get(formula.family_id)
            if current is None or formula.version > current.version:
                latest[formula.family_id] = formula
            elif formula.version == current.version and formula.updated_at > current.updated_at:
                latest[formula.family_id] = formula
        return list(latest.values())

    def _to_formula_public(self, formula: Formula, user: User, include_lines: bool) -> FormulaPublic:
        tinters_by_id = self._tinters_by_id()
        totals = compute_formula_totals(formula, tinters_by_id)
        show_cost = can_view_costing(user)
        lines: list[FormulaLinePublic] = []
        if include_lines:
            for line in totals["lines"]:
                tinter = tinters_by_id[line["tinter_id"]]
                lines.append(
                    FormulaLinePublic(
                        tinter_id=line["tinter_id"],
                        tinter_code=line["tinter_code"],
                        tinter_name=line["tinter_name"],
                        brand=tinter.brand,
                        system_type=tinter.system_type,
                        unit=tinter.unit,
                        ltr=tinter.ltr,
                        specific_gravity=line["specific_gravity"],
                        weight_g=line["weight_g"],
                        volume_l=line["volume_l"],
                        price=line["price"],
                        purchase_rate=line["purchase_rate"] if show_cost else None,
                        selling_rate=line["selling_rate"],
                        purchase_cost=line["purchase_cost"] if show_cost else None,
                        selling_amount=line["selling_amount"] if show_cost else None,
                    )
                )
        costing = None
        if show_cost:
            is_admin = user.role == "admin"
            costing = FormulaCosting(
                purchase_cost=totals["purchase_cost"],
                selling_price=totals["selling_price"],
                profit=totals["profit"],
                profit_margin=totals["profit_margin"],
                discount_percent=totals["discount_percent"] if is_admin else None,
                discount_amount=totals["discount_amount"] if is_admin else None,
                final_selling_price=totals["final_selling_price"] if is_admin else None,
                profit_after_discount=totals["profit_after_discount"] if is_admin else None,
                profit_margin_after_discount=totals["profit_margin_after_discount"] if is_admin else None,
            )
        return FormulaPublic(
            id=formula.id,
            family_id=formula.family_id,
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
            status=formula.status,
            total_weight=totals["total_weight"],
            total_volume=totals["total_volume"],
            tinter_count=totals["tinter_count"],
            is_demo=formula.is_demo,
            created_at=formula.created_at,
            updated_at=formula.updated_at,
            lines=lines,
            costing=costing,
        )

    def _build_lines(
        self,
        payload: FormulaWrite,
        allowed_inactive_ids: set[str] | None = None,
    ) -> tuple[list[FormulaLine], list[Tinter]]:
        tinters = self._tinters_by_id()
        seen: set[str] = set()
        selected_tinters: list[Tinter] = []
        lines: list[FormulaLine] = []
        for item in payload.lines:
            tinter = tinters.get(item.tinter_id)
            allowed_inactive = allowed_inactive_ids or set()
            if tinter is None or (tinter.status != "active" and tinter.id not in allowed_inactive):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Select tinters from the active Tinter Master catalogue.",
                )
            if tinter.id in seen:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Each tinter can appear only once in a formula.",
                )
            seen.add(tinter.id)
            selected_tinters.append(tinter)
            lines.append(FormulaLine(tinter_id=tinter.id, weight_g=item.weight_g))
        ensure_compatible_system_types(selected_tinters)
        return lines, selected_tinters

    def list_formulas(
        self,
        user: User,
        *,
        search: str | None,
        brand: str | None,
        system_type: str | None = None,
        status_filter: str | None,
        sort_by: str,
        sort_dir: str,
        page: int,
        page_size: int,
    ) -> FormulaListResponse:
        items = self._latest_formulas()
        if search:
            needle = search.strip().lower()
            items = [
                item
                for item in items
                if needle in item.name.lower()
                or needle in item.color_name.lower()
                or needle in item.color_code.lower()
                or needle in item.car_brand.lower()
            ]
            if search.strip():
                self._record("formula_search", search.strip(), user)
        if brand:
            items = [item for item in items if item.car_brand.lower() == brand.lower()]
        if system_type:
            normalized_type = system_type.strip().upper()
            if normalized_type == "UNCLASSIFIED":
                items = [item for item in items if item.system_type is None]
            else:
                items = [item for item in items if (item.system_type or "").upper() == normalized_type]
        if status_filter:
            items = [item for item in items if item.status == status_filter]

        reverse = sort_dir.lower() == "desc"
        sort_key = {
            "name": lambda item: item.name.lower(),
            "car_brand": lambda item: item.car_brand.lower(),
            "color_name": lambda item: item.color_name.lower(),
            "color_code": lambda item: item.color_code.lower(),
            "system_type": lambda item: (item.system_type or "ZZ"),
            "version": lambda item: item.version,
            "base_volume": lambda item: item.base_volume,
            "status": lambda item: item.status,
            "updated_at": lambda item: item.updated_at,
        }.get(sort_by, lambda item: item.updated_at)
        items = sorted(items, key=sort_key, reverse=reverse)
        brands = sorted({item.car_brand for item in self._latest_formulas()})
        total = len(items)
        start = (page - 1) * page_size
        page_items = items[start : start + page_size]
        return FormulaListResponse(
            items=[self._to_formula_public(item, user, include_lines=False) for item in page_items],
            total=total,
            page=page,
            page_size=page_size,
            brands=brands,
            system_types=["1K", "2K"],
        )

    def get_formula(self, formula_id: str, user: User) -> FormulaPublic:
        formula = self.repository.get_formula(formula_id)
        if formula is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formula not found.")
        return self._to_formula_public(formula, user, include_lines=True)

    def create_formula(self, payload: FormulaWrite, user: User) -> FormulaPublic:
        lines, selected_tinters = self._build_lines(payload)
        resolved_type = resolve_formula_system_type(selected_tinters, requested=payload.system_type)
        formula = Formula(
            name=formula_name(payload.car_brand, payload.color_name),
            car_brand=payload.car_brand,
            color_name=payload.color_name,
            color_code=payload.color_code,
            system_type=resolved_type,  # type: ignore[arg-type]
            color_description=payload.color_description.strip(),
            color_hex=payload.color_hex,
            version=1,
            version_date=payload.version_date,
            base_volume=payload.base_volume,
            discount_percent=round(float(payload.discount_percent), 2),
            status=payload.status,
            lines=lines,
            created_by=user.id,
            is_demo=False,
        )
        self.repository.save_formula(formula)
        self._record("formula_update", f"Created {formula.name} v{formula.version}", user)
        audit_service.log(
            action="formula.published" if formula.status == "published" else "formula.created",
            module="formulas",
            entity_type="formula",
            entity_id=formula.id,
            entity_name=f"{formula.name} ({formula.color_code} v{formula.version})",
            actor=user,
            new_values=_formula_snapshot(formula),
        )
        return self._to_formula_public(formula, user, include_lines=True)

    def update_formula(self, formula_id: str, payload: FormulaWrite, user: User) -> FormulaPublic:
        current = self.repository.get_formula(formula_id)
        if current is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formula not found.")
        before = _formula_snapshot(current)
        existing_tinter_ids = {line.tinter_id for line in current.lines}
        lines, selected_tinters = self._build_lines(payload, allowed_inactive_ids=existing_tinter_ids)
        resolved_type = resolve_formula_system_type(
            selected_tinters,
            requested=payload.system_type,
            fallback=current.system_type,
        )
        if current.status == "published":
            family_versions = [
                item.version
                for item in self.repository.list_formulas()
                if item.family_id == current.family_id
            ]
            formula = Formula(
                name=formula_name(payload.car_brand, payload.color_name),
                car_brand=payload.car_brand,
                color_name=payload.color_name,
                color_code=payload.color_code,
                system_type=resolved_type,  # type: ignore[arg-type]
                color_description=payload.color_description.strip(),
                color_hex=payload.color_hex,
                version=max(family_versions) + 1,
                version_date=payload.version_date,
                base_volume=payload.base_volume,
                status=payload.status,
                lines=lines,
                family_id=current.family_id,
                created_by=user.id,
                is_demo=False,
            )
            self.repository.save_formula(formula)
            self._record(
                "formula_update",
                f"Published new version {formula.name} v{formula.version}",
                user,
            )
            audit_service.log(
                action="formula.published" if formula.status == "published" else "formula.updated",
                module="formulas",
                entity_type="formula",
                entity_id=formula.id,
                entity_name=f"{formula.name} ({formula.color_code} v{formula.version})",
                actor=user,
                previous_values=before,
                new_values=_formula_snapshot(formula),
            )
            return self._to_formula_public(formula, user, include_lines=True)

        current.name = formula_name(payload.car_brand, payload.color_name)
        current.car_brand = payload.car_brand
        current.color_name = payload.color_name
        current.color_code = payload.color_code
        current.system_type = resolved_type  # type: ignore[arg-type]
        current.color_description = payload.color_description.strip()
        current.color_hex = payload.color_hex
        current.version_date = payload.version_date
        current.base_volume = payload.base_volume
        current.discount_percent = round(float(payload.discount_percent), 2)
        current.status = payload.status
        current.lines = lines
        current.is_demo = False
        self.repository.save_formula(current)
        self._record("formula_update", f"Updated {current.name} v{current.version}", user)
        if before["status"] != "published" and current.status == "published":
            action = "formula.published"
        elif before["status"] == "published" and current.status != "published":
            action = "formula.unpublished"
        else:
            action = "formula.updated"
        audit_service.log(
            action=action,
            module="formulas",
            entity_type="formula",
            entity_id=current.id,
            entity_name=f"{current.name} ({current.color_code} v{current.version})",
            actor=user,
            previous_values=before,
            new_values=_formula_snapshot(current),
        )
        return self._to_formula_public(current, user, include_lines=True)

    def duplicate_formula(self, formula_id: str, user: User) -> FormulaPublic:
        current = self.repository.get_formula(formula_id)
        if current is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formula not found.")
        formula = Formula(
            name=f"{current.name} Copy",
            car_brand=current.car_brand,
            color_name=f"{current.color_name} Copy",
            color_code=current.color_code,
            system_type=current.system_type,
            color_description=current.color_description,
            color_hex=current.color_hex,
            version=1,
            version_date=datetime.now(timezone.utc).date().isoformat(),
            base_volume=current.base_volume,
            discount_percent=current.discount_percent,
            status="draft",
            lines=clone_lines(current.lines),
            created_by=user.id,
            is_demo=False,
        )
        self.repository.save_formula(formula)
        self._record("formula_update", f"Duplicated {current.name}", user)
        audit_service.log(
            action="formula.duplicated",
            module="formulas",
            entity_type="formula",
            entity_id=formula.id,
            entity_name=f"{formula.name} ({formula.color_code} v{formula.version})",
            actor=user,
            new_values=_formula_snapshot(formula),
            metadata={"source_formula_id": current.id, "source_formula_name": current.name},
        )
        return self._to_formula_public(formula, user, include_lines=True)

    def delete_formula(self, formula_id: str, user: User) -> None:
        formula = self.repository.get_formula(formula_id)
        if formula is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formula not found.")
        before = _formula_snapshot(formula)
        family = [item for item in self.repository.list_formulas() if item.family_id == formula.family_id]
        for item in family:
            self.repository.delete_formula(item.id)
        self._record("formula_update", f"Deleted {formula.name}", user)
        audit_service.log(
            action="formula.deleted",
            module="formulas",
            entity_type="formula",
            entity_id=formula.id,
            entity_name=f"{formula.name} ({formula.color_code} v{formula.version})",
            actor=user,
            previous_values=before,
            metadata={"deleted_versions": len(family)},
        )

    def version_history(self, formula_id: str, user: User) -> list[FormulaPublic]:
        formula = self.repository.get_formula(formula_id)
        if formula is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formula not found.")
        versions = [
            item for item in self.repository.list_formulas() if item.family_id == formula.family_id
        ]
        versions.sort(key=lambda item: item.version, reverse=True)
        return [self._to_formula_public(item, user, include_lines=True) for item in versions]

    def download_formula_pdf(self, formula_id: str, user: User) -> tuple[bytes, str]:
        formula = self.get_formula(formula_id, user)
        self._record("formula_download", formula.name, user)
        audit_service.log(
            action="formula.downloaded",
            module="formulas",
            entity_type="formula",
            entity_id=formula.id,
            entity_name=f"{formula.name} ({formula.color_code} v{formula.version})",
            actor=user,
            metadata={"format": "pdf"},
        )
        pdf = build_formula_pdf(
            formula,
            include_costing=can_view_costing(user),
            include_purchase=can_view_costing(user),
        )
        filename = f"{formula.color_code}-v{formula.version}.pdf".replace(" ", "-")
        return pdf, filename

    def dashboard(self, user: User, *, days: int = 30) -> DashboardResponse:
        now = datetime.now(timezone.utc)
        cutoff = (now - timedelta(days=days)) if days and days > 0 else None
        tinters = self.repository.list_tinters()
        formulas = self._latest_formulas()

        scoped_tinters = [item for item in tinters if item.status == "active"] if user.role == "sales" else tinters

        brand_map: dict[str, dict[str, int]] = {}
        system_counts: dict[str, int] = {"1K": 0, "2K": 0}
        unclassified_tinters = 0
        for item in scoped_tinters:
            brand_name = item.brand or "WATAN"
            bucket = brand_map.setdefault(brand_name, {"brand": brand_name, "count_1k": 0, "count_2k": 0, "total": 0})
            bucket["total"] += 1
            if item.system_type == "1K":
                bucket["count_1k"] += 1
                system_counts["1K"] += 1
            elif item.system_type == "2K":
                bucket["count_2k"] += 1
                system_counts["2K"] += 1
            else:
                unclassified_tinters += 1

        tinter_brand_distribution = sorted(brand_map.values(), key=lambda row: row["total"], reverse=True)
        tinter_system_distribution = [
            {"system_type": "1K", "count": system_counts["1K"]},
            {"system_type": "2K", "count": system_counts["2K"]},
        ]
        if unclassified_tinters > 0:
            tinter_system_distribution.append({"system_type": "Unclassified", "count": unclassified_tinters})

        formula_trend_map: dict[str, dict[str, Any]] = {}
        for item in formulas:
            if cutoff is not None and item.created_at < cutoff:
                continue
            key = item.created_at.date().isoformat()
            bucket = formula_trend_map.setdefault(key, {"date": key, "created": 0, "published": 0})
            bucket["created"] += 1
            if item.status == "published":
                bucket["published"] += 1
        formula_trends = [formula_trend_map[key] for key in sorted(formula_trend_map.keys())][-14:]

        if user.role == "sales":
            active_tinters = scoped_tinters
            sales_audit = audit_service.recent_activity(
                limit=8,
                modules=("tinters", "formulas"),
                since=cutoff,
            )
            safe_sales_activity = [
                {
                    "id": entry.id,
                    "action": entry.action,
                    "module": entry.module,
                    "entity_type": entry.entity_type,
                    "entity_id": entry.entity_id,
                    "entity_name": entry.entity_name,
                    "result": entry.result,
                    "created_at": entry.created_at.isoformat(),
                }
                for entry in sales_audit
                if entry.result == "success"
            ]
            return DashboardResponse(
                generated_at=now,
                date_range_days=days,
                total_customers=0,
                pending_customers=0,
                active_customers=0,
                rejected_customers=0,
                blocked_customers=0,
                total_tinters=len(active_tinters),
                active_tinters=len(active_tinters),
                total_formulas=len(formulas),
                published_formulas=sum(1 for item in formulas if item.status == "published"),
                draft_formulas=sum(1 for item in formulas if item.status == "draft"),
                total_formula_downloads=0,
                total_formula_searches=0,
                recent_customers=[],
                recent_formulas=[
                    self._to_formula_public(item, user, include_lines=False)
                    for item in sorted(formulas, key=lambda formula: formula.updated_at, reverse=True)[:6]
                ],
                recent_tinters=[
                    to_tinter_public(item, user)
                    for item in sorted(active_tinters, key=lambda tinter: tinter.updated_at, reverse=True)[:6]
                ],
                formula_activity=[],
                customer_status_distribution=[],
                customer_registration_trends=[],
                tinter_brand_distribution=tinter_brand_distribution,
                tinter_system_distribution=tinter_system_distribution,
                formula_trends=formula_trends,
                recent_activity=safe_sales_activity,
            )

        customers = self.users.list_users(role="customer")
        events = self.repository.list_events()
        scoped_events = [e for e in events if cutoff is None or e.created_at >= cutoff]
        downloads = sum(1 for event in scoped_events if event.event_type == "formula_download")
        searches = sum(1 for event in scoped_events if event.event_type == "formula_search")
        activity = _activity_buckets(scoped_events)
        recent_customers = sorted(customers, key=lambda item: item.created_at, reverse=True)[:6]

        approved_count = sum(1 for item in customers if item.status == "approved" and item.is_active)
        pending_count = sum(1 for item in customers if item.status == "pending")
        rejected_count = sum(1 for item in customers if item.status == "rejected")
        blocked_count = sum(1 for item in customers if item.status == "blocked" or not item.is_active)
        customer_status_distribution = [
            {"status": "approved", "label": "Approved", "count": approved_count},
            {"status": "pending", "label": "Pending", "count": pending_count},
            {"status": "rejected", "label": "Rejected", "count": rejected_count},
            {"status": "blocked", "label": "Blocked", "count": blocked_count},
        ]

        reg_map: dict[str, int] = {}
        for customer in customers:
            if cutoff is not None and customer.created_at < cutoff:
                continue
            key = customer.created_at.date().isoformat()
            reg_map[key] = reg_map.get(key, 0) + 1
        customer_registration_trends = [
            {"date": key, "count": reg_map[key]} for key in sorted(reg_map.keys())
        ][-14:]

        recent_audit = audit_service.recent_activity(limit=12, since=cutoff)
        recent_activity = [
            {
                "id": entry.id,
                "actor_name": entry.actor_name,
                "actor_role": entry.actor_role,
                "action": entry.action,
                "module": entry.module,
                "entity_type": entry.entity_type,
                "entity_id": entry.entity_id,
                "entity_name": entry.entity_name,
                "result": entry.result,
                "created_at": entry.created_at.isoformat(),
            }
            for entry in recent_audit
        ]

        return DashboardResponse(
            generated_at=now,
            date_range_days=days,
            total_customers=len(customers),
            pending_customers=pending_count,
            active_customers=approved_count,
            rejected_customers=rejected_count,
            blocked_customers=blocked_count,
            total_tinters=len(tinters),
            active_tinters=sum(1 for item in tinters if item.status == "active"),
            total_formulas=len(formulas),
            published_formulas=sum(1 for item in formulas if item.status == "published"),
            draft_formulas=sum(1 for item in formulas if item.status == "draft"),
            total_formula_downloads=downloads,
            total_formula_searches=searches,
            recent_customers=[
                to_customer_public(item).model_dump(mode="json") for item in recent_customers
            ],
            recent_formulas=[
                self._to_formula_public(item, user, include_lines=False)
                for item in sorted(formulas, key=lambda formula: formula.created_at, reverse=True)[:6]
            ],
            recent_tinters=[
                to_tinter_public(item, user)
                for item in sorted(tinters, key=lambda tinter: tinter.updated_at, reverse=True)[:6]
            ],
            formula_activity=activity,
            customer_status_distribution=customer_status_distribution,
            customer_registration_trends=customer_registration_trends,
            tinter_brand_distribution=tinter_brand_distribution,
            tinter_system_distribution=tinter_system_distribution,
            formula_trends=formula_trends,
            recent_activity=recent_activity,
        )

    def analytics(self, user: User) -> AnalyticsResponse:
        events = self.repository.list_events()
        search_counts: dict[str, int] = {}
        download_counts: dict[str, int] = {}
        for event in events:
            if event.event_type == "formula_search":
                search_counts[event.label] = search_counts.get(event.label, 0) + 1
            if event.event_type == "formula_download":
                download_counts[event.label] = download_counts.get(event.label, 0) + 1
        customers = self.users.list_users(role="customer", status="approved")
        persisted = self.repository._events_table_ready()
        return AnalyticsResponse(
            formula_searches=sum(1 for event in events if event.event_type == "formula_search"),
            formula_downloads=sum(1 for event in events if event.event_type == "formula_download"),
            active_customers=len(customers),
            most_searched_shades=[
                {"label": label, "count": count}
                for label, count in sorted(search_counts.items(), key=lambda item: item[1], reverse=True)[:8]
            ],
            most_downloaded_formulas=[
                {"label": label, "count": count}
                for label, count in sorted(download_counts.items(), key=lambda item: item[1], reverse=True)[:8]
            ],
            recent_activity=[
                {
                    "id": event.id,
                    "event_type": event.event_type,
                    "label": event.label,
                    "actor_role": event.actor_role,
                    "created_at": event.created_at.isoformat(),
                }
                for event in events[:12]
            ],
            sync_status={
                "backend": "online",
                "storage": "postgresql",
                "database": "connected",
                "activity_persisted": persisted,
                "note": (
                    "Tinters, formulas and activity events persist in PostgreSQL."
                    if persisted
                    else "Tinters and formulas persist in PostgreSQL. Activity events reset when the API restarts — run 'alembic upgrade head' to persist them."
                ),
                "last_sync_at": datetime.now(timezone.utc).isoformat(),
                "tinters": len(self.repository.list_tinters()),
                "formulas": len(self.repository.list_formulas()),
            },
            live_events=len(events),
        )

    def list_customer_tinters(
        self,
        *,
        search: str | None,
        unit: str | None,
        system_type: str | None = None,
        favorite_tinter_ids: set[str] | None = None,
        page: int,
        page_size: int,
    ) -> CustomerTinterListResponse:
        fav_ids = favorite_tinter_ids or set()
        items = [
            item
            for item in self.repository.list_tinters()
            if item.status == "active" and not item.is_demo
        ]
        if search:
            needle = search.strip().lower()
            items = [
                item
                for item in items
                if needle in item.code.lower()
                or needle in item.description.lower()
                or needle in item.brand.lower()
            ]
        if unit:
            items = [item for item in items if item.unit.upper() == unit.strip().upper()]
        if system_type:
            normalized_type = system_type.strip().upper()
            items = [
                item
                for item in items
                if (item.system_type or "").strip().upper() == normalized_type
            ]
        items = sorted(items, key=lambda item: (item.code.lower(), item.brand.lower()))
        total = len(items)
        start = (page - 1) * page_size
        page_items = items[start : start + page_size]
        return CustomerTinterListResponse(
            items=[
                CustomerTinterPublic(
                    id=item.id,
                    code=item.code,
                    description=item.description,
                    brand=item.brand,
                    system_type=item.system_type,
                    unit=item.unit,
                    ltr=item.ltr,
                    specific_gravity=item.specific_gravity,
                    status=item.status,
                    selling_price_per_liter=item.price,
                    is_favorite=item.id in fav_ids,
                )
                for item in page_items
            ],
            total=total,
            page=page,
            page_size=page_size,
            units=["GLN", "LTR"],
            system_types=["1K", "2K"],
        )


def _activity_buckets(events: list[ActivityEvent]) -> list[dict]:
    buckets: dict[str, dict] = {}
    for event in events:
        key = event.created_at.date().isoformat()
        bucket = buckets.setdefault(
            key,
            {"date": key, "searches": 0, "downloads": 0, "updates": 0},
        )
        if event.event_type == "formula_search":
            bucket["searches"] += 1
        elif event.event_type == "formula_download":
            bucket["downloads"] += 1
        elif event.event_type in {"formula_update", "tinter_update"}:
            bucket["updates"] += 1
    return [buckets[key] for key in sorted(buckets.keys())][-14:]


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_formula_pdf(
    formula: FormulaPublic,
    include_costing: bool,
    include_purchase: bool = False,
) -> bytes:
    lines = [
        "WATAN Auto Refinish Paint",
        f"Formula: {formula.name}",
        f"Vehicle brand: {formula.car_brand}",
        f"Color: {formula.color_name} ({formula.color_code})",
        f"Version: {formula.version}    Date: {formula.version_date}    Status: {formula.status}",
        f"Base volume: {formula.base_volume} L",
        f"Target volume: {getattr(formula, 'target_volume', formula.total_volume)} L",
        "",
        "Tinter breakdown",
        "Code            Name                    Unit/Ltr       SG      Weight g     Volume L",
    ]
    for line in formula.lines:
        lines.append(
            f"{line.tinter_code:<14} {line.tinter_name[:22]:<22} "
            f"{line.unit}/{line.ltr:<6} {line.specific_gravity:<7} "
            f"{line.weight_g:<12} {line.volume_l}"
        )
    lines.extend(
        [
            "",
            f"Total weight: {formula.total_weight} g",
            f"Total volume: {formula.total_volume} L",
            f"Tinters: {formula.tinter_count}",
        ]
    )
    if include_costing and formula.costing:
        cost_lines = ["", "Cost summary"]
        if include_purchase and formula.costing.purchase_cost is not None:
            cost_lines.extend(
                [
                    f"Purchase cost: {formula.costing.purchase_cost}",
                    f"Selling price: {formula.costing.selling_price}",
                    f"Profit: {formula.costing.profit}",
                    f"Profit margin: {formula.costing.profit_margin}%",
                ]
            )
        else:
            cost_lines.append(f"Sale price: {formula.costing.selling_price}")
        lines.extend(cost_lines)

    content_lines = ["BT", "/F1 11 Tf", "50 780 Td", "14 TL"]
    for index, line in enumerate(lines):
        escaped = _pdf_escape(line)
        if index == 0:
            content_lines.append(f"({escaped}) Tj")
        else:
            content_lines.append("T*")
            content_lines.append(f"({escaped}) Tj")
    content_lines.append("ET")
    stream = "\n".join(content_lines).encode("latin-1", "replace")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f"{index} 0 obj\n".encode("ascii"))
        pdf.extend(obj)
        pdf.extend(b"\nendobj\n")
    xref = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        pdf.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)


catalog_service = CatalogService(catalog_repository, user_repository)
