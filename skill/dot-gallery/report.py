"""Publish a single local Dot Gallery update using only Python 3."""
import argparse
import json
import os
from pathlib import Path
import re
import tempfile
import time
import unicodedata


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id")
    parser.add_argument("status", choices=["working", "approval", "completed", "interrupted"])
    parser.add_argument("title")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", args.id):
        parser.error("Use a short lowercase task ID with letters, digits, underscores or hyphens.")
    title = args.title.strip()
    if not 1 <= len(title) <= 96 or any(unicodedata.category(c) in ("Cc", "Cf") for c in title):
        parser.error("Use a single plain-text title of 1 to 96 characters.")
    base = Path.home() / ".dot-gallery"
    marker = base / "enabled"
    if (base.is_symlink() or marker.is_symlink() or not marker.is_file()
            or marker.stat().st_size != 1 or marker.read_bytes() != b"1"):
        parser.error("Enable Dots in Dot Gallery on this computer first.")
    target = base / ("task-" + args.id + ".json")
    if target.is_symlink():
        parser.error("Unsafe task file.")
    if not target.exists():
        with os.scandir(base) as files:
            hits = 0
            for i, entry in enumerate(files):
                hits += bool(re.fullmatch(r"task-[a-z0-9][a-z0-9_-]{0,47}\.json", entry.name))
                if hits >= 32 or i >= 126:
                    parser.error("Inbox full. Wait for older entries to expire.")
    data = dict(id=args.id, title=title, status=args.status, updatedAt=int(time.time()*1000))
    with tempfile.NamedTemporaryFile(dir=base, mode="w", delete=False) as tmp:
        json.dump(data, tmp)
    try:
        if not marker.is_file():
            parser.error("Dots was disabled.")
        os.replace(tmp.name, target)
    finally:
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)
    print("Local Dot Gallery update saved.")


if __name__ == "__main__":
    main()
