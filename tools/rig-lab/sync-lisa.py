import argparse
from contextlib import contextmanager
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from xml.etree import ElementTree

from PIL import Image, ImageChops


ROOT = Path(__file__).resolve().parents[2]
PROJECT = Path(__file__).resolve().parent
CACHE = ROOT / "tmp" / "rive-sync"
ASSETS = ROOT / "assets" / "rig-lab"
RUNTIME_FILE = "characters.riv"
POSTERS = {"idle": "lisa-idle.webp", "open": "lisa-action.webp"}
OPEN_POSE_TIME = "8s"


@contextmanager
def sync_lock():
    with (CACHE / "sync.lock").open("a+b") as lock:
        if os.name == "nt":
            import msvcrt

            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def run_rive(*args):
    result = subprocess.run(
        ["rive", *map(str, args)],
        cwd=ROOT,
        env={**os.environ, "RIVE_NO_TUI": "1", "RIVE_ANALYTICS": "off"},
        capture_output=True,
        encoding="utf-8",
        errors="replace",
        timeout=75,
        check=False,
    )
    if result.returncode:
        detail = "\n".join((result.stderr + result.stdout).strip().splitlines()[-8:])
        raise RuntimeError(detail or f"Rive exited with code {result.returncode}")


def source_version(source):
    entries = sorted(path for path in source.rglob("*") if path.is_file())
    digest = sha256(Path(__file__).read_bytes())
    for path in entries:
        digest.update(path.relative_to(source).as_posix().encode("utf-8") + b"\0")
        digest.update(sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def check_contract(source):
    trees = {path: ElementTree.parse(path) for path in source.rglob("*.rml")}
    scene = next(
        ((path, tree, artboard) for path, tree in trees.items()
         for artboard in tree.findall(".//Artboard[@name='Lisa']")),
        None,
    )
    if scene is None or scene[2].find("StateMachine[@name='Rig']") is None:
        raise ValueError("The Editor file must contain the Lisa artboard and its Rig state machine.")
    artboard = scene[2]
    model = next(
        (model for tree in trees.values() for model in tree.findall(".//ViewModel")
         if model.get("id") == artboard.get("viewModelId")),
        None,
    )
    if model is None:
        raise ValueError("The Lisa artboard must use a view model.")
    instance_id = artboard.get("viewModelInstanceId") or model.get("defaultInstanceId")
    instance = next(
        (instance for instance in model.findall("ViewModelInstance") if instance.get("id") == instance_id),
        None,
    )
    if instance is None or instance.get("exports") != "true":
        raise ValueError("The Lisa artboard must have an exported view model instance.")
    for property_type, name in (("Boolean", "active"), ("Number", "revealProgress")):
        prop = model.find(f"ViewModelProperty{property_type}[@name='{name}']")
        has_value = prop is not None and any(
            value.get("viewModelPropertyId") == prop.get("id")
            for value in instance.findall(f"ViewModelInstance{property_type}")
        )
        if not has_value:
            raise ValueError(f"The Lisa view model is missing {name}.")
    return scene


def check_reveal(source, staging):
    data = staging / "playback.json"
    run_rive(source, "--data=active=true", f"--advance={OPEN_POSE_TIME}", f"--data-dump={data}")
    properties = json.loads(data.read_text(encoding="utf-8"))["viewModel"]["properties"]
    progress = next((prop["value"] for prop in properties if prop["path"] == "revealProgress"), 0)
    if progress < 0.999:
        raise ValueError("Open box must bring revealProgress to 1 before the welcome scene timeout.")


def restore_alpha(dark, light):
    dark = dark.convert("RGB")
    light = light.convert("RGB")

    def unpremultiply(channel, alpha):
        return round(min(255, channel * 255 / alpha)) if alpha else 0

    rgba = Image.new("RGBA", dark.size)
    delta = ImageChops.subtract(light, dark).convert("L")
    opacity = ImageChops.invert(delta)
    rgba.putdata([
        (*(unpremultiply(channel, alpha) for channel in rgb), alpha)
        for rgb, alpha in zip(dark.get_flattened_data(), opacity.get_flattened_data())
    ])
    return rgba


def export_posters(source, staging, scene):
    path, tree, artboard = scene
    original = path.read_bytes()
    fill = ElementTree.Element("Fill")
    paint = ElementTree.SubElement(fill, "SolidColor")
    # CLI captures have an opaque preview background. Two known mattes recover alpha for the home poster.
    artboard.insert(0, fill)
    try:
        for matte, color in (("black", "FF000000"), ("white", "FFFFFFFF")):
            paint.set("colorValue", color)
            tree.write(path, encoding="utf-8")
            capture_posters(source, staging, matte)
    finally:
        path.write_bytes(original)

    for state, filename in POSTERS.items():
        with Image.open(staging / f"{state}-black.png") as dark, Image.open(staging / f"{state}-white.png") as light:
            restore_alpha(dark, light).save(staging / filename, "WEBP", quality=90, method=6)


def capture_posters(source, staging, matte):
    for state in POSTERS:
        frame = staging / f"{state}-{matte}.png"
        pose = ("--data=active=true", f"--advance={OPEN_POSE_TIME}") if state == "open" else ()
        run_rive(source, f"--screenshot={frame}", *pose)


def asset_hashes(directory, names):
    return {name: sha256((directory / name).read_bytes()).hexdigest() for name in names}


def assets_current(metadata, version, outputs):
    try:
        record = json.loads(metadata.read_text(encoding="ascii"))
        return record == {"source": version, "assets": asset_hashes(ASSETS, outputs)}
    except (OSError, ValueError):
        return False


def install_assets(staging, metadata, record):
    manifest = staging / metadata.name
    manifest.write_text(json.dumps(record), encoding="ascii")
    ASSETS.mkdir(parents=True, exist_ok=True)
    backup = staging / "previous"
    backup.mkdir()
    for name in record["assets"]:
        current = ASSETS / name
        if current.exists():
            shutil.copyfile(current, backup / name)

    replaced = []
    try:
        for name in record["assets"]:
            os.replace(staging / name, ASSETS / name)
            replaced.append(name)
        os.replace(manifest, metadata)
    except (OSError, KeyboardInterrupt):
        for name in reversed(replaced):
            previous = backup / name
            if previous.exists():
                os.replace(previous, ASSETS / name)
            else:
                (ASSETS / name).unlink(missing_ok=True)
        raise


def sync():
    metadata = CACHE / "release.json"
    with TemporaryDirectory(prefix="export-", dir=CACHE) as temporary:
        staging = Path(temporary)
        source = staging / "source"
        source.mkdir()
        shutil.copyfile(PROJECT / "rive.yaml", source / "rive.yaml")
        run_rive("pull", source, "--yes", "--quiet")
        version = source_version(source)
        outputs = (*POSTERS.values(), RUNTIME_FILE)
        if assets_current(metadata, version, outputs):
            return False

        scene = check_contract(source)
        check_reveal(source, staging)
        export_posters(source, staging, scene)
        run_rive(source, "--publish=local", f"--output-dir={staging}")
        if (staging / RUNTIME_FILE).read_bytes()[:4] != b"RIVE":
            raise ValueError("Rive did not produce a valid runtime file.")
        install_assets(staging, metadata, {"source": version, "assets": asset_hashes(staging, outputs)})
        return True


def main():
    parser = argparse.ArgumentParser(description="Update local Lisa assets from the linked Rive Editor file.")
    parser.parse_args()
    if not shutil.which("rive"):
        parser.error("Rive CLI is required on PATH.")
    CACHE.mkdir(parents=True, exist_ok=True)
    try:
        with sync_lock():
            changed = sync()
        print("Lisa assets updated." if changed else "Lisa assets are up to date.")
        return 0
    except (OSError, RuntimeError, ValueError, subprocess.TimeoutExpired, ElementTree.ParseError) as error:
        print(f"Lisa sync failed: {error}")
        return 1
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
