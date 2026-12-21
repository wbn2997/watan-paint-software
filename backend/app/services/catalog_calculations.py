from app.models.catalog import Formula, FormulaLine, Tinter


def line_volume_l(weight_g: float, specific_gravity: float) -> float:
    if specific_gravity <= 0:
        raise ValueError("Specific gravity must be greater than zero.")
    if weight_g < 0:
        raise ValueError("Weight cannot be negative.")
    return weight_g / (specific_gravity * 1000)


def round_volume(value: float) -> float:
    return round(value, 6)


def round_money(value: float) -> float:
    return round(value, 2)


def formula_name(car_brand: str, color_name: str) -> str:
    return f"{car_brand.strip()} {color_name.strip()}".strip()


def compute_formula_totals(
    formula: Formula,
    tinters_by_id: dict[str, Tinter],
) -> dict:
    lines = []
    total_weight = 0.0
    total_volume = 0.0
    purchase_cost = 0.0
    selling_price = 0.0

    for line in formula.lines:
        tinter = tinters_by_id.get(line.tinter_id)
        if tinter is None:
            raise ValueError("A formula line references a missing tinter.")
        volume_l = line_volume_l(line.weight_g, tinter.specific_gravity)
        purchase_rate = tinter.purchase_rate if tinter.purchase_rate else tinter.price
        selling_rate = tinter.price if tinter.price else tinter.selling_rate
        line_purchase = volume_l * purchase_rate
        line_selling = volume_l * selling_rate
        total_weight += line.weight_g
        total_volume += volume_l
        purchase_cost += line_purchase
        selling_price += line_selling
        lines.append(
            {
                "tinter_id": tinter.id,
                "tinter_code": tinter.code,
                "tinter_name": tinter.description,
                "specific_gravity": tinter.specific_gravity,
                "weight_g": round(line.weight_g, 4),
                "volume_l": round_volume(volume_l),
                "price": selling_rate,
                "purchase_rate": purchase_rate,
                "selling_rate": selling_rate,
                "purchase_cost": round_money(line_purchase),
                "selling_amount": round_money(line_selling),
            }
        )

    profit = selling_price - purchase_cost
    margin = (profit / selling_price * 100) if selling_price > 0 else 0.0

    discount_percent = max(0.0, min(100.0, float(getattr(formula, "discount_percent", 0.0) or 0.0)))
    discount_amount = selling_price * (discount_percent / 100.0)
    final_selling_price = selling_price - discount_amount
    profit_after_discount = final_selling_price - purchase_cost
    margin_after_discount = (
        (profit_after_discount / final_selling_price * 100.0)
        if final_selling_price > 0
        else 0.0
    )

    return {
        "lines": lines,
        "total_weight": round(total_weight, 4),
        "total_volume": round_volume(total_volume),
        "tinter_count": len(formula.lines),
        "purchase_cost": round_money(purchase_cost),
        "selling_price": round_money(selling_price),
        "profit": round_money(profit),
        "profit_margin": round(margin, 2),
        "discount_percent": round(discount_percent, 2),
        "discount_amount": round_money(discount_amount),
        "final_selling_price": round_money(final_selling_price),
        "profit_after_discount": round_money(profit_after_discount),
        "profit_margin_after_discount": round(margin_after_discount, 2),
    }


def clone_lines(lines: list[FormulaLine]) -> list[FormulaLine]:
    return [FormulaLine(tinter_id=line.tinter_id, weight_g=line.weight_g) for line in lines]
