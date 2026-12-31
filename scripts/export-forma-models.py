"""Export and pack the documented Forma models, keeping the asset subdirectories."""
from pathlib import Path
from shutil import copyfile, copytree
from subprocess import run
import sys
import hashlib
import json
from tempfile import TemporaryDirectory

REPO = Path(__file__).resolve().parents[1]
MODELS = [("court", "umpire-chair"), ("club", "juice-stand"), ("court", "shuttle"), ("court", "zinnia-racket"), ("club", "zinnia-sling"), ("court", "amber-shuttle"), ("fishing", "lagoon"), ("fishing", "voyage"), ("fishing", "gear")]


MODELS.append(("skyline", "harbor"))
# Written by scripts/make-circus-forma.mjs.
for _name in "ball shoe chicken plate unicycle chair".split():
    MODELS.append(("circus", _name))
# Specs written by scripts/make-flight-forma.mjs.
for _name in ("bird", "ring"):
    MODELS.append(("flappy-bird", _name))
MODELS.append(("race", "kart-items"))
MODELS.append(("race", "kart-racers"))
for _name in ("phong", "dinh", "nhai", "luoi", "chui", "den", "do", "chuong", "giay", "non", "gieng", "domdom", "trang", "bong", "em", "nhang", "thay", "ruoc"):
    MODELS.append(("cemetery", _name))
# Written by scripts/make-safari-forma.mjs.
for _name in "buggy canhcut casau cay cuu dadieu denui gaunau gautrang gautruc goods hama heovoi ho honghac huou jeep khi lacda nai sutu tegiac trau vang voi volt".split():
    MODELS.append(("safari", _name))
# Written by scripts/make-door-forma.mjs.
for _name in "duaHau ot sauRieng chuoi chomChom sen zombie zombie-toc gate key".split():
    MODELS.append(("door", _name))


def export(output: Path):
    with TemporaryDirectory() as work:
        work = Path(work)
        for area, name in MODELS:
            if area == 'fishing' and name == 'lagoon':
                rebuild = work / 'fish-rig-rebuild'
                copytree(REPO / 'scripts' / 'fish-rig-rebuild', rebuild)
                # Always use the canonical source, never an unchecked bundled copy.
                source = REPO / 'src/assets/fishing/forma/lagoon.forma'
                copyfile(source, rebuild / 'reference/lagoon.forma')
                run(['sh', str(rebuild / 'rebuild.sh')], check=True)
                candidate = rebuild / 'six-tail-candidate.glb'
                table = json.loads((REPO / 'src/assets/fishing/lagoon.rig.json').read_text())
                assert hashlib.sha256(source.read_bytes()).hexdigest() == table['formaSha256']
                assert hashlib.sha256(candidate.read_bytes()).hexdigest() == table['glbSha256']
                copyfile(candidate, work / 'lagoon.glb')
                continue
            source = REPO / "src" / "assets" / area / "forma" / f"{name}.forma"
            raw = work / f"{name}.raw.glb"
            packed = work / f"{name}.glb"
            run(["npx", "--yes", "forma-3d@0.4.2", "eval", "--strict", "--out", str(raw), str(source)],
                cwd=REPO, check=True)
            spec = source.parent.parent / f"{name}.json"
            run([sys.executable, str(REPO / "scripts" / "pack-forma-stall.py"), str(raw), str(packed), str(spec)],
                check=True)

        crowd_props = ("banner-yellow", "banner-pink", "phone")
        concert = output / "concert"
        concert.mkdir(parents=True, exist_ok=True)
        for name in crowd_props:
            source = REPO / "src" / "assets" / "concert" / "forma" / f"{name}.forma"
            run(["npx", "--yes", "forma-3d@0.4.2", "eval", "--strict",
                 "--out", str(concert / f"{name}.glb"), str(source)], cwd=REPO, check=True)
        run([sys.executable, str(REPO / "scripts/soft/concert-crowd.py"), str(concert / "soft")], check=True)

        run(['node', str(REPO / 'scripts/export-goku.mjs'), str(output.resolve())], check=True)
        run(['node', str(REPO / 'scripts/export-harry.mjs')], check=True)
        harry_out = output / 'harry'
        harry_out.mkdir(parents=True, exist_ok=True)
        copyfile(REPO / 'src/assets/harry/pistol.glb', harry_out / 'pistol.glb')
        for area, name in MODELS:
            destination = output / area / f"{name}.glb"
            destination.parent.mkdir(parents=True, exist_ok=True)
            copyfile(work / f"{name}.glb", destination)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 scripts/export-forma-models.py <output-assets-directory>")
    export(Path(sys.argv[1]))
