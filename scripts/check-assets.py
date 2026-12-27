"""Verify the standalone payload and the untouched version before the lamp pass."""
import base64
import hashlib
import json
import re
from pathlib import Path
import zipfile


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


archive = Path("output/archive/before-lamp")
records = {}
for root, manifest in (
    (archive, archive / "SHA256.txt"),
    (Path("output/demo"), Path("output/archive/pre-3d/SHA256.txt")),
):
    lines = manifest.read_text(encoding="utf-8-sig").splitlines()
    for line in lines:
        if line.strip():
            expected, name = line.split("  ", 1)
            assert digest(root / name) == expected.lower(), name
    records[root.as_posix()] = len(lines)

build = Path("output/demo-3d/Проявление.html")
html = build.read_bytes()
records["html"] = {"sha256": digest(build), "bytes": len(html)}
records.update(assets={}, unchanged=[], changed=[])
with zipfile.ZipFile(archive / "source.zip") as old:
    for name in old.namelist():
        if not (name.startswith("src/") or name in (
            "index.html", "docs/proyavlenie/scenario.md", "package.json", "package-lock.json"
        )):
            continue
        path = Path(name)
        data = path.read_bytes()
        same = data == old.read(name)
        if name.startswith("src/assets/"):
            assert same and base64.b64encode(data) in html, name
            records["assets"][name] = digest(path)
        else:
            records["unchanged" if same else "changed"].append(name)
    records["added"] = [p.as_posix() for p in Path("src").glob("*.ts") if p.as_posix() not in old.namelist()]
assert set(records["changed"]) == {"src/"+n+".ts" for n in
    ["cabinet","reflector","indirect","window","magnifier","tuft","relief"]}
assert sorted(records["added"]) == ["src/lamp.ts","src/lampFinish.ts","src/lampLight.ts"]
assert len(records["assets"]) == 26
assert set(records["assets"]) == {p.as_posix() for p in Path("src/assets").rglob("*") if p.is_file()}
assert digest(Path("output/Проявление-3D.zip")) == digest(Path("output/archive/before-boxes/Проявление-3D.zip"))
assert digest(Path("output/Проявление-3D-коробки.zip")) == digest(archive / "Проявление-3D-коробки.zip")
assert not set(records["changed"]) & {"src/world.ts","src/inspect.ts","src/main.ts","src/sound.ts"}
def gallery(root):
    page = (root / "Сравнение.html").read_text(encoding="utf-8")
    rows = json.loads(re.search(r"^const pairs=(.+)$", page, flags=re.MULTILINE).group(1))
    pairs = {row[0]: [digest(root / "views" / pic) for pic in row[2:4]] for row in rows}
    assert len(pairs) == len(rows)
    return pairs


historical = gallery(archive / "demo-3d")
current = gallery(build.parent)
keys = "profile room intro left right shell rim inside top elbow pivot base above light limit matte halo".split()
assert len(historical) == 52 and len(current) == 69
assert list(current) == ["desk-lamp-"+k for k in keys] + list(historical)
assert all(current["desk-lamp-"+k][0] != current["desk-lamp-"+k][1] for k in keys)
with zipfile.ZipFile(archive/"source.zip") as old:
    for name in old.namelist():
        if name.startswith("docs/proyavlenie/qa-3d/boxes/"):
            assert old.read(name) == Path(name).read_bytes()
assert all(current[k] == files for k, files in historical.items())
records["historicalPairs"] = len(historical)
records["allPairs"] = len(current)
records["boxesZip"] = digest(Path("output/Проявление-3D-коробки.zip"))
dest = Path(".qa/check3d/integrity.json")
dest.parent.mkdir(exist_ok=True, parents=True)
dest.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")
print("Checked embedded assets:", len(records["assets"]), records["html"])
