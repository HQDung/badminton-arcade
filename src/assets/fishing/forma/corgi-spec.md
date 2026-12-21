# Corgi

- Forma: `corgi-final.forma`; GLB: `corgi-final.glb`.
- Kích thước theo Forma strict: 1.64 × 0.68 × 1.28 (X × Y × Z); bbox [-0.72,-0.34,-0.54] đến [0.92,0.34,0.74].
- Hướng đề xuất: nhìn 3/4 từ phía +X, -Y; Z hướng lên. Chưa kiểm hình bằng camera.
- Palette RGB tuyến tính: gold (0.95,0.55,0.16), cream (1,0.91,0.74), ink (0.07,0.04,0.09), pink (1,0.3,0.4); roughness 0.8.
- Xuất: `npx --yes forma-3d@0.4.2 eval --strict --out corgi-final.glb corgi-final.forma`.
- Chưa kiểm trực quan nụ cười hoặc tích hợp.

## Canvas projection

The approved GLB is preserved at `src/assets/fishing/corgi.glb`. Regenerate
`src/assets/fishing/voxel/corgi.svg` with `python3 scripts/project-corgi.py`.
Projection uses GLB X/Z ground axes and Y up, looking from Forma +X/-Y.
The renderer anchors the sprite feet on the existing pier and retains a small
canvas corgi when image loading fails. Visual approval in-game remains pending.
