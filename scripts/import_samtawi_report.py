"""Generate an idempotent Supabase import for the ZMG "ሳምታዊ ሪፖርት" workbook.

The workbook is the farm's live source data. Nothing is invented:
* Ethiopian-calendar dates are preserved as original text; record_date stays
  NULL because a safe Gregorian conversion is not available offline.
* Units from the sheet are preserved. Quintals (ኩ/ል) are never converted to kg.
* The sheet with no money amounts produces no financial rows.
* "ወተት እና መኖ ፍጆታ" is intentionally excluded.

Usage:
    python scripts/import_samtawi_report.py "path/to/ሳምታዊ ሪፖርት 1.xlsx"

Everything is deterministic (uuid5) and guarded by unique source keys, so the
generated SQL can be re-run without duplicating rows.
"""

from __future__ import annotations

import json
import re
import sys
import uuid
from dataclasses import dataclass, field
from pathlib import Path

import openpyxl

EXCLUDED_SHEETS = {"ወተት እና መኖ ፍጆታ"}
FARM_NAME = "ZMG Poultry Farm"
OPERATOR = "Historical import"

DEFAULT_INPUT = Path(
    r"C:\Users\Meraf\Downloads\Telegram Desktop\ሳምታዊ ሪፖርት 1.xlsx"
)
OUTPUT_DIR = Path(__file__).resolve().parents[1] / "supabase" / "imports"

NS = uuid.UUID("6f1d4f3a-6c2b-5f0e-9c77-1b0f1c6f9a01")


def uid(*parts: str) -> str:
    return str(uuid.uuid5(NS, "zmg|" + "|".join(parts)))


def sql(value) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return repr(value)
    return "'" + str(value).replace("'", "''") + "'"


def norm_date(value) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    match = re.match(r"^(\d{4}-\d{2}-\d{2})", text)
    return match.group(1) if match else text or None


def as_number(value) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace(",", "")
    if text == "":
        return None
    try:
        return float(text)
    except ValueError:
        return None


def clean(value) -> str | None:
    if value is None:
        return None
    text = " ".join(str(value).split())
    return text or None


@dataclass
class Day:
    date: str
    row: int
    bird_age_days: int | None = None
    feed: list[dict] = field(default_factory=list)
    mortality: int = 0
    mortality_cause: str | None = None
    mortality_remark: str | None = None
    medicine: list[dict] = field(default_factory=list)


def read_rows(ws) -> list[list[str | None]]:
    rows: list[list[str | None]] = []
    for r in range(1, ws.max_row + 1):
        row = []
        for c in range(1, ws.max_column + 1):
            value = ws.cell(row=r, column=c).value
            row.append(None if value is None or str(value).strip() == "" else str(value).strip())
        rows.append(row)
    return rows


def parse_block(ws, block_label: str) -> dict:
    rows = read_rows(ws)
    header = rows[0][0] or ""
    match = re.search(r"=\s*(\d+)", header)
    if not match:
        raise ValueError(f"{ws.title}: could not find received chicken count in {header!r}")
    received_total = int(match.group(1))

    days: dict[str, Day] = {}
    current: str | None = None
    for index, row in enumerate(rows):
        first = clean(row[0])
        if first == "ቁ/ር":
            title = ""
            for back in range(index - 1, max(-1, index - 4), -1):
                if rows[back][1] is None and rows[back][2] is None:
                    candidate = clean(rows[back][0])
                    if candidate:
                        title = candidate
                        break
            if "የሞት" in title:
                current = "mortality"
            elif "መድሃኒት" in title:
                current = "medicine"
            elif clean(row[2]) == "የመኖ አይነት":
                current = "feed"
            # continuation header keeps `current`
            continue

        if current is None or first is None:
            continue
        if first.startswith("ድምር") or "ጠቅላላ" in first:
            continue
        if not re.match(r"^\d+(\.\d+)?$", first):
            continue

        date = norm_date(row[1])
        if not date:
            continue
        day = days.setdefault(date, Day(date=date, row=index + 1))

        if current == "feed":
            amount = as_number(row[3])
            if amount is None:
                continue
            day.feed.append(
                {
                    "feed_type": clean(row[2]) or "Feed",
                    "amount": amount,
                    "unit": clean(row[4]) or "ኪ/ግ",
                    "remark": clean(row[5]),
                }
            )
        elif current == "mortality":
            count = as_number(row[2])
            day.mortality += int(count or 0)
            age = as_number(row[3])
            if age is not None:
                day.bird_age_days = int(age)
            day.mortality_cause = day.mortality_cause or clean(row[4])
            day.mortality_remark = day.mortality_remark or clean(row[5])
        elif current == "medicine":
            name = clean(row[2])
            if not name:
                continue
            day.medicine.append(
                {
                    "name": name,
                    "measurement": clean(row[3]),
                    "dosage": clean(row[4]),
                    "remark": clean(row[5]),
                }
            )

    ordered = [days[key] for key in sorted(days)]
    if not ordered:
        raise ValueError(f"{ws.title}: no daily rows found")

    total_mortality = sum(day.mortality for day in ordered)
    total_feed = sum(item["amount"] for day in ordered for item in day.feed)
    closing = received_total - total_mortality
    if closing < 0:
        raise ValueError(f"{ws.title}: derived closing population is negative")

    return {
        "label": block_label,
        "sheet": ws.title,
        "received_total": received_total,
        "days": ordered,
        "total_mortality": total_mortality,
        "total_feed": total_feed,
        "closing": closing,
        "start_date": ordered[0].date,
    }


