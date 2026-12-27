"""Archive the tested offline directory and copy this stage's protocols."""
from hashlib import file_digest
from pathlib import Path
from statistics import median
import json
import shutil
import subprocess
import tempfile
import zipfile


qa = Path(".qa/check3d")
target = Path("docs/proyavlenie/qa-3d/lamp")
target.mkdir(parents=True, exist_ok=True)
root = Path("output/demo-3d")
archive = Path("output/Проявление-3D-лампа.zip")


def sha(p):
    with p.open("rb") as f:
        return file_digest(f, "sha256").hexdigest()


def read(k):
    return json.loads((qa / (k + ".json")).read_text(encoding="utf-8"))


def dump(k, data):
    (target / (k + ".json")).write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


checks = ["auto", "walk", "gallery", "motion", "still", "finish", "paired", "integrity", "buffer"]
for name in checks:
    read(name)
html = root / "Проявление.html"
size = html.stat().st_size
for name in checks:
    assert (qa / (name + ".json")).stat().st_mtime_ns >= html.stat().st_mtime_ns, name
assert read("integrity")["allPairs"] == 69 and read("integrity")["historicalPairs"] == 52
assert read("gallery")["paper"] == [1,0,1] and not read("gallery")["errors"]
assert len(read("finish")["samples"]) == 12
assert len(read("auto")["auto"]["audio"]) == 6
assert read("integrity")["html"]["sha256"] == sha(html)
for name in ["auto", "walk"]:
    assert read(name)["ok"] and read(name)["bytes"] == size
assert read("gallery")["versions"][-1]["bytes"] == size
assert len(read("gallery")["gallery"]["pairs"]) == 69
assert not read("finish")["errors"] and read("finish")["noWebGL"] and read("finish")["fourCores"]
assert len(read("buffer")) == 2

summary = []
for width, height in [(1366, 768), (1920, 1080)]:
    for old in [True, False]:
        version = "previous" if old else "current"
        folder = "archive/before-lamp/demo-3d" if old else "demo-3d"
        pairs = [p for p in read("paired") if p["width"] == width and p["version"] == version]
        motion, still = [
            [p for p in read(key) if p["width"] == width and p["dir"] == folder]
            for key in ["motion", "still"]
        ]
        assert len(pairs) == 4 and len(motion) == 2 and len(still) == (2 if width == 1366 else 4)
        assert all(p["inactiveFrames"] == 0 for p in pairs)
        assert all(p["settled"] == f"{width}x{height}" for p in motion)
        assert all(p["bytes"] == (Path("output") / folder / html.name).stat().st_size for p in motion + still)
        summary.append(dict(
            version=version, width=width, height=height,
            pairedMotion=median(p["motion"]["fps"] for p in pairs),
            pairedStill=median(p["still"]["fps"] for p in pairs),
            independentMotion=median(p["median"] for p in motion),
            independentStill=median(p["fps"] for p in still),
            loadingSeconds=median(p["loading"] for p in motion + still) / 1000,
            buffers=sorted({n for p in pairs for kind in ["still","motion"] for n in p[kind]["buffers"]}),
        ))
dump("summary", summary)
for name in checks:
    shutil.copy2(qa / (name + ".json"), target)
for name in ["final-auto", "gallery", "gallery-mobile", "gallery-portrait", "mobile", "landscape", "weak", "touch-lens"]:
    shutil.copy2(qa / (name + ".jpg"), target)

for p in qa.glob("pan*"):
    if p.name == "pan.html" or p.match("pan-??.jpg"):
        assert p.stat().st_mtime_ns >= html.stat().st_mtime_ns
        shutil.copy2(p,target)
assert len(list(target.glob("pan-??.jpg"))) == 18

files = sorted(p for p in root.rglob("*") if p.is_file())
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=3) as z:
    for p in files:
        z.write(p, p.relative_to(root.parent))
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert len(files) == len(z.namelist())
    for p in files:
        assert z.read(p.relative_to(root.parent).as_posix()) == p.read_bytes()
    with tempfile.TemporaryDirectory(dir=qa) as check:
        z.extractall(check)
        for p in files:
            assert sha(Path(check)/p.relative_to(root.parent)) == sha(p)
        subprocess.run(["node","scripts/open-lamp.mjs",str(Path(check)/root.name)],check=True)
dump("package", dict(file=archive.as_posix(), bytes=archive.stat().st_size, sha256=sha(archive),
                     files=len(files), identical=True, crc=True, offline=True))
print("Verified", len(files), "files;", archive.stat().st_size, "bytes")

