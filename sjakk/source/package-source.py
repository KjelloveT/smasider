# SPDX-License-Identifier: GPL-3.0-only
"""Build the downloadable source offer with the original license boundaries."""
from gzip import GzipFile
from pathlib import Path
import json
import tarfile

root = Path(__file__).resolve().parents[2]
app = root / "sjakk"
listing = (app / "pakke.js").read_text().split(" = ", 1)[1].strip().removesuffix(";")
paths = set(app.rglob("*"))
paths.update((root / relative) for relative in ("LICENSE", "staticwebapp.config.json", "_libs/CREDITS.md"))
for item in json.loads(listing)["paths"]:
    if item != "./":
        paths.add((app / item.split("?")[0]).resolve())
paths.update((root / "_libs" / "chess-js-1.4.0").iterdir())
target = app / "source" / "sjakkstien-kjelde.tar.gz"

def normalise(info):
    info.uid = info.gid = 0
    info.uname = info.gname = ""
    info.mtime = 0
    return info

with target.open("wb") as file, GzipFile(filename="", mode="wb", fileobj=file, mtime=0) as zipped:
    with tarfile.open(fileobj=zipped, mode="w") as archive:
        for path in sorted(paths):
            if path.is_file() and path != target and "__pycache__" not in path.parts and \
                    "stockfish-19.0.2-full" not in path.parts and path.name != "stockfish-full-kjelde.tar.gz":
                archive.add(path, arcname=path.relative_to(root), recursive=False, filter=normalise)
print(target.relative_to(root), target.stat().st_size, "byte")
