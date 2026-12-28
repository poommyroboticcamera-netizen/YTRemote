"""Build Windows and Linux distributions from verified official Node archives."""
import hashlib
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = "24.24.0"
DIGESTS = {
    "win-x64": "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc",
    "win-arm64": "e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f",
    "linux-x64": "e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17",
    "linux-arm64": "1d72b6c0f94bed300f455af7a57c373b1b899cf6768c51176b336a200db5de31",
}


def prepare(dest, platform, runtimes):
    win = platform.startswith("win-")
    base = f"node-v{VERSION}-{platform}"
    source = runtimes / (base + (".zip" if win else ".tar.xz"))
    if hashlib.sha256(source.read_bytes()).hexdigest() != DIGESTS[platform]:
        raise ValueError(f"Node archive digest mismatch: {source}")
    dest.mkdir()
    if win:
        with zipfile.ZipFile(source) as z:
            (dest / "node.exe").write_bytes(z.read(base + "/node.exe"))
            (dest / "NODE-LICENSE").write_bytes(z.read(base + "/LICENSE"))
    else:
        with tarfile.open(source, "r:xz") as t:
            for name, target in [("bin/node", "node"), ("LICENSE", "NODE-LICENSE")]:
                with t.extractfile(base + "/" + name) as src, (dest / target).open("wb") as dst:
                    shutil.copyfileobj(src, dst)
        (dest / "node").chmod(0o755)
        (dest / "arch").write_text(platform.split("-")[1])
        shutil.copy2(ROOT / "desktop/install.sh", dest)
    for name in ("beam.cjs", "mac/service.cjs", "THIRD-PARTY.txt", "INSTALL.md"):
        shutil.copy2(ROOT / name, dest / Path(name).name)
    (dest / "public").mkdir()
    for row in (ROOT / "mac/checksums.txt").read_text().splitlines():
        _, name = row.split("  ")
        if name.startswith("public/"):
            shutil.copy2(ROOT / name, dest / name)
    # Only the player label varies. Keep wire keys, intent URLs and platform detection intact.
    html = dest / "public/index.html"
    html.write_text(html.read_text().replace("MAC PLAYER", "PC PLAYER"))
    js = dest / "public/app.js"
    source_text = js.read_text()
    first, last = source_text.index("const words ="), source_text.index("const icons =")
    labels = re.sub(r"\bMac\b", "PC", source_text[first:last], flags=re.ASCII)
    js.write_text(source_text[:first] + labels + source_text[last:])
    subprocess.run(["node", "--check", js], check=True)


def build(platform, runtimes, output):
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp) / "Beam-Remote"
        prepare(dest, platform, runtimes)
        arch = platform.split("-")[1]
        if platform.startswith("win-"):
            target = output / f"Beam-1.7-Windows-{arch}-Setup.exe"
            subprocess.run(["convert", "public/beam.png", "-define",
                            "icon:auto-resize=256,128,64,48,32,16", "Beam.ico"], cwd=dest, check=True)
            shutil.copy2(ROOT / "desktop/windows.nsi", dest)
            args = ["-DARM64"] if arch == "arm64" else []
            subprocess.run(["makensis", "-V2", f"-DOUTPUT={target}", *args, "windows.nsi"],
                           cwd=dest, check=True)
        else:
            target = output / f"Beam-1.7-Linux-{arch}.tar.xz"
            with tarfile.open(target, "w:xz", preset=3) as t:
                t.add(dest, arcname=dest.name)
        print(target, target.stat().st_size, flush=True)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit("python desktop/build.py RUNTIME_DIRECTORY OUTPUT_DIRECTORY [win-x64 win-arm64 linux-x64 linux-arm64]")
    subprocess.run(["node", "tools/checksums.cjs"], cwd=ROOT, check=True)
    output = Path(sys.argv[2]).resolve()
    output.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[3:] or DIGESTS:
        build(name, Path(sys.argv[1]).resolve(), output)
