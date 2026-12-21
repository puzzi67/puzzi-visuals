#!/usr/bin/env python3
"""Публикация обновления: кладёт файлы в updates/ и переписывает updates/latest.json.

  python3 tools/publish.py --mod path/to/puzzi-visuals-1.14.0.jar 1.14.0
  python3 tools/publish.py --launcher path/to/puzzi-launcher.jar 1.2.0
  python3 tools/publish.py --fabric path/to/fabric-api-X.jar X

Старые версии из updates/ удаляются. После — commit + push в main.
"""
import hashlib, json, shutil, sys
from pathlib import Path

U = Path(__file__).resolve().parent.parent / "updates"
MAN = U / "latest.json"


def sha1(p):
    h = hashlib.sha1()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 16), b""):
            h.update(b)
    return h.hexdigest()


def put(src, name):
    src = Path(src)
    dst = U / name
    if src.resolve() != dst.resolve():
        shutil.copyfile(src, dst)
    return dst


def drop_old(prefix, keep):
    for p in U.iterdir():
        if p.name.startswith(prefix) and p.name != keep:
            p.unlink()


def main(a):
    m = json.loads(MAN.read_text()) if MAN.exists() else {"mods": []}
    kind, path, ver = a[0], a[1], a[2]
    if kind == "--launcher":
        name = f"puzzi-launcher-{ver}.jar"
        d = put(path, name); drop_old("puzzi-launcher-", name)
        m["launcher"] = {"version": ver, "file": name, "sha1": sha1(d)}
    else:
        target, prefix, name = {
            "--mod": ("puzzi-visuals.jar", "puzzi-visuals", f"puzzi-visuals-{ver}.jar"),
            "--fabric": ("fabric-api.jar", "fabric-api", Path(path).name),
        }[kind]
        d = put(path, name); drop_old(prefix, name)
        m["mods"] = [x for x in m["mods"] if x["name"] != target] + [
            {"name": target, "prefix": prefix, "version": ver, "file": name, "sha1": sha1(d)}]
        m["mods"].sort(key=lambda x: x["name"] != "puzzi-visuals.jar")
    MAN.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n")
    print(MAN.read_text())


if __name__ == "__main__":
    main(sys.argv[1:])
