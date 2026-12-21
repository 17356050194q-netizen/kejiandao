"""Package only intended project files and public deliverables. Python 3.9+."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
from json import loads

root = Path(__file__).resolve().parent.parent
out = root / "output"
version = loads((root / "package.json").read_text("utf-8"))["version"]
deny = {".signing", ".local", ".gradle", ".git", "build", "node_modules", "__pycache__"}

def read_file(relative):
    p = root / relative
    if (p.is_symlink() or not p.resolve().is_relative_to(root)
            or deny.intersection(relative.parts)
            or p.suffix.lower() in {".p12", ".dpapi", ".keystore", ".jks", ".zip", ".log", ".tmp", ".pyc"}
            or p.name.startswith(".env")):
        raise ValueError(f"Unexpected file in distribution: {relative}")
    return p.read_bytes()

def write(filename, files):
    with ZipFile(out / filename, "w", compression=ZIP_DEFLATED, compresslevel=7) as archive:
        for name, data in sorted(files.items()):
            archive.writestr(name, data)
    with ZipFile(out / filename) as archive:
        if archive.testzip() or set(archive.namelist()) != set(files):
            raise ValueError(filename)
        for name in archive.namelist():
            if archive.read(name) != files[name]:
                raise ValueError(name)
    print(filename, len(files), "files", (out / filename).stat().st_size, "bytes")

def collect(folder, suffixes):
    for file in sorted((root / folder).rglob("*")):
        if file.is_file() and file.suffix.lower() in suffixes:
            rel = file.relative_to(root)
            yield rel.as_posix(), read_file(rel)

def main():
    package = {}
    samples = ["使用说明.md", "分步教程.md", "实测预览.png", "海盐手账.kjskin", "鲸海自习室.kjskin", "鲸海自习室-手机壁纸.png", "课表模板.csv"]
    for name in samples + ["SHA256SUMS.txt"]:
        package[name] = read_file(Path("output", name))
    release = f"https://github.com/17356050194q-netizen/kejiandao/releases/download/v{version}/"
    package["使用说明.md"] = package["使用说明.md"].replace(release.encode("ascii"), b"")
    for name in ["LICENSE", "THIRD_PARTY_NOTICES.md", "art/ark-OFL.txt"]:
        package[name] = read_file(Path(name))
    package.update(collect("licenses", {".txt"}))
    entries = dict()
    for line in package["SHA256SUMS.txt"].decode("ascii").splitlines():
        digest, name = line.split("  ")
        entries[name] = digest
    if set(entries) != {f"Kejiandao-{v}-{version}.apk" for v in ["general", "ncpu"]}:
        raise ValueError("Missing expected APKs")
    for name, digest in entries.items():
        data = read_file(Path("output", name))
        if sha256(data).hexdigest() != digest:
            raise ValueError(f"Stale checksum for {name}")
        package[name] = data
    for key, value in collect("output/安卓截图", {".png"}):
        package[key[len("output/"):]] = value
    for name in ["学校入口.md", "皮肤接口.md", "skin.schema.json", "验证记录.md"]:
        data = read_file(Path("docs",name))
        if name == "皮肤接口.md":
            text = data.decode("utf-8").replace("../output/", "../")
            data = text.split("## 开发与验证")[0].encode("utf-8")
        package["资料/" + name] = data
    write(f"Kejiandao-Android-{version}.zip", package)
    source = {}
    for name in ["README.md", ".gitignore", ".gitattributes", "LICENSE", "THIRD_PARTY_NOTICES.md",
                 "build.gradle", "gradle.properties", "settings.gradle", "gradlew", "gradlew.bat",
                 "package.json", "package-lock.json", "app/build.gradle"]:
        source[name] = read_file(Path(name))
    for folder, suffixes in {
        "gradle/wrapper": {".jar", ".properties"}, "app/src": {".xml", ".png", ".java"}, "licenses": {".txt"},
        "art": {".png", ".woff2", ".txt"}, "web": {".js", ".jsx", ".html", ".css"},
        "tools": {".mjs", ".ps1", ".py"}, "tests": {".mjs"}, "docs": {".md", ".json"}
    }.items():
        source.update(collect(folder, suffixes))
    for name in samples:
        source["output/"+name] = read_file(Path("output", name))
    source.update(collect("output/安卓截图", {".png"}))
    write(f"Kejiandao-source-{version}.zip", source)

if __name__ == "__main__":
    main()

