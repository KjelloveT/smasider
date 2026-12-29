# SPDX-License-Identifier: GPL-3.0-only
"""Build the downloadable source offer with the original license boundaries."""
from gzip import GzipFile
from pathlib import Path
import json
import tarfile
import sys

sys.dont_write_bytecode = True
from zip_source import write_source_zip

root = Path(__file__).resolve().parents[2]
app = root / "sjakk"
listing = (app / "pakke.js").read_text().split(" = ", 1)[1].strip().removesuffix(";")
paths = set(app.rglob("*"))
paths.update((root / relative) for relative in ("LICENSE", "staticwebapp.config.json", "_libs/CREDITS.md"))
for item in json.loads(listing)["paths"]:
    if item != "./":
        paths.add((app / item.split("?")[0]).resolve())
paths.update((root / "_libs" / "chess-js-1.4.0").iterdir())
as_tar = sys.argv[1:] == ["--tar"]
if sys.argv[1:] and not as_tar:
    raise SystemExit("Bruk package-source.py [--tar]")
target = app / "source" / ("sjakkstien-kjelde.tar.gz" if as_tar else "sjakkstien-kjelde.zip")
generated = {
    "sjakkstien-kjelde.zip", "sjakkstien-kjelde.tar.gz",
    "stockfish-full-kjelde.zip", "stockfish-full-kjelde.tar.gz",
}
files = [(path, path.relative_to(root)) for path in sorted(paths)
         if path.is_file() and path.name not in generated and "__pycache__" not in path.parts
         and "stockfish-19.0.2-full" not in path.parts]


def normalise(info):
    info.uid = info.gid = 0
    info.uname = info.gname = ""
    info.mtime = 0
    return info


if as_tar:
    with target.open("wb") as file, GzipFile(filename="", mode="wb", fileobj=file, mtime=0) as zipped:
        with tarfile.open(fileobj=zipped, mode="w") as archive:
            for path, relative in files:
                archive.add(path, arcname=relative, recursive=False, filter=normalise)
else:
    write_source_zip(target, files)
print(target.relative_to(root), target.stat().st_size, "byte")
