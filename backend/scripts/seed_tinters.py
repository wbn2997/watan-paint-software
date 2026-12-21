"""Automated, idempotent database seeding script for NUMIX and NCR tinters.

Preserves original manufacturer tinter codes exactly as printed in the PDF
(no NUMIX/NCR/1K/2K prefixes), relying on the composite unique constraint
uq_tinters_brand_system_type_code (brand, system_type, code).

Ambiguous OCR code records from the scanned PDF are held out by default and
reported separately for manual confirmation rather than auto-approved.

Usage (from backend/):
    # 1. Run Alembic migration first (creates uq_tinters_brand_system_type_code):
    .\\.venv\\Scripts\\python.exe -m alembic upgrade head

    # 2. Dry-run validation (no DB writes):
    .\\.venv\\Scripts\\python.exe scripts\\seed_tinters.py --dry-run

    # 3. Seed verified tinters (137 unambiguous records; holds 13 OCR-ambiguous):
    .\\.venv\\Scripts\\python.exe scripts\\seed_tinters.py

    # 4. Optional: include OCR-verified records after confirming them:
    .\\.venv\\Scripts\\python.exe scripts\\seed_tinters.py --include-ambiguous
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.db.session import SessionLocal
from app.models.catalog_orm import FormulaLineRecord, FormulaRecord, TinterRecord
from app.schemas.catalog import TinterWrite


@dataclass(frozen=True)
class TinterSeedRow:
    code: str
    description: str
    brand: str
    category: str
    system_type: str  # "1K" | "2K"
    unit: str  # "GLN" | "LTR"
    ltr: float
    specific_gravity: float
    estimated_price: float  # TEMPORARY ESTIMATE — PDF contains no pricing
    pdf_printed_code: str | None = None
    ocr_note: str | None = None

    @property
    def composite_key(self) -> tuple[str, str, str]:
        return (self.brand, self.system_type, self.code)


# TEMPORARY ESTIMATED placeholder prices (PKR / liter) because the source
# PDF does not contain pricing. Replace with official price-list rates.
ESTIMATED_PRICE_BY_GROUP: dict[tuple[str, str], float] = {
    ("1K", "Solid"): 1200.00,
    ("1K", "Metallic"): 1800.00,
    ("1K", "Pearl & Xirallic"): 2400.00,
    ("2K", "Solid"): 1500.00,
    ("2K", "Metallic"): 2100.00,
}


def _row(
    brand: str,
    system_type: str,
    category: str,
    code: str,
    description: str,
    unit: str,
    ltr: float,
    specific_gravity: float,
    *,
    pdf_printed_code: str | None = None,
    ocr_note: str | None = None,
) -> TinterSeedRow:
    normalized_code = code.strip().upper().replace(" ", "")
    return TinterSeedRow(
        code=normalized_code,
        description=description.strip(),
        brand=brand,
        category=category,
        system_type=system_type,
        unit=unit,
        ltr=ltr,
        specific_gravity=specific_gravity,
        estimated_price=ESTIMATED_PRICE_BY_GROUP[(system_type, category)],
        pdf_printed_code=pdf_printed_code,
        ocr_note=ocr_note,
    )


# ---------------------------------------------------------------------------
# 137 Verified, Unambiguous Color Tinters (original manufacturer codes)
# ---------------------------------------------------------------------------
VERIFIED_TINTERS: list[TinterSeedRow] = [
    # === NUMIX 1K (BASE COAT) - SOLID COLORS (39 verified; 1 OCR-ambiguous held) ===
    _row("NUMIX", "1K", "Solid", "100", "WHITE", "GLN", 3.60, 1.18),
    _row("NUMIX", "1K", "Solid", "101", "WHITE TRANSPARENT", "LTR", 1.00, 1.05),
    _row("NUMIX", "1K", "Solid", "200", "DEEP BLACK", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Solid", "243", "TRANSPARENT BLACK", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Solid", "244", "MIXING BLACK", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Solid", "317", "VIOLET TRANSPARENT", "GLN", 3.60, 0.97),
    _row("NUMIX", "1K", "Solid", "400", "JET BLACK", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Solid", "408", "DARK BLUE TRANSPARENT REDDISH", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Solid", "414", "DARK BLUE TRANSPARENT GREENISH", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Solid", "416", "BRIGHT BLUE TRANSPARENT", "GLN", 3.60, 0.97),
    _row("NUMIX", "1K", "Solid", "433", "BLUE VIOLET TRANSPARENT", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Solid", "457", "BLUE TRANSPARENT", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Solid", "523", "DARK GREEN TRANSPARENT", "GLN", 3.60, 1.00),
    _row("NUMIX", "1K", "Solid", "567", "GREEN TRANSPARENT", "LTR", 1.00, 1.03),
    _row("NUMIX", "1K", "Solid", "616", "RED YELLOW", "LTR", 1.00, 1.03),
    _row("NUMIX", "1K", "Solid", "670", "YELLOW TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "676", "YELLOW GREEN TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "677", "DARK OXIDE YELLOW TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "679", "LIGHT YELLOW", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "685", "LIGHT OXIDE YELLOW", "GLN", 3.60, 1.07),
    _row("NUMIX", "1K", "Solid", "697", "ORANGE YELLOW TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "703", "RED BROWN TRANSPARENT", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Solid", "705", "RED OXIDE DARK", "LTR", 1.00, 1.15),
    _row("NUMIX", "1K", "Solid", "706", "RED OXIDE LIGHT", "LTR", 1.00, 1.01),
    _row("NUMIX", "1K", "Solid", "725", "DARK RED OXIDE TRANSPARENT", "GLN", 3.60, 1.01),
    _row("NUMIX", "1K", "Solid", "726", "RED TRANSPARENT", "LTR", 1.00, 0.99),
    _row("NUMIX", "1K", "Solid", "735", "DARK ORANGE", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Solid", "750", "RED SEMI TRANSPARENT", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Solid", "765", "VIOLET RED TRANSPARENT", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Solid", "770", "RED SEMI TRANSPARENT", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Solid", "780", "RED MAROON TRANSPARENT", "LTR", 1.00, 0.99),
    _row("NUMIX", "1K", "Solid", "782", "RED MAROON TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "783", "BRIGHT MAROON TRANSPARENT", "GLN", 3.60, 1.00),
    _row("NUMIX", "1K", "Solid", "784", "ORANGE RED", "LTR", 1.00, 1.03),
    _row("NUMIX", "1K", "Solid", "785", "RED ORANGE", "LTR", 1.00, 0.99),
    _row("NUMIX", "1K", "Solid", "786", "ORANGE RED TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "795", "BRILLIANT RED", "LTR", 1.00, 1.00),
    _row("NUMIX", "1K", "Solid", "797", "RED OXIDE SEMI TRANSPARENT", "LTR", 1.00, 1.03),
    _row("NUMIX", "1K", "Solid", "798", "BRILLIANT RED TRANSPARENT", "LTR", 1.00, 0.98),

    # === NUMIX 1K (BASE COAT) - SILVER METALLIC (11 verified; 1 OCR-ambiguous held) ===
    _row("NUMIX", "1K", "Metallic", "800MC", "MEDIUM COARSE SILVER", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Metallic", "801C", "COARSE SILVER", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Metallic", "802VC", "VERY COARSE SILVER", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Metallic", "804CB", "COARSE BRILLIANT SILVER", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Metallic", "805EC", "EXTRA COARSE SILVER", "GLN", 3.60, 0.97),
    _row("NUMIX", "1K", "Metallic", "806VCB", "COARSE VERY BRILLIANT SILVER", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Metallic", "807FVB", "FINE VERY BRILLIANT SILVER", "GLN", 3.60, 0.98),
    _row("NUMIX", "1K", "Metallic", "808ECB", "EXTRA COARSE BRILLIANT SILVER", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Metallic", "809YGM", "YELLOW GOLD METALLIC", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Metallic", "810RCM", "RED COPPER METALLIC", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Metallic", "811VCB", "VERY COARSE BRIGHT METALLIC", "LTR", 1.00, 0.98),

    # === NUMIX 1K (BASE COAT) - PEARL AND XIRALLIC (19 verified; 8 OCR-ambiguous held) ===
    _row("NUMIX", "1K", "Pearl & Xirallic", "900GP", "GOLD PEARL EFFECT", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Pearl & Xirallic", "902BRPMC", "BROWN PEARL MEDIUM COARSE", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "903WP", "WHITE PEARL", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Pearl & Xirallic", "904BP", "BLUE PEARL", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Pearl & Xirallic", "906RP", "RED PEARL", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "907BSP", "BLUE SILVER PEARL", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "908GPCT", "GREEN PEARL COARSE TRANSPARENT", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "909VP", "VIOLET PEARL", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Pearl & Xirallic", "910GPFT", "GREEN PEARL FINE TRANSPARENT", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "915GPC", "GREEN PEARL COARSE", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "916GBP", "GREEN BLUE PEARL", "LTR", 1.00, 0.96),
    _row("NUMIX", "1K", "Pearl & Xirallic", "917DBRP", "DARK BROWN PEARL", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "918WPEF", "WHITE PEARL EXTRA FINE", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "920XGO", "XIRALLIC GOLD FINE", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "922XRD", "XIRALLIC RADIANT RED", "LTR", 1.00, 0.97),
    _row("NUMIX", "1K", "Pearl & Xirallic", "923XGR", "XIRALLIC STILLER GREEN", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Pearl & Xirallic", "924XBL", "XIRALLIC GALAXY BLUE", "LTR", 1.00, 0.98),
    _row("NUMIX", "1K", "Pearl & Xirallic", "926RPF", "RED PEARL FINE", "LTR", 1.00, 0.99),
    _row("NUMIX", "1K", "Pearl & Xirallic", "N1001", "TURQUOISE RED STREAM", "LTR", 0.50, 0.97),

    # === NUMIX 2K (TOPCOAT) - SOLID COLORS (29 verified; 2 OCR-ambiguous held) ===
    _row("NUMIX", "2K", "Solid", "100", "WHITE", "GLN", 3.60, 1.28),
    _row("NUMIX", "2K", "Solid", "224", "DEEP BLACK", "LTR", 1.00, 0.98),
    _row("NUMIX", "2K", "Solid", "244", "MIXING BLACK", "GLN", 3.60, 0.98),
    _row("NUMIX", "2K", "Solid", "317", "VIOLET TRANSPARENT", "LTR", 1.00, 0.99),
    _row("NUMIX", "2K", "Solid", "400", "JET BLACK", "GLN", 3.60, 1.01),
    _row("NUMIX", "2K", "Solid", "403", "BERLINER BLUE", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Solid", "440", "DARK BLUE TRANSPARENT", "GLN", 3.60, 0.96),
    _row("NUMIX", "2K", "Solid", "457", "BLUE TRANSPARENT", "GLN", 3.60, 1.01),
    _row("NUMIX", "2K", "Solid", "616", "RED YELLOW", "LTR", 1.00, 1.08),
    _row("NUMIX", "2K", "Solid", "627", "LIGHT CHROME YELLOW", "GLN", 3.60, 1.46),
    _row("NUMIX", "2K", "Solid", "632", "YELLOW TRANSPARENT", "LTR", 1.00, 1.03),
    _row("NUMIX", "2K", "Solid", "637", "CHROME YELLOW", "GLN", 3.60, 1.22),
    _row("NUMIX", "2K", "Solid", "653", "BRIGHT YELLOW TRANSPARENT", "LTR", 1.00, 1.16),
    _row("NUMIX", "2K", "Solid", "675", "BRIGHT YELLOW TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Solid", "677", "DARK OXIDE YELLOW TRANSPARENT", "LTR", 1.00, 1.03),
    _row("NUMIX", "2K", "Solid", "679", "LIGHT YELLOW", "LTR", 1.00, 1.01),
    _row("NUMIX", "2K", "Solid", "685", "LIGHT OXIDE YELLOW", "GLN", 3.60, 1.09),
    _row("NUMIX", "2K", "Solid", "697", "ORANGE YELLOW TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Solid", "703", "RED BROWN TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Solid", "723", "RED OXIDE TRANSPARENT", "LTR", 1.00, 1.15),
    _row("NUMIX", "2K", "Solid", "735", "DARK ORANGE", "LTR", 1.00, 1.01),
    _row("NUMIX", "2K", "Solid", "736", "RED ORANGE", "GLN", 3.60, 1.08),
    _row("NUMIX", "2K", "Solid", "765", "VIOLET RED TRANSPARENT", "GLN", 3.60, 0.99),
    _row("NUMIX", "2K", "Solid", "782", "RED MAROON TRANSPARENT", "LTR", 1.00, 0.99),
    _row("NUMIX", "2K", "Solid", "783", "BRIGHT MAROON TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Solid", "784", "ORANGE RED", "LTR", 1.00, 1.05),
    _row("NUMIX", "2K", "Solid", "786", "ORANGE RED TRANSPARENT", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Solid", "795", "BRILLIANT RED", "GLN", 3.60, 1.00),
    _row("NUMIX", "2K", "Solid", "796", "RED OXIDE YELLOWISH", "LTR", 1.00, 1.09),

    # === NUMIX 2K (TOPCOAT) - METALLIC COLORS (3 verified; 1 OCR-ambiguous held) ===
    _row("NUMIX", "2K", "Metallic", "800MC", "MEDIUM COARSE SILVER", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Metallic", "802VC", "VERY COARSE SILVER", "LTR", 1.00, 1.00),
    _row("NUMIX", "2K", "Metallic", "803MCB", "MEDIUM COARSE BRILLIANT SILVER", "LTR", 1.00, 0.99),

    # === NCR 1K - BASE COAT (21 verified) ===
    _row("NCR", "1K", "Solid", "100", "White", "GLN", 3.60, 1.22),
    _row("NCR", "1K", "Solid", "101", "Yellow Gold", "GLN", 3.60, 1.00),
    _row("NCR", "1K", "Solid", "102", "Red Violet", "GLN", 3.60, 1.00),
    _row("NCR", "1K", "Solid", "103", "Lemon Yellow", "GLN", 3.60, 1.00),
    _row("NCR", "1K", "Solid", "105", "Magenta", "GLN", 3.60, 0.98),
    _row("NCR", "1K", "Solid", "106", "Yellow Oxide", "GLN", 3.60, 1.08),
    _row("NCR", "1K", "Solid", "109", "Yellow Chrome", "GLN", 3.60, 1.16),
    _row("NCR", "1K", "Solid", "112", "Black", "GLN", 3.60, 0.98),
    _row("NCR", "1K", "Metallic", "114", "Silver Metallic Very Coarse", "GLN", 3.60, 0.95),
    _row("NCR", "1K", "Metallic", "115", "Silver Metallic Medium Coarse", "GLN", 3.60, 0.95),
    _row("NCR", "1K", "Solid", "116", "Dark Red", "GLN", 3.60, 1.00),
    _row("NCR", "1K", "Metallic", "118", "Silver Extra Very Coarse", "GLN", 3.60, 0.98),
    _row("NCR", "1K", "Metallic", "121", "Fine Metallic", "GLN", 3.60, 0.95),
    _row("NCR", "1K", "Metallic", "122", "Brilliant Metallic", "GLN", 3.60, 0.95),
    _row("NCR", "1K", "Solid", "123", "Jet Black", "GLN", 3.60, 0.98),
    _row("NCR", "1K", "Metallic", "124", "Silver Metallic Fine", "GLN", 3.60, 0.95),
    _row("NCR", "1K", "Solid", "131", "Violet", "GLN", 3.60, 0.98),
    _row("NCR", "1K", "Pearl & Xirallic", "153", "Pearl Coarse Gold", "LTR", 1.00, 0.98),
    _row("NCR", "1K", "Pearl & Xirallic", "154", "Pearl Coarse Red", "LTR", 1.00, 0.98),
    _row("NCR", "1K", "Pearl & Xirallic", "155", "Pearl Fine White", "LTR", 1.00, 0.98),
    _row("NCR", "1K", "Pearl & Xirallic", "156", "Pearl Coarse White", "LTR", 1.00, 0.98),

    # === NCR 2K - TOPCOAT (15 verified) ===
    _row("NCR", "2K", "Solid", "100", "White", "GLN", 3.60, 1.28),
    _row("NCR", "2K", "Solid", "105", "Magenta", "GLN", 3.60, 1.00),
    _row("NCR", "2K", "Solid", "108", "Blue", "GLN", 3.60, 1.03),
    _row("NCR", "2K", "Solid", "104", "Red Oxide", "GLN", 3.60, 1.07),
    _row("NCR", "2K", "Solid", "103", "Lemon Yellow", "GLN", 3.60, 1.27),
    _row("NCR", "2K", "Solid", "102", "Red Violet", "GLN", 3.60, 1.00),
    _row("NCR", "2K", "Solid", "116", "Dark Red", "GLN", 3.60, 1.00),
    _row("NCR", "2K", "Solid", "117", "Light Red", "GLN", 3.60, 0.99),
    _row("NCR", "2K", "Metallic", "121", "Fine Metallic", "GLN", 3.60, 0.98),
    _row("NCR", "2K", "Metallic", "122", "Brilliant Metallic", "GLN", 3.60, 0.98),
    _row("NCR", "2K", "Solid", "123", "Jet Black", "GLN", 3.60, 1.00),
    _row("NCR", "2K", "Solid", "131", "Violet", "GLN", 3.60, 1.00),
    _row("NCR", "2K", "Solid", "630", "Radiant Yellow", "LTR", 1.00, 1.01),
    _row("NCR", "2K", "Solid", "650", "Radiant Red", "LTR", 1.00, 1.01),
    _row("NCR", "2K", "Solid", "755", "Radiant Magenta", "LTR", 1.00, 1.01),
]

# ---------------------------------------------------------------------------
# 13 OCR-Ambiguous Code Records — HELD OUT BY DEFAULT (not auto-approved)
# Pass --include-ambiguous ONLY after manually confirming against original PDF.
# ---------------------------------------------------------------------------
AMBIGUOUS_OCR_TINTERS: list[TinterSeedRow] = [
    _row(
        "NUMIX", "1K", "Solid", "653", "BRIGHT YELLOW", "LTR", 1.00, 1.06,
        pdf_printed_code="6S 3", ocr_note="PDF printed '6S 3' (likely 653).",
    ),
    _row(
        "NUMIX", "1K", "Metallic", "803MCB", "MEDIUM COARSE BRIGHT SILVER", "LTR", 1.00, 0.97,
        pdf_printed_code="8O3MC8", ocr_note="PDF printed '8O3MC8' (likely 803MCB).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "901BRPF", "BROWN PEARL FINE", "LTR", 1.00, 0.98,
        pdf_printed_code="9018RPF", ocr_note="PDF printed '9018RPF' (likely 901BRPF).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "905YPE", "YELLOW PEARL COARSE", "LTR", 1.00, 0.98,
        pdf_printed_code="9O5YPE", ocr_note="PDF printed '9O5YPE' (likely 905YPE).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "911PP", "PINK PEARL", "LTR", 1.00, 0.97,
        pdf_printed_code="9T1PP", ocr_note="PDF printed '9T1PP' (likely 911PP).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "912ORP", "ORANGE PEARL", "LTR", 1.00, 0.96,
        pdf_printed_code="9120RP", ocr_note="PDF printed '9120RP' (likely 912ORP).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "913YPE", "YELLOW PEARL FINE", "LTR", 1.00, 0.97,
        pdf_printed_code="9T3YPE", ocr_note="PDF printed '9T3YPE' (likely 913YPE).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "914BGP", "BLUE GREEN PEARL", "LTR", 1.00, 0.96,
        pdf_printed_code="9148GP", ocr_note="PDF printed '9148GP' (likely 914BGP).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "919WPF", "WHITE PEARL FINE", "LTR", 1.00, 0.97,
        pdf_printed_code="9T9WPF", ocr_note="PDF printed '9T9WPF' (likely 919WPF).",
    ),
    _row(
        "NUMIX", "1K", "Pearl & Xirallic", "921XSL", "XIRALLIC SILVER FINE", "LTR", 1.00, 0.96,
        pdf_printed_code="92TXSL", ocr_note="PDF printed '92TXSL' (likely 921XSL).",
    ),
    _row(
        "NUMIX", "2K", "Solid", "523", "DARK GREEN TRANSPARENT", "LTR", 1.00, 0.98,
        pdf_printed_code="S 23", ocr_note="PDF printed 'S 23' (likely 523).",
    ),
    _row(
        "NUMIX", "2K", "Solid", "567", "GREEN TRANSPARENT", "LTR", 1.00, 1.02,
        pdf_printed_code="S67", ocr_note="PDF printed 'S67' (likely 567).",
    ),
    _row(
        "NUMIX", "2K", "Metallic", "801C", "COARSE SILVER", "LTR", 1.00, 1.00,
        pdf_printed_code="80TC", ocr_note="PDF printed '80TC' / 'COARSE' (likely 801C).",
    ),
]

ALL_EXTRACTED_TINTERS: list[TinterSeedRow] = [*VERIFIED_TINTERS, *AMBIGUOUS_OCR_TINTERS]

EXCLUDED_NON_TINTERS: list[tuple[str, str, str]] = [
    ("NUMIX 1K", "LC-6", "LACQUER CLEAR (clear coat / binder)"),
    ("NUMIX 1K", "LS-7", "LACQUER SLURRY (binder / slurry)"),
    ("NUMIX 1K", "LS-9", "LACQUER SLURRY STRONGE (binder / slurry)"),
    ("NUMIX 1K", "LS16", "EXTENDER (additive)"),
    ("NUMIX 2K", "MA-4", "MATTING AGENT (additive)"),
    ("NUMIX PRIMERS", "(no code)", "2K Acrylic Primer & Hardener, Hardener, Plastic Primer, 1K Acrylic Primer (4 rows)"),
    ("NUMIX 2K CLEAR & HARDENER", "700 / Fast Dry / MATT / 2030 / L20 / LTO", "Clears & Hardeners (7 rows)"),
    ("NUMIX 2K THINNER", "202 / 204", "2K Thinner Fast & Slow (2 rows)"),
    ("NUMIX ANCILLARIES", "various", "Antisilicon, Retarder, Spot Repair Solvent, Cleaner, Plastisizer, Putty, Fiber Glass, Vinyl Gravel Guard (9 rows)"),
    ("NCR 1K", "AK150", "Lacquer Clear (clear coat)"),
    ("NCR CLEAR & HARDENER", "(no code)", "Clear Lacquer plus Hardener, Hardener, NCR Thinner, NCR Hardener (4 rows)"),
]


def validate_rows(rows: list[TinterSeedRow]) -> list[tuple[str, str]]:
    """Validate rows against TinterWrite and composite uniqueness (brand, system_type, code)."""
    failures: list[tuple[str, str]] = []
    seen_keys: set[tuple[str, str, str]] = set()
    for row in rows:
        if row.code.startswith(("NUMIX-", "NCR-", "1K-", "2K-")):
            failures.append((row.code, "Code must not be prefixed with brand or system type."))
            continue
        if row.composite_key in seen_keys:
            failures.append((str(row.composite_key), "Duplicate (brand, system_type, code) inside dataset"))
            continue
        seen_keys.add(row.composite_key)
        try:
            TinterWrite(
                code=row.code,
                description=row.description,
                brand=row.brand,
                system_type=row.system_type,  # type: ignore[arg-type]
                unit=row.unit,  # type: ignore[arg-type]
                ltr=Decimal(f"{row.ltr:.3f}"),
                specific_gravity=Decimal(f"{row.specific_gravity:.4f}"),
                price=Decimal(f"{row.estimated_price:.2f}"),
                status="active",
            )
        except Exception as exc:  # noqa: BLE001
            failures.append((f"{row.brand}/{row.system_type}/{row.code}", str(exc)))
    return failures


def seed_tinters(dry_run: bool = False, include_ambiguous: bool = False) -> int:
    # Always validate all 150 extracted records against the schema & composite key
    all_errors = validate_rows(ALL_EXTRACTED_TINTERS)
    if all_errors:
        print("SCHEMA / COMPOSITE-KEY VALIDATION FAILED:")
        for key, msg in all_errors:
            print(f"  - {key}: {msg}")
        return 1

    target_rows = ALL_EXTRACTED_TINTERS if include_ambiguous else VERIFIED_TINTERS
    held_rows = [] if include_ambiguous else AMBIGUOUS_OCR_TINTERS

    code_counts = Counter(r.code for r in ALL_EXTRACTED_TINTERS)
    shared_codes = sorted(code for code, count in code_counts.items() if count > 1)

    if dry_run:
        count_1k_all = sum(1 for r in ALL_EXTRACTED_TINTERS if r.system_type == "1K")
        count_2k_all = sum(1 for r in ALL_EXTRACTED_TINTERS if r.system_type == "2K")
        count_1k_ready = sum(1 for r in target_rows if r.system_type == "1K")
        count_2k_ready = sum(1 for r in target_rows if r.system_type == "2K")
        print("=== DRY RUN (NO DATABASE WRITES) ===")
        print(f"Total color tinters extracted & validated : {len(ALL_EXTRACTED_TINTERS)} ({count_1k_all} x 1K, {count_2k_all} x 2K)")
        print(f"  Ready to seed (unambiguous)             : {len(target_rows)} ({count_1k_ready} x 1K, {count_2k_ready} x 2K)")
        print(f"  Held for OCR confirmation (skipped)     : {len(held_rows)}")
        print(f"  Shared original codes across brand/type : {len(shared_codes)} (e.g. {', '.join(shared_codes[:10])}...)")
        print(f"  Excluded non-tinter groups              : {len(EXCLUDED_NON_TINTERS)} (32 rows)")
        print("  Pricing note                            : All prices are TEMPORARY ESTIMATES.")

        if SessionLocal is not None:
            db = SessionLocal()
            try:
                existing_tinters = db.scalars(select(TinterRecord)).all()
                formula_count = db.scalar(select(func.count(FormulaRecord.id))) or 0
                line_count = db.scalar(select(func.count(FormulaLineRecord.id))) or 0
                print(f"\nCurrent DB check (read-only):")
                print(f"  Existing tinters preserved : {len(existing_tinters)} ({[(t.brand, t.system_type, t.code) for t in existing_tinters]})")
                print(f"  Existing formulas / lines  : {formula_count} formulas, {line_count} formula lines (FKs intact)")
            finally:
                db.close()

        if held_rows:
            print("\nOCR-ambiguous codes held out (NOT auto-approved):")
            for row in held_rows:
                print(f"  - [{row.brand} {row.system_type}] PDF='{row.pdf_printed_code}' -> suggested '{row.code}' ({row.description})")
        return 0

    if SessionLocal is None:
        print("ERROR: DATABASE_URL is not configured in backend/.env.")
        return 1

    inserted_1k = 0
    inserted_2k = 0
    skipped_duplicates: list[tuple[str, str, str]] = []
    failed_records: list[tuple[str, str]] = []

    db = SessionLocal()
    try:
        existing_keys = {
            (row.brand, row.system_type, row.code)
            for row in db.scalars(select(TinterRecord)).all()
        }

        for row in target_rows:
            if row.composite_key in existing_keys:
                skipped_duplicates.append(row.composite_key)
                continue

            try:
                with db.begin_nested():
                    record = TinterRecord(
                        code=row.code,
                        name=row.description[:160],
                        description=row.description,
                        brand=row.brand,
                        category=row.category,
                        system_type=row.system_type,
                        unit=row.unit,
                        ltr=Decimal(f"{row.ltr:.3f}"),
                        specific_gravity=Decimal(f"{row.specific_gravity:.4f}"),
                        price=Decimal(f"{row.estimated_price:.2f}"),
                        purchase_rate=row.estimated_price,
                        selling_rate=row.estimated_price,
                        status="active",
                        is_demo=False,
                    )
                    db.add(record)
                    db.flush()
                existing_keys.add(row.composite_key)
                if row.system_type == "1K":
                    inserted_1k += 1
                else:
                    inserted_2k += 1
            except IntegrityError:
                skipped_duplicates.append(row.composite_key)
            except Exception as exc:  # noqa: BLE001
                failed_records.append((f"{row.brand}/{row.system_type}/{row.code}", str(exc)))

        if failed_records:
            db.rollback()
            print("ERROR: One or more insertions failed; transaction rolled back.")
        else:
            db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    print("\n=== WATAN TINTER SEEDING REPORT ===")
    print(f"Total color tinters in document        : {len(ALL_EXTRACTED_TINTERS)}")
    print(f"1K records inserted                    : {inserted_1k}")
    print(f"2K records inserted                    : {inserted_2k}")
    print(f"Skipped duplicates (already in DB)     : {len(skipped_duplicates)}")
    print(f"Held ambiguous OCR records (skipped)   : {len(held_rows)}")
    print(f"Excluded non-tinter groups             : {len(EXCLUDED_NON_TINTERS)} (32 rows)")
    print(f"Failed records                         : {len(failed_records)}")
    print("Note: All seeded prices are TEMPORARY ESTIMATES (PDF contains no pricing).")

    if held_rows:
        print("\nHeld OCR-ambiguous records (re-run with --include-ambiguous once verified):")
        for row in held_rows:
            print(f"  - [{row.brand} {row.system_type}] PDF='{row.pdf_printed_code}' -> suggested '{row.code}' ({row.description})")

    if failed_records:
        print("\nFailed records:")
        for key, err in failed_records:
            print(f"  - {key}: {err}")
        return 1

    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Seed NUMIX & NCR 1K/2K tinters with original manufacturer codes."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate all 150 extracted records without writing to the database.",
    )
    parser.add_argument(
        "--include-ambiguous",
        action="store_true",
        help="Also include the 13 OCR-ambiguous code records after manual PDF verification.",
    )
    args = parser.parse_args()
    return seed_tinters(dry_run=args.dry_run, include_ambiguous=args.include_ambiguous)


if __name__ == "__main__":
    raise SystemExit(main())
