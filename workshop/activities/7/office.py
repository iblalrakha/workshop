"""Northbank's fictional files. Rebuild disposable views, never replace originals."""
import csv
import io
import os
import re
import tempfile
from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal
from pathlib import Path

KIT = Path(__file__).resolve().parent
WORK = KIT.parents[2] / "my-work/7"
ROUNDS = ("First", "Update")
NOTES = {"Room-change.txt": "Desktop", "Quote.txt": "Downloads", "Shopping-list.txt": "Documents"}
ACCOUNTS = WORK / "Documents/Accounts"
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


def write(path, data, *, original=False, modified=None):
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
        if modified is not None:
            os.utime(tmp.name, (modified, modified))
        os.link(tmp.name, path)


def intake():
    files = rows(WORK / "first/Intake.csv")
    names = {r["File"] for r in files}
    if len(files) != 100 or len(names) != 100:
        raise ValueError("Check the 100 demo file names.")
    # Only the supplied paths are inputs. Never crawl a learner's Downloads.
    allowed = {r["File"] for r in rows(KIT / "first/Intake.csv")}
    if names != allowed and not all(re.fullmatch(r"[A-Za-z]+_\d{3}\.txt", name) for name in names):
        raise ValueError("Unexpected invoice file name.")
    return files


def source(name):
    # Previously saved packs used flat names and must reproduce their old reports.
    return safe(WORK / name if "/" in name else WORK / "Inbox" / name)


def invoice_bytes(row, suffix):
    if suffix == ".csv":
        return csv_bytes([row], FIELDS)
    if suffix == ".xlsx":
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill

        book = Workbook()
        sheet = book.active
        sheet.title = "Invoice"
        sheet.sheet_view.showGridLines = False
        sheet.column_dimensions["A"].width = 20
        sheet.column_dimensions["B"].width = 40
        sheet.append(["INVOICE", "Northbank Learning · Fictional"])
        for key in FIELDS:
            sheet.append([key, money(row[key]) if key == "GBP" else row[key]])
        for index, cells in enumerate(sheet.rows, 1):
            sheet.row_dimensions[index].height = 26
            for cell in cells:
                cell.font = Font(bold=index == 1 or cell.column == 1,
                                 color="FFFFFF" if index == 1 else "19314A")
                cell.fill = PatternFill("solid", fgColor="40223E" if index == 1 else "F5F2F5")
        sheet["B7"].number_format = '"£"#,##0.00'
        output = io.BytesIO()
        book.save(output)
        return output.getvalue()
    text = "NORTHBANK LEARNING    /    INVOICE    /    FICTIONAL\n\n"
    return (text + "".join(f"{k:16}{row[k]}\n" for k in FIELDS)).encode()


def csv_bytes(data, headings):
    stream = io.StringIO()
    writer = csv.DictWriter(stream, fieldnames=headings, extrasaction="ignore", lineterminator="\n")
    writer.writeheader()
    writer.writerows(data)
    return stream.getvalue().encode()


def prepare():
    for row in intake():
        path = source(row["File"])
        if not path.exists():
            # Sorting by date in Files should reflect the fictional month of work.
            stamp = datetime.fromisoformat(row["Date"] + "T12:00:00+00:00").timestamp()
            write(path, invoice_bytes(row, path.suffix), original=True, modified=stamp)
    for name, folder in NOTES.items():
        write(WORK / folder / name, safe(WORK / "first" / name).read_bytes(), original=True)
    for file in (KIT / "clutter").glob("*/*"):
        write(WORK / file.relative_to(KIT / "clutter"), safe(file).read_bytes(), original=True)
    for name in ("Orders.csv", "Payments.csv"):
        write(ACCOUNTS / name, safe(WORK / "first" / name).read_bytes(), original=True)
    if safe(WORK / "next/Update.csv").exists():
        for name in ("Message.txt", "Update.csv"):
            write(WORK / "Downloads" / name, safe(WORK / "next" / name).read_bytes(), original=True)
    # A new clone contains compact reports and source packs. Restore local views.
    for stage in ROUNDS:
        if safe(WORK / stage / "Review.csv").exists():
            review(stage)


def money(value):
    if not re.fullmatch(r"\d{1,7}\.\d{2}", value):
        raise ValueError("Check the pounds and pence in the demo files.")
    return Decimal(value)


def read_invoice(path):
    if path.suffix == ".csv":
        with path.open(encoding="utf-8-sig", newline="") as f:
            keys, values = csv.reader(f)
    elif path.suffix == ".xlsx":
        from openpyxl import load_workbook

        book = load_workbook(path, read_only=True, keep_links=False)
        try:
            keys, values = zip(*book.active.iter_rows(min_row=2, values_only=True), strict=True)
        finally:
            book.close()
    else:
        lines = path.read_text().splitlines()[2:]
        keys, values = zip(*((line[:16].strip(), line[16:].strip()) for line in lines))
    if tuple(keys) != FIELDS:
        raise ValueError(f"Check the labels in {path.name}.")
    row = dict(zip(keys, values, strict=True))
    if not re.fullmatch(r"\d{1,7}(\.\d{1,2})?", str(row["GBP"])):
        raise ValueError(f"Check the total in {path.name}.")
    row["GBP"] = f'{Decimal(str(row["GBP"])):.2f}'
    if any(not isinstance(v, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 .-]{0,60}", v)
           for v in row.values()):
        raise ValueError(f"Check the details in {path.name}.")
    return row


def records():
    for item in intake():
        row = read_invoice(source(item["File"]))
        yield dict(row, File=item["File"])


def classify(stage):
    orders = {(r["Supplier"], r["Order"]): money(r["GBP"])
              for r in rows(ACCOUNTS / "Orders.csv")}
    paid = {(r["Supplier"], r["Invoice"]): money(r["GBP"])
            for r in rows(ACCOUNTS / "Payments.csv")}
    if stage == "Update":
        for r in rows(WORK / "Downloads/Update.csv"):
            ledger = {"Order": orders, "Payment": paid}[r["Type"]]
            ledger[r["Supplier"], r["Reference"]] = money(r["GBP"])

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
        for col, width in enumerate((24, 21, 15, 14, 15, 14, 54, 26), 1):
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
        name = row["Invoice"] + " - " + row["File"].replace("/", " - ")
        dest = safe(target / "By supplier" / row["Supplier"] / name)
        # Recreating a missing XLSX changes its internal timestamps. Keep a
        # supplier copy with the same invoice values, including any formatting.
        if dest.suffix == ".xlsx" and dest.is_file():
            if read_invoice(dest) == {key: row[key] for key in FIELDS}:
                continue
        write(dest, source(row["File"]).read_bytes())
    for name, folder in NOTES.items():
        write(target / "Other notes" / name, safe(WORK / folder / name).read_bytes())
    counts = Counter(r["Status"] for r in data)
    total = sum(money(r["GBP"]) for r in data if r["Status"] == MATCHED)
    summary = f"{stage} review    /    Northbank Learning    /    Fictional\n\n"
    summary += "".join(f"{k:24}{v}\n" for k, v in sorted(counts.items()))
    summary += f"\nMatched total    £{total:,.2f}\nFor human review only. No payments made.\n"
    for name, batch in (("Exceptions", [r for r in data if r["Status"] != MATCHED]), ("Review", data)):
        write(target / (name + ".csv"), csv_bytes(batch, HEADINGS))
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
