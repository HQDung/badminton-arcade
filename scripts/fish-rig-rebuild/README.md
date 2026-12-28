# Lagoon rig rebuild

Source pipeline from the approved fin-contact rebuild. Requires Python 3, NumPy, Pillow and Forma 0.4.2 (via npx).

`python3 scripts/export-forma-models.py <output-assets-directory>` runs this chain in a temporary directory, copies the canonical Forma source and verifies the resulting GLB SHA against `src/assets/fishing/lagoon.rig.json` before copying the output. The lagoon bypasses the general packer because repacking would invalidate triangle ranges. The rig JSON must accompany any approved model update; do not regenerate or weaken the locked hashes to accept a different output.

Current GLB: 8272 total triangles, 5182 assigned to the six rigged cells. All remaining cells retain legacy effects.

Approved Shark fins belong to head; rebuild output is `six-tail-candidate.glb`.
