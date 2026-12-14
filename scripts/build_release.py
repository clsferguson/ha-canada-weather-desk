"""Build a versioned HACS card asset from the current checkout."""
import argparse
from datetime import datetime, timezone
from pathlib import Path
import re
import subprocess

CARD_NAME = "ha-canada-weather-desk.js"
MARKER = "const CARD_VERSION = 'dev';"


def next_version(month: str, tags: list[str]) -> str:
    matches = [re.fullmatch(rf"v?{re.escape(month)}\.(\d{{2}})", tag) for tag in tags]
    next_number = 1 + max((int(match[1]) for match in matches if match), default=-1)
    if next_number > 99:
        raise ValueError(f"All 100 release numbers for {month} are in use")
    return f"{month}.{next_number:02d}"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("dist"))
    args = parser.parse_args()
    month = datetime.now(timezone.utc).strftime("%Y.%m")
    tags = subprocess.check_output(["git", "tag", "--list"], text=True).splitlines()
    version = next_version(month, tags)
    source = Path(CARD_NAME).read_text(encoding="utf-8")
    if source.count(MARKER) != 1:
        raise SystemExit("The card must contain exactly one development version marker")
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / CARD_NAME).write_text(
        source.replace(MARKER, f"const CARD_VERSION = '{version}';", 1),
        encoding="utf-8",
    )
    print(version)


if __name__ == "__main__":
    main()
