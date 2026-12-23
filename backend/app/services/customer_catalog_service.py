import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, select, update
from sqlalchemy.orm import selectinload

from app.models.catalog import Formula, FormulaLine, Tinter
from app.models.catalog_orm import (
    CustomerCustomMixLineRecord,
    CustomerCustomMixRecord,
    CustomerFavorite,
    CustomerFavoriteTinter,
    FormulaHistory,
)
from app.models.user import User
from app.repositories.catalog_repository import catalog_repository
from app.repositories.user_repository import session_scope
from app.schemas.catalog import (
    CustomerCustomMixLinePublic,
    CustomerCustomMixListResponse,
    CustomerCustomMixPublic,
    CustomerCustomMixWrite,
    CustomerTinterListResponse,
    CustomerTinterPublic,
    FormulaCosting,
    FormulaLinePublic,
    FormulaPublic,
)
from app.schemas.customer_catalog import (
    ClearHistoryResponse,
    CustomerDashboardResponse,
    CustomerFormulaResponse,
    FavoriteResponse,
    FavoriteTinterResponse,
    HistoryItem,
    HistoryListResponse,
    ShadeListResponse,
    ShadeSummary,
)
from app.services.catalog_calculations import clone_lines, compute_formula_totals
from app.services.catalog_service import build_formula_pdf, catalog_service, ensure_compatible_system_types


def _now() -> datetime:
    return datetime.now(timezone.utc)