def parse_ingredients(ws) -> list[dict]:
    rows = read_rows(ws)
    items: list[dict] = []
    for index, row in enumerate(rows):
        name = clean(row[1])
        if not name or name == "የግብዓት አይነት":
            continue
        if clean(row[0]) == "ተ/ቁ":
            continue
        unit = clean(row[2]) or ""
        previous = as_number(row[3])
        new = as_number(row[4])
        total = as_number(row[5])
        if previous is None and new is None and total is None:
            continue
        items.append(
            {
                "name": name,
                "unit": unit,
                "previous": previous,
                "new": new,
                "total": total,
                "quantity_kg": new if unit in {"ኪ/ግ", "kg", "KG"} else None,
                "date": norm_date(row[6]),
                "remark": clean(row[7]),
                "row": index + 1,
            }
        )
    return items


def parse_maintenance(ws) -> list[dict]:
    rows = read_rows(ws)
    items: list[dict] = []
    category = "feed_machine"
    for index, row in enumerate(rows):
        raw = clean(row[0])
        label = clean(row[1])
        if raw and "ለመኖ ማቀነባበሪያ" in raw:
            category = "feed_machine"
            continue
        if raw and "ለሌሎች ተግባራት" in raw:
            category = "other"
            continue
        if not label or label == "የተደረገ ሰርቪስ ዝርዝር":
            continue
        items.append(
            {
                "category": category,
                "item_number": raw or "",
                "description": label,
                "remark": clean(row[2]),
                "row": index + 1,
            }
        )
    return items


