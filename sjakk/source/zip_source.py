# SPDX-License-Identifier: GPL-3.0-only
"""Write a portable ZIP without build-time timestamps or machine metadata."""
from pathlib import Path
from shutil import copyfileobj
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def write_source_zip(target, files):
    temporary = target.with_suffix(".zip.tmp")
    try:
        with ZipFile(temporary, "w") as archive:
            for path, relative in files:
                info = ZipInfo(Path(relative).as_posix())
                info.compress_type = ZIP_DEFLATED
                info.external_attr = (0o100755 if path.stat().st_mode & 0o111 else 0o100644) << 16
                with path.open("rb") as source, archive.open(info, "w") as member:
                    copyfileobj(source, member)
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)
