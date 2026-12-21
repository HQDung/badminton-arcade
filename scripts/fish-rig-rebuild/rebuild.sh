#!/bin/sh
set -eu
cd "$(dirname "$0")"
npx --yes forma-3d@0.4.2 eval --strict --out reference/lagoon-raw.glb reference/lagoon.forma
npx --yes forma-3d@0.4.2 eval --strict --out gold-tail-source.glb gold-tail-source.forma
for script in split-dorsal-study.py cut-gold.py cap-gold.py gold-joint.py cut-six-study.py finish-six-puffer80.py replace-gold-tail.py replace-blue-tails.py; do python3 "$script"; done
shasum -a 256 six-tail-candidate.glb