def build_sql(workbook, blocks, ingredients, maintenance, source_file: str) -> str:
    farm_id = uid("farm", FARM_NAME)
    house_ids = {block["label"]: uid("house", block["label"]) for block in blocks}
    batch_ids = {
        block["label"]: uid("batch", block["label"], block["start_date"]) for block in blocks
    }

    lines: list[str] = []
    add = lines.append

    add("-- ZMG historical import generated by scripts/import_samtawi_report.py")
    add(f"-- Source workbook: {source_file}")
    add("-- Generated SQL is deterministic and idempotent. Review before running.")
    add("-- Excluded sheet: ወተት እና መኖ ፍጆታ")
    add("")
    add("begin;")
    add("set local zmg.allow_history_write = 'on';")
    add("")

    add("-- Farm, houses and batches")
    add(
        "insert into public.farms (id, name, location, timezone) values ("
        f"{sql(farm_id)}, {sql(FARM_NAME)}, {sql('')}, {sql('Africa/Addis_Ababa')}"
        ") on conflict (id) do nothing;"
    )
    for block in blocks:
        add(
            "insert into public.chicken_houses (id, farm_id, name, capacity_note, source_reference) values ("
            f"{sql(house_ids[block['label']])}, {sql(farm_id)}, {sql(block['label'])}, {sql('')}, "
            f"{sql(source_file + ' › ' + block['sheet'] + ' › chicken house')}"
            ") on conflict do nothing;"
        )
        add(
            "insert into public.poultry_batches "
            "(id, farm_id, chicken_house_id, name, start_date, start_date_original, "
            "start_date_calendar, initial_count, status, source_reference) values ("
            f"{sql(batch_ids[block['label']])}, {sql(farm_id)}, {sql(house_ids[block['label']])}, "
            f"{sql('Hidar 2019 batch')}, null, {sql(block['start_date'])}, {sql('ethiopian')}, "
            f"{block['received_total']}, {sql('active')}, "
            f"{sql(source_file + ' › ' + block['sheet'] + ' › row 1')}"
            ") on conflict do nothing;"
        )
    add("")

    add("-- Feed ingredient receipts (ግብዓት)")
    for item in ingredients:
        key = f"{source_file}|ግብዓት|{item['row']}|{item['name']}"
        add(
            "insert into public.feed_inventory ("
            "id, farm_id, feed_type, unit_label, previous_quantity, new_quantity, "
            "total_quantity, quantity_kg, receipt_date, receipt_date_original, "
            "receipt_date_calendar, remark, operator_name, is_historical, source_file, "
            "source_sheet, source_row, source_reference, source_key) values ("
            f"{sql(uid('feed', key))}, {sql(farm_id)}, {sql(item['name'])}, {sql(item['unit'])}, "
            f"{sql(item['previous'])}, {sql(item['new'])}, {sql(item['total'])}, "
            f"{sql(item['quantity_kg'])}, null, {sql(item['date'])}, {sql('ethiopian')}, "
            f"{sql(item['remark'])}, {sql(OPERATOR)}, true, {sql(source_file)}, "
            f"{sql('ግብዓት')}, {item['row']}, "
            f"{sql(source_file + ' › ግብዓት › row ' + str(item['row']))}, {sql(key)}"
            ") on conflict (source_key) do nothing;"
        )
    add("")

    add("-- Feed machine service and other tasks")
    for item in maintenance:
        key = f"{source_file}|maintenance|{item['row']}|{item['description']}"
        add(
            "insert into public.maintenance_records ("
            "id, farm_id, category, item_number, description, remark, operator_name, "
            "is_historical, source_file, source_sheet, source_row, source_reference, source_key) values ("
            f"{sql(uid('maintenance', key))}, {sql(farm_id)}, {sql(item['category'])}, "
            f"{sql(item['item_number'])}, {sql(item['description'])}, {sql(item['remark'])}, "
            f"{sql(OPERATOR)}, true, {sql(source_file)}, "
            f"{sql('መኖ ማቀነባበሪያ ማሽን እና ሌሎች ተግባራት')}, {item['row']}, "
            f"{sql(source_file + ' › maintenance › row ' + str(item['row']))}, {sql(key)}"
            ") on conflict (source_key) do nothing;"
        )
    add("")

    for block in blocks:
        label = block["label"]
        house_id = house_ids[label]
        batch_id = batch_ids[label]
        add(f"-- Daily reports: {label} ({block['sheet']})")

        previous_closing = 0
        for position, day in enumerate(block["days"], start=1):
            opening = 0 if position == 1 else previous_closing
            received = block["received_total"] if position == 1 else 0
            closing = opening + received - day.mortality
            previous_closing = closing

            report_key = f"{source_file}|{block['sheet']}|{day.date}"
            report_id = uid("report", report_key)
            source_ref = f"{source_file} › {block['sheet']} › row {day.row}"
            feed_items = day.feed
            feed_type = " + ".join(item["feed_type"] for item in feed_items) or ""
            feed_unit = feed_items[0]["unit"] if feed_items else "ኪ/ግ"
            consumed = sum(item["amount"] for item in feed_items)
            feed_remark = " | ".join(
                f"{item['feed_type']}: {item['remark']}" for item in feed_items if item["remark"]
            ) or None

            add(
                "insert into public.daily_reports ("
                "id, farm_id, chicken_house_id, poultry_batch_id, farmer_id, farmer_name, "
                "record_date, record_date_original, record_date_calendar, production_day, "
                "bird_age_days, status, submitted_at, population_is_derived, is_historical, "
                "source_file, source_sheet, source_row, source_reference, source_key) values ("
                f"{sql(report_id)}, {sql(farm_id)}, {sql(house_id)}, {sql(batch_id)}, null, "
                f"{sql(OPERATOR)}, null, {sql(day.date)}, {sql('ethiopian')}, {position}, "
                f"{sql(day.bird_age_days)}, {sql('pending')}, now(), true, true, "
                f"{sql(source_file)}, {sql(block['sheet'])}, {day.row}, {sql(source_ref)}, "
                f"{sql(report_key)}"
                ") on conflict (source_key) do nothing;"
            )
            add(
                "insert into public.daily_flock_records ("
                "id, report_id, opening_count, received, sold, transfers_in, transfers_out, closing_count"
                ") values ("
                f"{sql(uid('flock', report_key))}, {sql(report_id)}, {opening}, {received}, "
                f"0, 0, 0, {closing}"
                ") on conflict (report_id) do nothing;"
            )
            add(
                "insert into public.mortality_records ("
                "id, report_id, mortality_count, age_band, cause, remark) values ("
                f"{sql(uid('mortality', report_key))}, {sql(report_id)}, {day.mortality}, "
                f"{sql(str(day.bird_age_days) + ' days' if day.bird_age_days is not None else None)}, "
                f"{sql(day.mortality_cause)}, {sql(day.mortality_remark)}"
                ") on conflict (report_id) do nothing;"
            )
            add(
                "insert into public.daily_consumption_records ("
                "id, report_id, feed_type, feed_type_original, unit_label, received_kg, "
                "consumed_kg, remaining_stock_kg, remark) values ("
                f"{sql(uid('consumption', report_key))}, {sql(report_id)}, {sql(feed_type)}, "
                f"{sql(feed_type)}, {sql(feed_unit)}, 0, {consumed}, null, {sql(feed_remark)}"
                ") on conflict (report_id) do nothing;"
            )
            if day.medicine:
                names = " + ".join(item["name"] for item in day.medicine)
                measurement = " | ".join(
                    item["measurement"] for item in day.medicine if item["measurement"]
                ) or None
                dosage = " | ".join(
                    item["dosage"] for item in day.medicine if item["dosage"]
                ) or None
                add(
                    "insert into public.health_records ("
                    "id, report_id, consumption_type, measurement, measurement_text, "
                    "dosage_text, quantity, observation, action_taken) values ("
                    f"{sql(uid('health', report_key))}, {sql(report_id)}, {sql(names)}, "
                    f"{sql('source')}, {sql(measurement)}, {sql(dosage)}, 0, "
                    f"{sql('Medicine recorded in ' + block['sheet'])}, {sql('Given as recorded in source')}"
                    ") on conflict (report_id) do nothing;"
                )

            add(
                "insert into public.report_approvals ("
                "id, farm_id, report_kind, daily_report_id, decision, reason, reviewer_id, "
                "reviewer_name, reviewed_at) select "
                f"{sql(uid('approval', report_key))}, {sql(farm_id)}, {sql('daily')}, "
                f"{sql(report_id)}, {sql('approved')}, null, null, {sql(OPERATOR)}, now() "
                f"where not exists (select 1 from public.report_approvals where daily_report_id = {sql(report_id)});"
            )
            add(
                "insert into public.audit_logs ("
                "farm_id, actor_name, actor_role, action, entity_type, entity_id, details, "
                "is_historical, source_reference) select "
                f"{sql(farm_id)}, {sql(OPERATOR)}, null, {sql('historical_import')}, "
                f"{sql('daily_report')}, {sql(report_id)}, "
                f"{sql(json.dumps({'block': label, 'date': day.date, 'population_is_derived': True, 'opening': opening, 'received': received, 'mortality': day.mortality, 'closing': closing}, ensure_ascii=False))}::jsonb, "
                f"true, {sql(source_ref)} "
                f"where not exists (select 1 from public.audit_logs where entity_id = {sql(report_id)} and action = {sql('historical_import')});"
            )
            add("")

    add("commit;")
    add("")
    return "\n".join(lines)


