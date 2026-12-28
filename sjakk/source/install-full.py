# SPDX-License-Identifier: GPL-3.0-only
"""Stage the exact Stockfish 19 Full Single artifacts and corresponding source."""
from gzip import GzipFile
from hashlib import sha256
from pathlib import Path
import shutil
import tarfile
import tempfile
from urllib.request import urlopen
import sys

app = Path(__file__).resolve().parents[1]
vendor = app / "vendor" / "stockfish-19.0.2-full"
source = app / "source"
release = "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.2/"
files = {
    "stockfish-19-single.js": (release, "e0e7d840d43fdd3070ff90390573dc75f89ff36798ac94b9daf1e5a83343fd08"),
    "stockfish-19-single.wasm": (release, "991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740"),
    "nn-1a298aa575a0.nnue": ("https://tests.stockfishchess.org/api/nn/", "1a298aa575a085434d29027978dc36867fe9c5bcea9376654b7a8eba1e52dfc2")
}

def verified(path, digest):
    if not path.is_file():
        return False
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()

def fetch(folder, filename, root_url, expected):
    final = folder / filename
    if verified(final, sha256()) == expected:
        return final
    with tempfile.NamedTemporaryFile(dir=folder, delete=False) as stream:
        temp = Path(stream.name)
        try:
            if len(sys.argv) > 1:
                with (Path(sys.argv[1]) / filename).open("rb") as existing:
                    shutil.copyfileobj(existing, stream)
            else:
                with urlopen(root_url + filename, timeout=120) as reply:
                    shutil.copyfileobj(reply, stream)
            stream.flush()
            if verified(temp, sha256()) != expected:
                raise ValueError("Feil sjekksum for " + filename)
            temp.replace(final)
            final.chmod(0o644)
        finally:
            temp.unlink(missing_ok=True)
    return final

def normalise(info):
    info.uid = info.gid = 0
    info.uname = info.gname = ""
    info.mtime = 0
    info.mode = 0o644
    return info

vendor.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as temp:
    folder = Path(temp)
    for filename, (url, digest) in files.items():
        fetch(folder if filename.endswith(".nnue") else vendor, filename, url, digest)
    nnue = folder / next(filename for filename in files if filename.endswith(".nnue"))
    destination = source / "stockfish-full-kjelde.tar.gz"
    with (folder / destination.name).open("wb") as raw, GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) as zipped:
        with tarfile.open(fileobj=zipped, mode="w") as archive:
            for path in [source / "stockfish-js-19.0.2.tar.gz", source / "Stockfish-nett-CC0.txt",
                         app / "COPYING", source / "FULLMOTOR.md", source / "install-full.py", nnue]:
                archive.add(path, arcname=path.name, recursive=False, filter=normalise)
    shutil.move(folder / destination.name, destination)
print("Fullmotor:", sum(path.stat().st_size for path in vendor.iterdir()), "byte; kjelde:", destination.stat().st_size, "byte")
