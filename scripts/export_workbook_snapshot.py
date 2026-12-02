"""Export the ZMG workbook as a typed local snapshot for the browser app.

This reuses the parsers in ``import_samtawi_report.py`` so the SQL import and
the local Excel mode describe exactly the same source rows. It is deterministic
and overwrites ``src/data/workbookSnapshot.ts`` on every run.

Usage:
    python -X utf8 scripts/export_workbook_snapshot.py [path/to/workbook.xlsx]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import openpyxl

import import_samtawi_report as importer


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src" / "data" / "workbookSnapshot.ts"


def number(value):
    """Keep JSON numeric output tidy without changing its value."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def verified(sheet: str, row: int) -> dict:
    return {"kind": "verified-source", "sheet": sheet, "row": row}


def optional(key: str, value) -> dict:
    return {} if value is None else {key: value}


def build_snapshot(source: Path) -> dict:
    workbook = openpyxl.load_workbook(source, data_only=True)
    source_name = source.name

    block_sheets = sorted(
        name for name in workbook.sheetnames if name.strip().startswith("ዶሮ block")
    )
    blocks = [
        importer.parse_block(workbook[name], f"Block {index + 1}")
        for index, name in enumerate(block_sheets)
    ]

    ingredient_sheet = "ግብዓት"
    maintenance_sheet = next(
        name for name in workbook.sheetnames if name.strip().startswith("መኖ ማቀነባበሪያ")
    )
    ingredients = importer.parse_ingredients(workbook[ingredient_sheet])
    maintenance = importer.parse_maintenance(workbook[maintenance_sheet])

    farm_id = importer.uid("farm", importer.FARM_NAME)
    farm_ref = f"{source_name} › workbook"

    sheds = []
    batches = []
    reports = []
    audit_trail = []

    for block in blocks:
        label = block["label"]
        sheet = block["sheet"]
        shed_id = importer.uid("house", label)
        batch_id = importer.uid("batch", label, block["start_date"])
        block_ref = f"{source_name} › {sheet} › chicken house"
        first_date = block["days"][0].date
        last_date = block["days"][-1].date

        sheds.append(
            {
                "id": shed_id,
                "name": label,
                "capacityNote": (
                    f"Historical block: received {block['received_total']:,} chickens; "
                    f"{len(block['days'])} recorded days ({first_date}–{last_date})."
                ),
                "provenance": verified(sheet, 1),
            }
        )
        batches.append(
            {
                "id": batch_id,
                "shedId": shed_id,
                "name": f"{label} historical batch",
                "startDate": {
                    "original": block["start_date"],
                    "calendar": "ethiopian",
                    "provenance": verified(sheet, 1),
                },
                "status": "active",
                "currentDay": len(block["days"]),
                "birdAgeDays": block["days"][-1].bird_age_days,
                "provenance": verified(sheet, 1),
            }
        )

        previous_closing = 0
        for position, day in enumerate(block["days"], start=1):
            opening = 0 if position == 1 else previous_closing
            received = block["received_total"] if position == 1 else 0
            closing = opening + received - day.mortality
            previous_closing = closing

            key = f"{source_name}|{sheet}|{day.date}"
            report_id = importer.uid("report", key)
            source_ref = f"{source_name} › {sheet} › row {day.row}"
            provenance = verified(sheet, day.row)
            date = {
                "original": day.date,
                "calendar": "ethiopian",
                "provenance": provenance,
            }

            feed_types = list(dict.fromkeys(item["feed_type"] for item in day.feed))
            feed_type = " + ".join(feed_types) or "Not recorded"
            feed_unit = day.feed[0]["unit"] if day.feed else "ኪ/ግ"
            consumed = sum(item["amount"] for item in day.feed)
            feed_remark = " | ".join(
                f"{item['feed_type']}: {item['remark']}"
                for item in day.feed
                if item["remark"]
            ) or None

            medicine_names = list(
                dict.fromkeys(item["name"] for item in day.medicine)
            )
            measurements = [item["measurement"] for item in day.medicine if item["measurement"]]
            dosages = [item["dosage"] for item in day.medicine if item["dosage"]]
            health_type = " + ".join(medicine_names) or "Not recorded"
            measurement_text = " | ".join(measurements) or None
            dosage_text = " | ".join(dosages) or None

            reports.append(
                {
                    "id": report_id,
                    "shedId": shed_id,
                    "batchId": batch_id,
                    "date": date,
                    "productionDay": position,
                    **({"birdAgeDays": day.bird_age_days} if day.bird_age_days is not None else {}),
                    "farmerName": importer.OPERATOR,
                    "status": "approved",
                    "submittedAt": day.date,
                    "reviewedAt": day.date,
                    "reviewedBy": importer.OPERATOR,
                    "isHistorical": True,
                    "sourceFile": source_name,
                    "sourceSheet": sheet,
                    "sourceRow": day.row,
                    "sourceReference": source_ref,
                    "provenance": provenance,
                    "chicken": {
                        "id": importer.uid("flock", key),
                        "shedId": shed_id,
                        "batchId": batch_id,
                        "date": date,
                        "openingCount": opening,
                        "received": received,
                        "mortality": day.mortality,
                        **(
                            {"mortalityAgeBand": f"{day.bird_age_days} days"}
                            if day.bird_age_days is not None
                            else {}
                        ),
                        **optional("mortalityCause", day.mortality_cause),
                        "soldOrTransferred": 0,
                        "closingCount": closing,
                        "provenance": provenance,
                    },
                    "feed": {
                        "id": importer.uid("consumption", key),
                        "shedId": shed_id,
                        "batchId": batch_id,
                        "date": date,
                        "feedType": feed_type,
                        "receivedKg": 0,
                        "consumedKg": number(consumed),
                        "remainingStockKg": None,
                        **optional("remark", feed_remark),
                        "provenance": provenance,
                    },
                    "health": {
                        "id": importer.uid("health", key),
                        "shedId": shed_id,
                        "batchId": batch_id,
                        "date": date,
                        "consumptionType": health_type,
                        "measurement": measurement_text or "Not recorded",
                        "quantity": 0,
                        **optional("sourceMeasurementText", measurement_text),
                        **optional("sourceDosageText", dosage_text),
                        "observation": (
                            f"Medicine recorded in {sheet}"
                            if day.medicine
                            else "No medicine entry in source row"
                        ),
                        "actionTaken": (
                            "Given as recorded in source"
                            if day.medicine
                            else "None recorded in source"
                        ),
                        "provenance": provenance,
                    },
                }
            )

            audit_trail.append(
                {
                    "id": importer.uid("approval", key),
                    "reportId": report_id,
                    "kind": "daily",
                    "decision": "approved",
                    "reviewerRole": "historical",
                    "reviewerName": importer.OPERATOR,
                    "reviewedAt": day.date,
                    "provenance": provenance,
                }
            )

    feed_inventory = []
    for item in ingredients:
        key = f"{source_name}|{ingredient_sheet}|{item['row']}|{item['name']}"
        provenance = verified(ingredient_sheet, item["row"])
        feed_inventory.append(
            {
                "id": importer.uid("feed", key),
                "farmId": farm_id,
                "feedType": item["name"],
                "unitLabel": item["unit"],
                "previousQuantity": number(item["previous"]),
                "newQuantity": number(item["new"]),
                "totalQuantity": number(item["total"]),
                "quantityKg": number(item["quantity_kg"]),
                "receiptDate": {
                    "original": item["date"] or "",
                    "calendar": "ethiopian" if item["date"] else "unspecified",
                    "provenance": provenance,
                },
                **optional("remark", item["remark"]),
                "operatorName": importer.OPERATOR,
                "isHistorical": True,
                "sourceFile": source_name,
                "sourceSheet": ingredient_sheet,
                "sourceRow": item["row"],
                "sourceReference": (
                    f"{source_name} › {ingredient_sheet} › row {item['row']}"
                ),
                "provenance": provenance,
            }
        )

    maintenance_records = []
    for item in maintenance:
        key = f"{source_name}|maintenance|{item['row']}|{item['description']}"
        provenance = verified(maintenance_sheet, item["row"])
        maintenance_records.append(
            {
                "id": importer.uid("maintenance", key),
                "farmId": farm_id,
                "category": item["category"],
                "itemNumber": item["item_number"],
                "description": item["description"],
                **optional("remark", item["remark"]),
                "operatorName": importer.OPERATOR,
                "isHistorical": True,
                "sourceFile": source_name,
                "sourceSheet": maintenance_sheet,
                "sourceRow": item["row"],
                "sourceReference": f"{source_name} › maintenance › row {item['row']}",
                "provenance": provenance,
            }
        )

    return {
        "farmId": farm_id,
        "sheds": sheds,
        "batches": batches,
        "reports": reports,
        # The workbook has no weekly weights/photos or money amounts.
        "weeklyReports": [],
        "transactions": [],
        "auditTrail": audit_trail,
        "feedInventory": feed_inventory,
        "maintenanceRecords": maintenance_records,
        "workbook": {
            "kind": "excel-workbook",
            "fileName": source_name,
            "includedSheets": [
                ingredient_sheet,
                *block_sheets,
                maintenance_sheet,
            ],
            "excludedSheets": sorted(importer.EXCLUDED_SHEETS),
            "note": farm_ref
            + ". Dates and units are preserved exactly as written; no financial amounts were invented.",
        },
    }


def main() -> int:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else importer.DEFAULT_INPUT
    if not source.exists():
        print(f"Workbook not found: {source}")
        return 1

    snapshot = build_snapshot(source)
    body = json.dumps(snapshot, ensure_ascii=False, indent=2)
    content = (
        "// Generated by scripts/export_workbook_snapshot.py — do not edit by hand.\n"
        "// Source data is the supplied workbook; regenerate after changing it.\n"
        "import type { FarmSnapshot } from '@/types/farm'\n\n"
        "export const workbookSnapshot: FarmSnapshot = "
        + body
        + "\n"
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(content, encoding="utf-8")

    counts = (
        f"sheds={len(snapshot['sheds'])} batches={len(snapshot['batches'])} "
        f"reports={len(snapshot['reports'])} feed={len(snapshot['feedInventory'])} "
        f"maintenance={len(snapshot['maintenanceRecords'])}"
    )
    print(f"wrote: {OUTPUT.relative_to(ROOT)} ({counts})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
