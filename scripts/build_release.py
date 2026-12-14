"""Build a versioned Home Assistant integration with its dashboard module."""

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile

DOMAIN = "canada_weather_desk"
ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / "custom_components" / DOMAIN
CARD = Path("frontend/ha-canada-weather-desk.js")
MARKER = "const CARD_VERSION = 'dev';"


def next_version(month: str, tags: list[str]) -> str:
    matches = [re.fullmatch(rf"v?{re.escape(month)}\.(\d{{2}})", tag) for tag in tags]
    number = 1 + max((int(match[1]) for match in matches if match), default=-1)
    if number > 99:
        raise ValueError(f"All 100 release numbers for {month} are in use")
    return f"{month}.{number:02d}"


def build(output: Path, version: str) -> None:
    source = (INTEGRATION / CARD).read_text(encoding="utf-8")
    if source.count(MARKER) != 1:
        raise ValueError("Expected exactly one development version marker")
    javascript = source.replace(MARKER, f"const CARD_VERSION = '{version}';", 1)
    output.mkdir(parents=True, exist_ok=True)
    subprocess.run(["node", "--check", "-"], input=javascript, text=True, check=True)
    with ZipFile(output / f"{DOMAIN}.zip", "w", ZIP_DEFLATED) as archive:
        for file in sorted(INTEGRATION.rglob("*")):
            if not file.is_file() or "__pycache__" in file.parts:
                continue
            name = file.relative_to(INTEGRATION)
            if name == CARD:
                archive.writestr(name.as_posix(), javascript)
            elif name == Path("manifest.json"):
                manifest = json.loads(file.read_text(encoding="utf-8"))
                manifest["version"] = version
                archive.writestr(name.as_posix(), json.dumps(manifest, indent=2) + "\n")
            else:
                archive.write(file, name.as_posix())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    month = datetime.now(timezone.utc).strftime("%Y.%m")
    tags = subprocess.check_output(["git", "tag", "--list"], cwd=ROOT, text=True).splitlines()
    version = next_version(month, tags)
    build(args.output, version)
    print(version)


if __name__ == "__main__":
    main()