class CustomerCatalogService:
    @staticmethod
    def _is_customer_visible(formula: Formula, tinters_by_id: dict[str, Tinter]) -> bool:
        if formula.status != "published" or formula.is_demo:
            return False
        return all(
            line.tinter_id in tinters_by_id and not tinters_by_id[line.tinter_id].is_demo
            for line in formula.lines
        )

    def _published_latest(self) -> list[Formula]:
        latest: dict[str, Formula] = {}
        tinters_by_id = catalog_service._tinters_by_id()
        for formula in catalog_repository.list_formulas():
            if not self._is_customer_visible(formula, tinters_by_id):
                continue
            current = latest.get(formula.family_id)
            if current is None or formula.version > current.version:
                latest[formula.family_id] = formula
        return list(latest.values())

    def _require_published(self, formula_id: str) -> Formula:
        formula = catalog_repository.get_formula(formula_id)
        if formula is None or not self._is_customer_visible(formula, catalog_service._tinters_by_id()):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shade formula not found.")
        return formula

    def _favorite_ids(self, customer_id: str) -> set[str]:
        with session_scope() as db:
            rows = db.scalars(
                select(CustomerFavorite.formula_id).where(CustomerFavorite.customer_id == uuid.UUID(customer_id))
            ).all()
            return {str(item) for item in rows}

    def _favorite_tinter_ids(self, customer_id: str) -> set[str]:
        with session_scope() as db:
            rows = db.scalars(
                select(CustomerFavoriteTinter.tinter_id).where(
                    CustomerFavoriteTinter.customer_id == uuid.UUID(customer_id)
                )
            ).all()
            return {str(item) for item in rows}

    def _summary(self, formula: Formula, favorite_ids: set[str]) -> ShadeSummary:
        totals = compute_formula_totals(formula, catalog_service._tinters_by_id())
        return ShadeSummary(
            id=formula.id,
            name=formula.name,
            car_brand=formula.car_brand,
            color_name=formula.color_name,
            color_code=formula.color_code,
            system_type=formula.system_type,
            color_description=formula.color_description,
            color_hex=formula.color_hex,
            version=formula.version,
            version_date=formula.version_date,
            total_volume=totals["total_volume"],
            total_weight=totals["total_weight"],
            tinter_count=totals["tinter_count"],
            is_favorite=formula.id in favorite_ids,
        )

    def _customer_formula(
        self,
        formula: Formula,
        *,
        favorite: bool,
        target_volume: float | None = None,
    ) -> CustomerFormulaResponse:
        tinters_by_id = catalog_service._tinters_by_id()
        original = compute_formula_totals(formula, tinters_by_id)
        working = formula
        volume = original["total_volume"]
        if target_volume is not None:
            if original["total_volume"] <= 0:
                raise HTTPException(status_code=422, detail="This formula has no measurable volume.")
            factor = target_volume / original["total_volume"]
            working = Formula(
                id=formula.id,
                family_id=formula.family_id,
                name=formula.name,
                car_brand=formula.car_brand,
                color_name=formula.color_name,
                color_code=formula.color_code,
                color_description=formula.color_description,
                color_hex=formula.color_hex,
                version=formula.version,
                version_date=formula.version_date,
                base_volume=formula.base_volume,
                status=formula.status,
                created_by=formula.created_by,
                is_demo=formula.is_demo,
                created_at=formula.created_at,
                updated_at=formula.updated_at,
                lines=[
                    FormulaLine(tinter_id=line.tinter_id, weight_g=line.weight_g * factor)
                    for line in clone_lines(formula.lines)
                ],
            )
            volume = target_volume
        totals = compute_formula_totals(working, tinters_by_id)
        lines = [
            FormulaLinePublic(
                tinter_id=line["tinter_id"],
                tinter_code=line["tinter_code"],
                tinter_name=line["tinter_name"],
                brand=tinters_by_id[line["tinter_id"]].brand,
                system_type=tinters_by_id[line["tinter_id"]].system_type,
                unit=tinters_by_id[line["tinter_id"]].unit,
                ltr=tinters_by_id[line["tinter_id"]].ltr,
                specific_gravity=line["specific_gravity"],
                weight_g=line["weight_g"],
                volume_l=line["volume_l"],
                price=None,
                purchase_rate=None,
                selling_rate=line["selling_rate"],
                purchase_cost=None,
                selling_amount=line["selling_amount"],
            )
            for line in totals["lines"]
        ]
        return CustomerFormulaResponse(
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
            costing=FormulaCosting(
                purchase_cost=None,
                selling_price=totals["selling_price"],
                profit=None,
                profit_margin=None,
            ),
            is_favorite=favorite,
            target_volume=round(volume, 6),
            original_volume=original["total_volume"],
        )

    def record_history(self, customer: User, formula_id: str, target_volume: float) -> None:
        with session_scope() as db:
            db.execute(
                delete(FormulaHistory).where(
                    FormulaHistory.customer_id == uuid.UUID(customer.id),
                    FormulaHistory.formula_id == uuid.UUID(formula_id),
                )
            )
            db.add(
                FormulaHistory(
                    customer_id=uuid.UUID(customer.id),
                    formula_id=uuid.UUID(formula_id),
                    target_volume=target_volume,
                    viewed_at=_now(),
                )
            )

    def search_shades(
        self,
        customer: User,
        *,
        search: str | None,
        brand: str | None,
        page: int,
        page_size: int,
    ) -> ShadeListResponse:
        items = self._published_latest()
        if search:
            needle = search.strip().lower()
            tinters_by_id = catalog_service._tinters_by_id()
            items = [
                item
                for item in items
                if needle in item.car_brand.lower()
                or needle in item.color_name.lower()
                or needle in item.color_code.lower()
                or needle in item.name.lower()
                or any(
                    line.tinter_id in tinters_by_id
                    and (
                        needle in tinters_by_id[line.tinter_id].code.lower()
                        or needle in tinters_by_id[line.tinter_id].description.lower()
                    )
                    for line in item.lines
                )
            ]
            if needle:
                catalog_service._record("formula_search", search.strip(), customer)
        if brand:
            items = [item for item in items if item.car_brand.lower() == brand.lower()]
        items = sorted(items, key=lambda item: (item.car_brand.lower(), item.color_name.lower()))
        favorite_ids = self._favorite_ids(customer.id)
        brands = sorted({item.car_brand for item in self._published_latest()})
        total = len(items)
        start = (page - 1) * page_size
        page_items = items[start : start + page_size]
        return ShadeListResponse(
            items=[self._summary(item, favorite_ids) for item in page_items],
            total=total,
            page=page,
            page_size=page_size,
            brands=brands,
        )

    def get_formula(
        self,
        customer: User,
        formula_id: str,
        target_volume: float | None = None,
        *,
        record: bool = True,
    ) -> CustomerFormulaResponse:
        formula = self._require_published(formula_id)
        favorite = formula.id in self._favorite_ids(customer.id)
        payload = self._customer_formula(formula, favorite=favorite, target_volume=target_volume)
        if record:
            self.record_history(customer, formula.id, payload.target_volume)
            catalog_service._record("formula_view", formula.name, customer)
        return payload

    def scale_formula(self, customer: User, formula_id: str, target_volume: float) -> CustomerFormulaResponse:
        return self.get_formula(customer, formula_id, target_volume=target_volume, record=False)

    def set_favorite(self, customer: User, formula_id: str, saved: bool) -> FavoriteResponse:
        formula = self._require_published(formula_id)
        with session_scope() as db:
            existing = db.scalar(
                select(CustomerFavorite).where(
                    CustomerFavorite.customer_id == uuid.UUID(customer.id),
                    CustomerFavorite.formula_id == uuid.UUID(formula.id),
                )
            )
            if saved and existing is None:
                db.add(
                    CustomerFavorite(
                        customer_id=uuid.UUID(customer.id),
                        formula_id=uuid.UUID(formula.id),
                    )
                )
            if not saved and existing is not None:
                db.delete(existing)
        return FavoriteResponse(formula_id=formula.id, is_favorite=saved)

    def list_favorites(self, customer: User) -> ShadeListResponse:
        favorite_ids = self._favorite_ids(customer.id)
        items = [item for item in self._published_latest() if item.id in favorite_ids]
        items = sorted(items, key=lambda item: item.name.lower())
        return ShadeListResponse(
            items=[self._summary(item, favorite_ids) for item in items],
            total=len(items),
            page=1,
            page_size=max(len(items), 1),
            brands=sorted({item.car_brand for item in items}),
        )

    def set_favorite_tinter(self, customer: User, tinter_id: str, saved: bool) -> FavoriteTinterResponse:
        tinter = catalog_repository.get_tinter(tinter_id)
        if tinter is None or tinter.is_demo or (saved and tinter.status != "active"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tinter not found.")
        with session_scope() as db:
            existing = db.scalar(
                select(CustomerFavoriteTinter).where(
                    CustomerFavoriteTinter.customer_id == uuid.UUID(customer.id),
                    CustomerFavoriteTinter.tinter_id == uuid.UUID(tinter.id),
                )
            )
            if saved and existing is None:
                db.add(
                    CustomerFavoriteTinter(
                        customer_id=uuid.UUID(customer.id),
                        tinter_id=uuid.UUID(tinter.id),
                    )
                )
            if not saved and existing is not None:
                db.delete(existing)
        return FavoriteTinterResponse(tinter_id=tinter.id, is_favorite=saved)

    def list_favorite_tinters(
        self,
        customer: User,
        *,
        search: str | None = None,
        system_type: str | None = None,
    ) -> CustomerTinterListResponse:
        fav_ids = self._favorite_tinter_ids(customer.id)
        items = [
            item
            for item in catalog_repository.list_tinters()
            if item.id in fav_ids and item.status == "active" and not item.is_demo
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
        if system_type:
            normalized_type = system_type.strip().upper()
            items = [
                item
                for item in items
                if (item.system_type or "").strip().upper() == normalized_type
            ]
        items = sorted(items, key=lambda item: (item.code.lower(), item.brand.lower()))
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
                    is_favorite=True,
                )
                for item in items
            ],
            total=len(items),
            page=1,
            page_size=max(len(items), 1),
            units=["GLN", "LTR"],
            system_types=["1K", "2K"],
        )

    def list_history(self, customer: User) -> HistoryListResponse:
        favorite_ids = self._favorite_ids(customer.id)
        with session_scope() as db:
            rows = db.scalars(
                select(FormulaHistory)
                .where(FormulaHistory.customer_id == uuid.UUID(customer.id))
                .order_by(FormulaHistory.viewed_at.desc())
            ).all()
            history_rows = [
                (str(row.id), str(row.formula_id), row.target_volume, row.viewed_at) for row in rows
            ]
        tinters_by_id = catalog_service._tinters_by_id()
        formulas = {
            item.id: item
            for item in catalog_repository.list_formulas()
            if self._is_customer_visible(item, tinters_by_id)
        }
        items: list[HistoryItem] = []
        for history_id, formula_id, target_volume, viewed_at in history_rows:
            formula = formulas.get(formula_id)
            if formula is None:
                continue
            items.append(
                HistoryItem(
                    id=history_id,
                    formula=self._summary(formula, favorite_ids),
                    target_volume=target_volume,
                    viewed_at=viewed_at,
                )
            )
        with session_scope() as db:
            mix_records = db.scalars(
                select(CustomerCustomMixRecord)
                .options(selectinload(CustomerCustomMixRecord.lines))
                .where(
                    CustomerCustomMixRecord.customer_id == uuid.UUID(customer.id),
                    CustomerCustomMixRecord.hidden_from_history.is_(False),
                )
                .order_by(CustomerCustomMixRecord.updated_at.desc())
            ).all()
            created_formulas = [self._custom_mix_public(record) for record in mix_records]

        return HistoryListResponse(
            items=items,
            created_formulas=created_formulas,
            total=len(items) + len(created_formulas),
        )

    def clear_history(self, customer: User) -> ClearHistoryResponse:
        customer_uuid = uuid.UUID(customer.id)
        with session_scope() as db:
            deleted_views = db.execute(
                delete(FormulaHistory).where(FormulaHistory.customer_id == customer_uuid)
            ).rowcount or 0
            hidden_mixes = db.execute(
                update(CustomerCustomMixRecord)
                .where(
                    CustomerCustomMixRecord.customer_id == customer_uuid,
                    CustomerCustomMixRecord.hidden_from_history.is_(False),
                )
                .values(hidden_from_history=True)
            ).rowcount or 0
        return ClearHistoryResponse(
            cleared_views=int(deleted_views),
            cleared_formula_entries=int(hidden_mixes),
            message="History cleared successfully.",
        )

    def dashboard(self, customer: User) -> CustomerDashboardResponse:
        favorites = self.list_favorites(customer)
        favorite_tinters = self.list_favorite_tinters(customer)
        custom_mixes = self.list_custom_mixes(customer)
        saved_personal_count = sum(1 for mix in custom_mixes.items if mix.is_favorite)
        history = self.list_history(customer)
        recent: list[ShadeSummary] = []
        seen: set[str] = set()
        for item in history.items:
            if item.formula.id in seen:
                continue
            seen.add(item.formula.id)
            recent.append(item.formula)
            if len(recent) == 6:
                break
        return CustomerDashboardResponse(
            welcome_name=customer.full_name,
            recent_formulas=recent,
            favorite_formulas=favorites.items[:6],
            history_count=history.total,
            favorite_count=favorites.total + saved_personal_count,
            favorite_tinter_count=favorite_tinters.total,
        )

    def download_pdf(self, customer: User, formula_id: str, target_volume: float | None = None) -> tuple[bytes, str]:
        formula = self.get_formula(customer, formula_id, target_volume=target_volume, record=True)
        pdf = build_formula_pdf(formula, include_costing=True, include_purchase=False)
        catalog_service._record("formula_download", formula.name, customer)
        filename = f"{formula.color_code}-v{formula.version}.pdf".replace(" ", "-")
        return pdf, filename

    def _custom_mix_public(self, record: CustomerCustomMixRecord) -> CustomerCustomMixPublic:
        lines: list[CustomerCustomMixLinePublic] = []
        total_weight = 0.0
        total_volume = 0.0
        estimated_cost = 0.0
        for line in record.lines:
            weight = float(line.weight_g)
            gravity = float(line.specific_gravity)
            price = float(line.selling_price_per_liter)
            volume = weight / (gravity * 1000)
            cost = volume * price
            total_weight += weight
            total_volume += volume
            estimated_cost += cost
            lines.append(
                CustomerCustomMixLinePublic(
                    tinter_id=str(line.tinter_id) if line.tinter_id is not None else str(line.id),
                    tinter_code=line.tinter_code,
                    tinter_description=line.tinter_description,
                    system_type=getattr(line, "system_type", None),  # type: ignore[arg-type]
                    unit=line.unit,
                    ltr=float(line.ltr),
                    specific_gravity=gravity,
                    weight_g=round(weight, 4),
                    volume_l=round(volume, 6),
                    selling_price_per_liter=price,
                    estimated_cost=round(cost, 2),
                )
            )
        classified_types = {line.system_type for line in lines if line.system_type in ("1K", "2K")}
        mix_system_type = next(iter(classified_types)) if len(classified_types) == 1 else None
        return CustomerCustomMixPublic(
            id=str(record.id),
            name=record.name,
            system_type=mix_system_type,  # type: ignore[arg-type]
            is_favorite=bool(getattr(record, "is_favorite", False)),
            total_weight=round(total_weight, 4),
            total_volume=round(total_volume, 6),
            estimated_cost=round(estimated_cost, 2),
            created_at=record.created_at,
            updated_at=record.updated_at,
            lines=lines,
        )

    def set_custom_mix_favorite(
        self,
        customer: User,
        mix_id: str,
        saved: bool,
    ) -> CustomerCustomMixPublic:
        parsed_id = self._parse_customer_uuid(mix_id)
        with session_scope() as db:
            record = db.scalar(
                select(CustomerCustomMixRecord)
                .options(selectinload(CustomerCustomMixRecord.lines))
                .where(
                    CustomerCustomMixRecord.id == parsed_id,
                    CustomerCustomMixRecord.customer_id == uuid.UUID(customer.id),
                )
            )
            if record is None:
                raise HTTPException(status_code=404, detail="Custom mix not found.")
            record.is_favorite = saved
            db.flush()
            return self._custom_mix_public(record)

    def list_custom_mixes(self, customer: User) -> CustomerCustomMixListResponse:
        with session_scope() as db:
            records = db.scalars(
                select(CustomerCustomMixRecord)
                .options(selectinload(CustomerCustomMixRecord.lines))
                .where(CustomerCustomMixRecord.customer_id == uuid.UUID(customer.id))
                .order_by(CustomerCustomMixRecord.updated_at.desc())
            ).all()
            items = [self._custom_mix_public(record) for record in records]
        return CustomerCustomMixListResponse(items=items, total=len(items))

    def get_custom_mix(self, customer: User, mix_id: str) -> CustomerCustomMixPublic:
        parsed_id = self._parse_customer_uuid(mix_id)
        with session_scope() as db:
            record = db.scalar(
                select(CustomerCustomMixRecord)
                .options(selectinload(CustomerCustomMixRecord.lines))
                .where(
                    CustomerCustomMixRecord.id == parsed_id,
                    CustomerCustomMixRecord.customer_id == uuid.UUID(customer.id),
                )
            )
            if record is None:
                raise HTTPException(status_code=404, detail="Custom mix not found.")
            return self._custom_mix_public(record)

    def save_custom_mix(
        self,
        customer: User,
        payload: CustomerCustomMixWrite,
        mix_id: str | None = None,
    ) -> CustomerCustomMixPublic:
        customer_id = uuid.UUID(customer.id)
        parsed_id = self._parse_customer_uuid(mix_id) if mix_id else None
        tinters = {item.id: item for item in catalog_repository.list_tinters()}
        seen: set[str] = set()
        selected_tinters: list[Tinter] = []
        line_records: list[CustomerCustomMixLineRecord] = []
        for position, item in enumerate(payload.lines):
            tinter = tinters.get(item.tinter_id)
            if tinter is None or tinter.status != "active" or tinter.is_demo:
                raise HTTPException(status_code=422, detail="Choose active tinters from the live catalogue.")
            if tinter.id in seen:
                raise HTTPException(status_code=422, detail="Each tinter can only be selected once.")
            seen.add(tinter.id)
            selected_tinters.append(tinter)
            line_records.append(
                CustomerCustomMixLineRecord(
                    tinter_id=uuid.UUID(tinter.id),
                    tinter_code=tinter.code,
                    tinter_description=tinter.description,
                    system_type=tinter.system_type,
                    unit=tinter.unit,
                    ltr=tinter.ltr,
                    specific_gravity=tinter.specific_gravity,
                    selling_price_per_liter=tinter.price,
                    weight_g=item.weight_g,
                    position=position,
                )
            )
        ensure_compatible_system_types(selected_tinters)

        with session_scope() as db:
            record = None
            if parsed_id is not None:
                record = db.scalar(
                    select(CustomerCustomMixRecord)
                    .options(selectinload(CustomerCustomMixRecord.lines))
                    .where(
                        CustomerCustomMixRecord.id == parsed_id,
                        CustomerCustomMixRecord.customer_id == customer_id,
                    )
                )
                if record is None:
                    raise HTTPException(status_code=404, detail="Custom mix not found.")
                record.name = payload.name
                record.updated_at = _now()
                record.lines.clear()
                db.flush()
            else:
                record = CustomerCustomMixRecord(customer_id=customer_id, name=payload.name)
                db.add(record)
                db.flush()
            record.lines.extend(line_records)
            db.flush()
            return self._custom_mix_public(record)

    def delete_custom_mix(self, customer: User, mix_id: str) -> None:
        parsed_id = self._parse_customer_uuid(mix_id)
        with session_scope() as db:
            record = db.scalar(
                select(CustomerCustomMixRecord).where(
                    CustomerCustomMixRecord.id == parsed_id,
                    CustomerCustomMixRecord.customer_id == uuid.UUID(customer.id),
                )
            )
            if record is None:
                raise HTTPException(status_code=404, detail="Custom mix not found.")
            db.delete(record)

    def download_custom_mix_pdf(self, customer: User, mix_id: str) -> tuple[bytes, str]:
        mix = self.get_custom_mix(customer, mix_id)
        now = _now()
        pdf_formula = FormulaPublic(
            id=mix.id,
            family_id=mix.id,
            name=mix.name,
            car_brand="Customer custom mix",
            color_name=mix.name,
            color_code="CUSTOM",
            color_description="Customer-owned recipe; not an official WATAN formula.",
            color_hex="#3DDC55",
            version=1,
            version_date=now.date().isoformat(),
            base_volume=mix.total_volume or 0.001,
            status="draft",
            total_weight=mix.total_weight,
            total_volume=mix.total_volume,
            tinter_count=len(mix.lines),
            is_demo=False,
            created_at=mix.created_at,
            updated_at=mix.updated_at,
            lines=[
                FormulaLinePublic(
                    tinter_id=line.tinter_id,
                    tinter_code=line.tinter_code,
                    tinter_name=line.tinter_description,
                    system_type=line.system_type,
                    unit=line.unit,
                    ltr=line.ltr,
                    specific_gravity=line.specific_gravity,
                    weight_g=line.weight_g,
                    volume_l=line.volume_l,
                    selling_rate=line.selling_price_per_liter,
                    selling_amount=line.estimated_cost,
                )
                for line in mix.lines
            ],
            costing=FormulaCosting(
                purchase_cost=None,
                selling_price=mix.estimated_cost,
                profit=None,
                profit_margin=None,
            ),
        )
        pdf = build_formula_pdf(pdf_formula, include_costing=True, include_purchase=False)
        return pdf, f"custom-mix-{mix.id[:8]}.pdf"

    @staticmethod
    def _parse_customer_uuid(value: str | None) -> uuid.UUID:
        try:
            return uuid.UUID(str(value))
        except (TypeError, ValueError):
            raise HTTPException(status_code=404, detail="Custom mix not found.") from None


customer_catalog_service = CustomerCatalogService()