def main() -> int:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_INPUT
    if not source.exists():
        print(f"Workbook not found: {source}")
        return 1

    workbook = openpyxl.load_workbook(source, data_only=True)
    print("sheets:", ", ".join(workbook.sheetnames))

    block_sheets = [name for name in workbook.sheetnames if name.strip().startswith("ዶሮ block")]
    blocks = []
    for index, name in enumerate(sorted(block_sheets)):
        label = f"Block {index + 1}"
        blocks.append(parse_block(workbook[name], label))

    ingredients = parse_ingredients(workbook["ግብዓት"])
    maintenance_name = next(
        name for name in workbook.sheetnames if name.strip().startswith("መኖ ማቀነባበሪያ")
    )
    maintenance = parse_maintenance(workbook[maintenance_name])

    for block in blocks:
        print(
            f"{block['label']}: received={block['received_total']} "
            f"feed_kg={block['total_feed']:g} mortality={block['total_mortality']} "
            f"closing={block['closing']} days={len(block['days'])}"
        )
    print(f"ingredients={len(ingredients)} maintenance={len(maintenance)}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^A-Za-z0-9]+", "-", source.stem).strip("-").lower() or "workbook"
    output = OUTPUT_DIR / f"import_{slug}.sql"
    output.write_text(
        build_sql(workbook, blocks, ingredients, maintenance, source.name),
        encoding="utf-8",
    )
    print("wrote:", output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
