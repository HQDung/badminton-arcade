# Corgi v4: review candidate

`corgi.forma` editable Forma; `corgi.glb` is strict export. Rebuild in this folder: `python3 make-model.py`; `npx --yes forma-3d@0.4.2 eval --strict --out corgi.glb corgi.forma`; `python3 project.py corgi`; `python3 review-images.py` (comparison requires sibling v1). Python needs Pillow and NumPy. See export.log for geometry and bounds. Camera +X/-Y elevated, head rotated -22° around neck and raised 0.11 units. Forma +X forward, +Z up. Colors are specified in make-model.py.

`corgi-248.png` is the primary transparent depth-buffered sprite for the 62×52 draw rectangle. Foot anchor is (31,51) in that rectangle; 248×208 is 4×. `corgi-62.png` and `corgi-35.png` are downsampled; `corgi.svg` is painter-sorted reference only and can differ. The rendered image remains a static projection; the GLB is the model source.

`before-after.png` compares v3/v4. `bridge-poses.png` is an illustrative composite, not the game scene: identical sprite at stand, 320 ms peak (23 px up), 640 ms landing, and reduced motion standing. No angler or fishing rod included, so occlusion and actual placement are unverified. For game scaling the existing draw uses catScale horizontally and min(catScale, artScale) vertically; the 23 px jump is multiplied by artScale. No runtime integration or animation test was performed.

`blue-size-check.png` shows 62 and 35 pixel renders enlarged with nearest-neighbor. Chest overlaps body (X .32–.465) and front collar touches near band; 3D union exported watertight. Collar and belly require Design review.

Repo projection: `python3 scripts/project-corgi.py corgi` writes the primary sprite directly to `src/assets/fishing/voxel/corgi-248.png`. Optional second argument is an output directory for reference SVG and auxiliary PNGs. Requires Pillow and NumPy. Strict GLB and projected PNG were reproduced byte-identically.

Shore fix A: ground-depth projection coefficient is 0.015 (formerly 0.24), keeping near front/rear feet level. Approved shore-fix/v1 assets; GLB and foot anchor (31,51) unchanged.
