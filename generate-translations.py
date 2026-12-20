#!/usr/bin/env python3
"""Generate translations.json from the catalog sheet.

Source of truth: Google Sheet telegram_shop_catalog, tab «Товары»,
columns A=ID, B=Товар (uk), K=Назва EN, L=Назва HU.

Usage:
  1. Export the «Товары» tab as CSV (File -> Download -> CSV), or read it
     with the hatch Sheets CLI and save the values as JSON.
  2. python3 generate-translations.py catalog.csv
     (or catalog.json with {"values": [[...], ...]})
  3. Commit the produced translations.json next to app.js.

New products: fill columns K/L in the sheet, re-run this script,
commit translations.json. The mini-app falls back to the Ukrainian
name when a translation is missing.
"""
import csv
import json
import sys

def load_rows(path):
    if path.endswith(".json"):
        with open(path, encoding="utf-8") as f:
            return json.load(f)["values"]
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))

def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    rows = load_rows(sys.argv[1])
    out = {}
    for row in rows[1:]:
        if not row or not str(row[0]).strip():
            continue
        pid = str(row[0]).strip()
        uk = str(row[1]).strip() if len(row) > 1 else ""
        en = str(row[10]).strip() if len(row) > 10 else ""
        hu = str(row[11]).strip() if len(row) > 11 else ""
        if en or hu:
            out[pid] = {"uk": uk, "en": en, "hu": hu}
    out = {k: out[k] for k in sorted(out, key=lambda x: int(x) if x.isdigit() else 0)}
    with open("translations.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"translations.json: {len(out)} products")

if __name__ == "__main__":
    main()
