#!/usr/bin/env python3
"""Fetch the public GitHub contribution calendar and write data/github.json.

Run daily by .github/workflows/update-contributions.yml; can also be run locally:
    python3 scripts/update_github_contributions.py
"""
import json
import pathlib
import re
import sys
import urllib.request

USER = "Shelton1202"
URL = f"https://github.com/users/{USER}/contributions"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "github.json"

CELL_RE = re.compile(r"<td\b[^>]*\bdata-date=\"(\d{4}-\d{2}-\d{2})\"[^>]*>")
ID_RE = re.compile(r"\bid=\"([^\"]+)\"")
LEVEL_RE = re.compile(r"\bdata-level=\"(\d)\"")
TIP_RE = re.compile(r"<tool-tip\b[^>]*\bfor=\"([^\"]+)\"[^>]*>([^<]*)</tool-tip>")
COUNT_RE = re.compile(r"^\s*(\d[\d,]*)\s+contributions?\b")


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "contribution-calendar-fetcher"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8")


def parse(html: str) -> list[dict]:
    tips = {cell_id: text for cell_id, text in TIP_RE.findall(html)}
    days = []
    for match in CELL_RE.finditer(html):
        tag = match.group(0)
        cell_id = ID_RE.search(tag)
        level = LEVEL_RE.search(tag)
        tip = tips.get(cell_id.group(1), "") if cell_id else ""
        count = COUNT_RE.match(tip)
        days.append({
            "date": match.group(1),
            "count": int(count.group(1).replace(",", "")) if count else 0,
            "level": int(level.group(1)) if level else 0,
        })
    days.sort(key=lambda d: d["date"])
    return days


def main() -> int:
    days = parse(fetch(URL))
    if len(days) < 300:
        print(f"Unexpected calendar format: only {len(days)} days parsed", file=sys.stderr)
        return 1

    data = {
        "user": USER,
        "total": sum(d["count"] for d in days),
        "days": days,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(days)} days, {data['total']} contributions -> {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
