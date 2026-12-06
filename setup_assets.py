"""Install and verify the pinned runtime assets. Requires only Python's standard library."""

import argparse
import gzip
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import tarfile
import zlib
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
LOCK = json.loads((ROOT / "dependencies.lock.json").read_text(encoding="utf-8"))
CHUNK_SIZE = 4_000_000


def digest(data):
    return hashlib.sha256(data).hexdigest()


def missing_or_invalid(directory):
    bad = []
    for name, expected in LOCK["installed_sha256"].items():
        try:
            data = (directory / name).read_bytes()
            if name.endswith(".traineddata.gz"):
                data = gzip.decompress(data)
            if digest(data) == expected:
                continue
        except (OSError, EOFError, zlib.error):
            pass
        bad.append(name)
    return bad


def read_source(source, from_dir):
    name, expected = source["name"], source["sha256"]
    if from_dir is not None:
        data = (from_dir / name).read_bytes()
        if digest(data) != expected:
            raise ValueError(f"Checksum mismatch for {name} in {from_dir}")
        return data
    failures = []
    for url in source["urls"]:
        try:
            with urlopen(url, timeout=45) as response:
                data = response.read()
            if digest(data) != expected:
                raise ValueError("checksum mismatch")
            return data
        except (OSError, ValueError, URLError) as error:
            failures.append(f"{url}: {error}")
    raise ValueError(f"Could not obtain {name}. " + " | ".join(failures))


def install(from_dir):
    # Check all downloads and products in a sibling staging directory before replacement.
    with TemporaryDirectory(dir=ROOT, prefix=".asset-stage-") as temporary:
        stage = Path(temporary)
        vendor = stage / "vendor"
        models = stage / "models"
        vendor.mkdir()
        models.mkdir()
        for source in LOCK["sources"]:
            name = source["name"]
            print(f"Preparing {name}", flush=True)
            data = read_source(source, from_dir)
            if source["kind"] == "copy":
                (vendor / name).write_bytes(data)
            elif source["kind"] == "model":
                with gzip.GzipFile(str(models / (name + ".gz")), "wb", mtime=0) as out:
                    out.write(data)
            elif source["kind"] == "speech":
                with tarfile.open(fileobj=BytesIO(data), mode="r:gz") as tgz:
                    # The pinned npm archive is read by exact member name only.
                    with tgz.extractfile("package/espeak-ng.js") as engine:
                        (vendor / "espeak-ng.js").write_bytes(engine.read())
                    with tgz.extractfile("package/espeak-ng.data") as voices:
                        for number, chunk in enumerate(iter(lambda: voices.read(CHUNK_SIZE), b""), 1):
                            (vendor / f"espeak-voices-{number}.bin").write_bytes(chunk)
        invalid = missing_or_invalid(stage)
        if invalid:
            raise ValueError("Staged asset verification failed: " + ", ".join(invalid))
        for name in LOCK["installed_sha256"]:
            target = ROOT / name
            target.parent.mkdir(exist_ok=True)
            os.replace(stage / name, target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-dir", type=Path, help="Use the seven original files from this directory without downloading")
    parser.add_argument("--check", action="store_true", help="Verify local assets without making changes or contacting the network")
    args = parser.parse_args()
    invalid = missing_or_invalid(ROOT)
    if invalid and args.check:
        parser.exit(1, "Missing or invalid assets: " + ", ".join(invalid) + "\n")
    if invalid:
        try:
            install(args.from_dir)
        except (OSError, EOFError, ValueError, tarfile.TarError, KeyError) as error:
            parser.exit(1, f"Setup failed: {error}\nCorrect the source or connection and rerun setup.\n")
    print(f"All {len(LOCK['installed_sha256'])} runtime assets verified.")


if __name__ == "__main__":
    main()
