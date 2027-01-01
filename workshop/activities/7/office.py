"""Northbank's fictional inbox. Rebuild disposable views, never replace originals."""
import csv
import io
import os
import re
import tempfile
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path

KIT = Path(__file__).resolve().parent
WORK = KIT.parents[2] / "my-work/7"
INBOX = WORK / "Inbox"
ROUNDS = ("First", "Update")
NOTES = ("Room-change.txt", "Quote.txt", "Shopping-list.txt")
FIELDS = ("Supplier", "Invoice", "Order", "Date", "Description", "GBP")
HEADINGS = ("Status", "Supplier", "Invoice", "Order", "Date", "GBP", "File", "Description")
MATCHED = "Matched"


def safe(path):
    if path.resolve() != path:
        raise ValueError("Linked files are outside the demo.")
    return path


def rows(path):
    with safe(path).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write(path, data, *, original=False):
    """Create complete files atomically. Keep edits even on interrupted reruns."""
    safe(path)
    if path.exists():
        if original or path.read_bytes() == data:
            return
        raise ValueError(f"Keep the edited {path.name}. Ask for help before repeating this report.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent) as tmp:
        tmp.write(data)
        tmp.flush()
        os.link(tmp.name, path)


def intake():
    files = rows(WORK / "first/Intake.csv")
    if len(files) != 100 or len({f["File"] for f in files}) != 100:
        raise ValueError("Check the 100 demo file names.")
    if any(not re.fullmatch(r"[A-Za-z]+_\d{3}\.txt", f["File"]) for f in files):
        raise ValueError("Unexpected invoice file name.")
    return files


def prepare():
    for row in intake():
        text = "NORTHBANK LEARNING    /    INVOICE    /    FICTIONAL\n\n"
        text += "".join(f"{k:16}{row[k]}\n" for k in FIELDS)
        write(INBOX / row["File"], text.encode(), original=True)
    for name in NOTES:
        write(INBOX / name, safe(WORK / "first" / name).read_bytes(), original=True)
    # A new clone contains compact reports and source packs. Restore local views.
    for stage in ROUNDS:
        if safe(WORK / stage / "Review.csv").exists():
            review(stage)


def money(value):
    if not re.fullmatch(r"\d{1,7}\.\d{2}", value):
        raise ValueError("Check the pounds and pence in the demo files.")
    return Decimal(value)


def records():
    # Process the files people can see on the desktop, not the seed manifest.
    for item in intake():
        lines = safe(INBOX / item["File"]).read_text().splitlines()[2:]
        if [line[:16].strip() for line in lines] != list(FIELDS):
            raise ValueError(f"Check the labels in {item['File']}.")
        row = dict(zip(FIELDS, (line[16:].strip() for line in lines)))
        if any(not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 .-]{0,60}", v) for v in row.values()):
            raise ValueError(f"Check the details in {item['File']}.")
        money(row["GBP"])
        yield dict(row, File=item["File"])


def classify(stage):
    orders = {(r["Supplier"], r["Order"]): money(r["GBP"])
              for r in rows(WORK / "first/Orders.csv")}
    paid = {(r["Supplier"], r["Invoice"]): money(r["GBP"])
            for r in rows(WORK / "first/Payments.csv")}
    if stage == "Update":
        for r in rows(WORK / "next/Update.csv"):
            source = {"Order": orders, "Payment": paid}[r["Type"]]
            source[r["Supplier"], r["Reference"]] = money(r["GBP"])

    groups = defaultdict(list)
    for r in records():
        groups[r["Supplier"], r["Invoice"]].append(r)
    for key, group in sorted(groups.items()):
        conflict = len({tuple(row[k] for k in FIELDS) for row in group}) != 1
        for i, row in enumerate(group):
            po = orders.get((row["Supplier"], row["Order"]))
            amount = money(row["GBP"])
            if conflict:
                status = "Conflicting copies"
            elif i:
                status = "Duplicate copy"
            elif key in paid:
                status = "Already paid" if amount == paid[key] else "Check payment"
            elif po is None:
                status = "Missing order"
            elif amount != po:
                status = "Amount differs"
            else:
                status = MATCHED
            yield dict(row, Status=status)


def sheet_bytes(data, stage):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    from openpyxl.utils import get_column_letter

    book = Workbook()
    book.remove(book.active)
    for title, entries in (("Check first", [r for r in data if r["Status"] != MATCHED]),
                           ("All invoices", data)):
        sheet = book.create_sheet(title)
        sheet.sheet_view.showGridLines = False
        sheet.merge_cells("A1:H1")
        sheet["A1"] = f"Northbank Learning    /    {stage} review    /    {len(entries)} files    /    Fictional"
        sheet.row_dimensions[1].height = 30
        sheet.append(HEADINGS)
        sheet.freeze_panes = "A3"
        for col, width in enumerate((24, 23, 16, 15, 17, 16, 25, 26), 1):
            sheet.column_dimensions[get_column_letter(col)].width = width
        for row in entries:
            sheet.append([money(row[k]) if k == "GBP" else row[k] for k in HEADINGS])
        sheet.auto_filter.ref = f"A2:H{sheet.max_row}"
        for cells in sheet.rows:
            n = cells[0].row
            for c in cells:
                alert = c.column == 1 and n > 2 and c.value != MATCHED
                bg = ("16304B" if n == 1 else "116B63") if n <= 2 else (
                    "FCE9CD" if alert else ("EAF2F4" if n % 2 else "FFFFFF"))
                c.fill = PatternFill("solid", fgColor=bg)
                c.font = Font(name="DejaVu Sans", size=11, bold=n <= 2 or alert,
                              color="FFFFFF" if n <= 2 else "19314A")
            cells[5].number_format = '"£"#,##0.00'
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def review(stage):
    if stage not in ROUNDS:
        raise ValueError("Choose First or Update.")
    data = list(classify(stage))
    target = safe(WORK / stage)
    for row in data:
        dest = target / "By supplier" / row["Supplier"] / (row["Invoice"] + " - " + row["File"])
        write(dest, safe(INBOX / row["File"]).read_bytes())
    for name in NOTES:
        write(target / "Other notes" / name, safe(INBOX / name).read_bytes())
    counts = Counter(r["Status"] for r in data)
    total = sum(money(r["GBP"]) for r in data if r["Status"] == MATCHED)
    summary = f"{stage} review    /    Northbank Learning    /    Fictional\n\n"
    summary += "".join(f"{k:24}{v}\n" for k, v in sorted(counts.items()))
    summary += f"\nMatched total    £{total:,.2f}\nFor human review only. No payments made.\n"
    for name, batch in (("Exceptions", [r for r in data if r["Status"] != MATCHED]), ("Review", data)):
        stream = io.StringIO()
        writer = csv.DictWriter(stream, fieldnames=HEADINGS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(batch)
        write(target / (name + ".csv"), stream.getvalue().encode())
    workbook = target / "Review.xlsx"
    if not safe(workbook).exists():
        write(workbook, sheet_bytes(data, stage))
    write(target / "Summary.txt", summary.encode())
    return summary


if __name__ == "__main__":
    import sys
    action = sys.argv[1]
    if action == "prepare":
        prepare()
    elif action in ROUNDS:
        print(review(action))
        # Notify an open desktop even if Codex used the command again.
        safe(WORK / action / "Summary.txt").touch()
    else:
        raise SystemExit("Choose prepare, First or Update.")
