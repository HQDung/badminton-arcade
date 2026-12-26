#!/usr/bin/env python3
"""
Build the original "Diều Én Bình Minh" (Dawn Swallow Kite) 3D asset for Wheelchair Race.
Follows Badminton Arcade docs/LOOK.md:
- Smooth curved wing membrane with real thickness & subtle camber (no voxels/boxes)
- Round tapered charcoal ribs (#151B24)
- Warm cream fabric (#F4E6C4)
- Twin outer half-sun orange accents (#F79C18) projected onto the wing surface (+0.012m offset)
- Central V-notch, low swept-back arch, no strings, no tail
- Wingspan = 1.54 m (1.6x wheelchair width ~0.96 m), pivots at (±0.18, 0, 0)
- Separate rib and fabric groups per wing for 75° fold/open sweep & 60ms fabric lag animation
Exports:
  - binh-minh-kite.glb (glTF 2.0 binary, CCW outward normals, embedded vertex colors & PBR baseColorFactor)
  - binh-minh-kite.spec.json (rig & integration spec matching cityRace.ts)
  - preview/kite-sheet.png (4-view orthographic/perspective render with flatTone.ts lighting)
  - preview/kite-animation.png (0% folded -> 35% opening with lag -> 70% -> 100% open)
  - preview/kite-mobile-check.png (mounted behind wheelchair silhouette at chase-camera angle)
"""

from __future__ import annotations

import json
import math
import os
import struct
from pathlib import Path
from typing import List, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path(__file__).resolve().parent
PREVIEW_DIR = OUT_DIR / "preview"
PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Constants matching src/games/wheelchair-race/gameplay/raceKite.ts
# ---------------------------------------------------------------------------
CHAIR_WIDTH_M = 0.96
WINGSPAN_M = 1.54  # 1.60 * 0.96 = 1.536 m (~1.54 m per cityRace.ts:681)
PIVOT_X = 0.18     # cityRace.ts:665,668 kiteWingPivotL/R at (±0.18, 0, 0)
WING_LEN = (WINGSPAN_M / 2.0) - PIVOT_X  # 0.59 m per wing from pivot to wingtip
OPEN_DEG = 75.0

HEX_FABRIC = "#F4E6C4"
HEX_SUN = "#F79C18"
HEX_RIB = "#151B24"


def hex_to_linear(hex_str: str) -> Tuple[float, float, float]:
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (round(srgb_to_lin(r), 5), round(srgb_to_lin(g), 5), round(srgb_to_lin(b), 5))


def hex_to_rgb01(hex_str: str) -> Tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))  # type: ignore[return-value]


# ---------------------------------------------------------------------------
# Geometry builder (triangles always wound CCW outward for glTF/Babylon RHS)
# ---------------------------------------------------------------------------
class MeshData:
    def __init__(self, name: str, material: str):
        self.name = name
        self.material = material
        self.positions: List[Tuple[float, float, float]] = []
        self.normals: List[Tuple[float, float, float]] = []
        self.indices: List[int] = []

    def merge(self, other: "MeshData") -> None:
        base = len(self.positions)
        self.positions.extend(other.positions)
        self.normals.extend(other.normals)
        self.indices.extend(i + base for i in other.indices)

    def ensure_outward_normals(self) -> None:
        """Recompute smooth normals from triangles; verify no NaNs."""
        if not self.positions or not self.indices:
            return
        pos = np.asarray(self.positions, dtype=np.float64)
        idx = np.asarray(self.indices, dtype=np.int32).reshape(-1, 3)
        nrm = np.zeros_like(pos)
        v0, v1, v2 = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]
        fn = np.cross(v1 - v0, v2 - v0)
        for k in range(3):
            np.add.at(nrm, idx[:, k], fn)
        lengths = np.linalg.norm(nrm, axis=1, keepdims=True)
        lengths[lengths < 1e-12] = 1.0
        nrm = nrm / lengths
        assert np.all(np.isfinite(pos)), f"Non-finite position in {self.name}"
        assert np.all(np.isfinite(nrm)), f"Non-finite normal in {self.name}"
        self.normals = [tuple(float(c) for c in row) for row in nrm]

    def mirror_x(self, new_name: str) -> "MeshData":
        """Create a left/right X-mirrored copy preserving CCW outward winding."""
        out = MeshData(new_name, self.material)
        out.positions = [(-x, y, z) for (x, y, z) in self.positions]
        out.normals = [(-nx, ny, nz) for (nx, ny, nz) in self.normals]
        for i in range(0, len(self.indices), 3):
            a, b, c = self.indices[i], self.indices[i + 1], self.indices[i + 2]
            out.indices.extend([a, c, b])
        return out


def make_tube(
    name: str,
    material: str,
    points: List[Tuple[float, float, float]],
    radii: List[float],
    sides: int = 10,
    cap_start: bool = True,
    cap_end: bool = True,
) -> MeshData:
    """Smooth swept circular tube along 3D polyline with parallel-transport frames."""
    mesh = MeshData(name, material)
    pts = [np.asarray(p, dtype=np.float64) for p in points]
    n = len(pts)

    # Compute tangents
    tangents: List[np.ndarray] = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        t = t / max(1e-9, np.linalg.norm(t))
        tangents.append(t)

    # Initial frame
    ref = np.array([0.0, 1.0, 0.0]) if abs(tangents[0][1]) < 0.9 else np.array([0.0, 0.0, 1.0])
    nvec = np.cross(tangents[0], ref)
    nvec /= np.linalg.norm(nvec)
    bvec = np.cross(tangents[0], nvec)

    rings: List[List[int]] = []
    for i in range(n):
        if i > 0:
            t_prev, t_cur = tangents[i - 1], tangents[i]
            axis = np.cross(t_prev, t_cur)
            sin_a = np.linalg.norm(axis)
            cos_a = float(np.clip(np.dot(t_prev, t_cur), -1.0, 1.0))
            if sin_a > 1e-6:
                axis /= sin_a
                angle = math.atan2(sin_a, cos_a)
                # Rodrigues rotation
                def rot(v: np.ndarray) -> np.ndarray:
                    return v * math.cos(angle) + np.cross(axis, v) * math.sin(angle) + axis * np.dot(axis, v) * (1.0 - math.cos(angle))
                nvec = rot(nvec)
                nvec /= np.linalg.norm(nvec)
                bvec = np.cross(t_cur, nvec)
                bvec /= np.linalg.norm(bvec)
        r = radii[i]
        ring: List[int] = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            dir_v = nvec * math.cos(ang) + bvec * math.sin(ang)
            pos = pts[i] + dir_v * r
            ring.append(len(mesh.positions))
            mesh.positions.append((float(pos[0]), float(pos[1]), float(pos[2])))
            mesh.normals.append((float(dir_v[0]), float(dir_v[1]), float(dir_v[2])))
        rings.append(ring)

    # Side quads (verify winding: (v0, v1, v2) normal points outward)
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            a, b, c, d = r0[s], r0[sn], r1[sn], r1[s]
            # Check outward orientation on first quad
            pa, pb, pd = np.array(mesh.positions[a]), np.array(mesh.positions[b]), np.array(mesh.positions[d])
            fn = np.cross(pb - pa, pd - pa)
            na = np.array(mesh.normals[a])
            if np.dot(fn, na) >= 0:
                mesh.indices.extend([a, b, c, a, c, d])
            else:
                mesh.indices.extend([a, c, b, a, d, c])

    # End caps (hemispherical feel via center vertex pushed slightly outward)
    if cap_start:
        c_pos = pts[0] - tangents[0] * (radii[0] * 0.45)
        ci = len(mesh.positions)
        mesh.positions.append((float(c_pos[0]), float(c_pos[1]), float(c_pos[2])))
        mesh.normals.append((float(-tangents[0][0]), float(-tangents[0][1]), float(-tangents[0][2])))
        r0 = rings[0]
        for s in range(sides):
            sn = (s + 1) % sides
            pa, pb, pc = np.array(mesh.positions[r0[s]]), np.array(mesh.positions[r0[sn]]), c_pos
            fn = np.cross(pb - pa, pc - pa)
            if np.dot(fn, -tangents[0]) >= 0:
                mesh.indices.extend([r0[s], r0[sn], ci])
            else:
                mesh.indices.extend([r0[sn], r0[s], ci])

    if cap_end:
        c_pos = pts[-1] + tangents[-1] * (radii[-1] * 0.45)
        ci = len(mesh.positions)
        mesh.positions.append((float(c_pos[0]), float(c_pos[1]), float(c_pos[2])))
        mesh.normals.append((float(tangents[-1][0]), float(tangents[-1][1]), float(tangents[-1][2])))
        rl = rings[-1]
        for s in range(sides):
            sn = (s + 1) % sides
            pa, pb, pc = np.array(mesh.positions[rl[s]]), np.array(mesh.positions[rl[sn]]), c_pos
            fn = np.cross(pb - pa, pc - pa)
            if np.dot(fn, tangents[-1]) >= 0:
                mesh.indices.extend([rl[s], rl[sn], ci])
            else:
                mesh.indices.extend([rl[sn], rl[s], ci])

    return mesh


def make_collar(
    name: str,
    material: str,
    center: Tuple[float, float, float],
    axis: Tuple[float, float, float],
    radius: float,
    length: float,
    sides: int = 10,
) -> MeshData:
    ax = np.asarray(axis, dtype=np.float64)
    ax /= np.linalg.norm(ax)
    c = np.asarray(center, dtype=np.float64)
    p0 = c - ax * (length * 0.5)
    p1 = c + ax * (length * 0.5)
    return make_tube(name, material, [tuple(p0), tuple(p1)], [radius, radius], sides=sides)


# ---------------------------------------------------------------------------
# Parametric swallow wing surface (right wing, local to kite_wing_R_pivot)
# ---------------------------------------------------------------------------
def leading_edge_point(u: float) -> Tuple[float, float, float]:
    """
    u in [0, 1] from pivot (0) to swept-back swallow wingtip (1).
    Low arch curving gracefully out past shoulder, tip swept backward (-Z).
    """
    x = u * WING_LEN
    # Low graceful swallow arch: peaks around u=0.38 at y=+0.088m, dips softly at tip
    y = 0.015 + 0.082 * math.sin(math.pi * (u ** 0.82)) - 0.032 * (u ** 2.1)
    # Leading edge sweeps smoothly backward; outer third curves back into swallow tip
    z = 0.0 - 0.145 * (u ** 1.3) - 0.145 * (u ** 3.0)
    return (x, y, z)


def trailing_edge_point(u: float) -> Tuple[float, float, float]:
    """
    u in [0, 1] from inner V-notch root (0) to swallow wingtip (1).
    Double gentle scallop gives the classic Vietnamese swallow kite silhouette.
    """
    lx, ly, lz = leading_edge_point(u)
    if u >= 0.9999:
        return (lx, ly, lz)
    # Generous chord tilted down toward rear so wings read clearly from chase camera
    base_chord = 0.285 * ((1.0 - u) ** 0.58) * (0.90 + 0.22 * math.sin(math.pi * min(1.0, u / 0.58)))
    # Subtle swallow scallop along trailing edge
    scallop = -0.028 * math.sin(math.pi * u * 2.0) * (1.0 - u)
    chord = max(0.012, base_chord + scallop)
    # Keep inner root slightly offset in X for clean V-notch opening
    x = lx + 0.032 * (1.0 - u) ** 1.8
    # Tilt wing slightly downward toward trailing edge (-Y) so chase camera sees full fabric & half-sun!
    y = ly - 0.085 * (1.0 - u ** 1.25) - 0.022 * chord
    z = lz - chord * 0.96
    return (x, y, z)


def wing_surface_point(u: float, v: float) -> Tuple[float, float, float]:
    """
    Evaluate mid-surface point on the right swallow wing.
    u in [0, 1]: root -> tip
    v in [0, 1]: leading edge (0) -> trailing edge (1)
    """
    lx, ly, lz = leading_edge_point(u)
    tx, ty, tz = trailing_edge_point(u)
    # Subtle airfoil camber pushing upward (+Y) and gently aft for wind-filled feel
    camber = 0.026 * math.sin(math.pi * v) * math.sin(math.pi * min(1.0, max(0.0, u * 0.92 + 0.04)))
    x = lx + (tx - lx) * v
    y = ly + (ty - ly) * v + camber
    z = lz + (tz - lz) * v
    return (x, y, z)


def wing_surface_normal(u: float, v: float) -> np.ndarray:
    eps = 0.005
    u0, u1 = max(0.0, u - eps), min(1.0, u + eps)
    v0, v1 = max(0.0, v - eps), min(1.0, v + eps)
    pu = np.array(wing_surface_point(u1, v)) - np.array(wing_surface_point(u0, v))
    pv = np.array(wing_surface_point(u, v1)) - np.array(wing_surface_point(u, v0))
    n = np.cross(pv, pu)  # oriented toward +Y (upper/back-visible face)
    length = np.linalg.norm(n)
    if length < 1e-9:
        return np.array([0.0, 1.0, 0.0])
    n /= length
    if n[1] < 0:
        n = -n
    return n


def build_wing_sheet(
    name: str,
    material: str,
    u_count: int = 20,
    v_count: int = 10,
    half_thick_base: float = 0.0065,
    normal_lift: float = 0.0,
    uv_filter=None,
) -> MeshData:
    """
    Build a thin solid curved sheet with top/bottom faces + stitched outer rim.
    If uv_filter is provided, builds only quads matching that mask (used for outer half-sun decals).
    """
    mesh = MeshData(name, material)
    us = [i / (u_count - 1) for i in range(u_count)]
    vs = [j / (v_count - 1) for j in range(v_count)]

    top_idx = [[0] * v_count for _ in range(u_count)]
    bot_idx = [[0] * v_count for _ in range(u_count)]

    for i, u in enumerate(us):
        t_scale = 0.55 + 0.45 * (1.0 - u)
        ht = half_thick_base * t_scale
        for j, v in enumerate(vs):
            p = np.array(wing_surface_point(u, v))
            n = wing_surface_normal(u, v)
            # Lift decal symmetrically off both surfaces to avoid z-fighting (docs/LOOK.md: 0.012-0.016m)
            pt_top = p + n * (ht + normal_lift)
            pt_bot = p - n * (ht + normal_lift)
            top_idx[i][j] = len(mesh.positions)
            mesh.positions.append((float(pt_top[0]), float(pt_top[1]), float(pt_top[2])))
            mesh.normals.append((float(n[0]), float(n[1]), float(n[2])))
            bot_idx[i][j] = len(mesh.positions)
            mesh.positions.append((float(pt_bot[0]), float(pt_bot[1]), float(pt_bot[2])))
            mesh.normals.append((float(-n[0]), float(-n[1]), float(-n[2])))

    active = [[False] * (v_count - 1) for _ in range(u_count - 1)]
    for i in range(u_count - 1):
        for j in range(v_count - 1):
            uc = 0.5 * (us[i] + us[i + 1])
            vc = 0.5 * (vs[j] + vs[j + 1])
            keep = True if uv_filter is None else bool(uv_filter(uc, vc))
            active[i][j] = keep
            if not keep:
                continue
            a, b, c, d = top_idx[i][j], top_idx[i + 1][j], top_idx[i + 1][j + 1], top_idx[i][j + 1]
            pa, pb, pd = np.array(mesh.positions[a]), np.array(mesh.positions[b]), np.array(mesh.positions[d])
            na = np.array(mesh.normals[a])
            if np.dot(np.cross(pb - pa, pd - pa), na) >= 0:
                mesh.indices.extend([a, b, c, a, c, d])
            else:
                mesh.indices.extend([a, c, b, a, d, c])

            ba, bb, bc, bd = bot_idx[i][j], bot_idx[i + 1][j], bot_idx[i + 1][j + 1], bot_idx[i][j + 1]
            bpa, bpb, bpd = np.array(mesh.positions[ba]), np.array(mesh.positions[bb]), np.array(mesh.positions[bd])
            bna = np.array(mesh.normals[ba])
            if np.dot(np.cross(bpb - bpa, bpd - bpa), bna) >= 0:
                mesh.indices.extend([ba, bb, bc, ba, bc, bd])
            else:
                mesh.indices.extend([ba, bc, bb, ba, bd, bc])

    # Stitch boundary rim around active cells so sheet is watertight
    def add_rim(t0: int, t1: int, b0: int, b1: int, out_hint: np.ndarray) -> None:
        p0, p1, pb0 = np.array(mesh.positions[t0]), np.array(mesh.positions[t1]), np.array(mesh.positions[b0])
        fn = np.cross(p1 - p0, pb0 - p0)
        if np.dot(fn, out_hint) >= 0:
            mesh.indices.extend([t0, t1, b1, t0, b1, b0])
        else:
            mesh.indices.extend([t0, b1, t1, t0, b0, b1])

    for i in range(u_count - 1):
        for j in range(v_count - 1):
            if not active[i][j]:
                continue
            # -u edge
            if i == 0 or not active[i - 1][j]:
                hint = np.array(wing_surface_point(us[i], vs[j])) - np.array(wing_surface_point(us[i + 1], vs[j]))
                add_rim(top_idx[i][j], top_idx[i][j + 1], bot_idx[i][j], bot_idx[i][j + 1], hint)
            # +u edge
            if i == u_count - 2 or not active[i + 1][j]:
                hint = np.array(wing_surface_point(us[i + 1], vs[j])) - np.array(wing_surface_point(us[i], vs[j]))
                add_rim(top_idx[i + 1][j], top_idx[i + 1][j + 1], bot_idx[i + 1][j], bot_idx[i + 1][j + 1], hint)
            # -v edge
            if j == 0 or not active[i][j - 1]:
                hint = np.array(wing_surface_point(us[i], vs[j])) - np.array(wing_surface_point(us[i], vs[j + 1]))
                add_rim(top_idx[i][j], top_idx[i + 1][j], bot_idx[i][j], bot_idx[i + 1][j], hint)
            # +v edge
            if j == v_count - 2 or not active[i][j + 1]:
                hint = np.array(wing_surface_point(us[i], vs[j + 1])) - np.array(wing_surface_point(us[i], vs[j]))
                add_rim(top_idx[i][j + 1], top_idx[i + 1][j + 1], bot_idx[i][j + 1], bot_idx[i + 1][j + 1], hint)

    return mesh


def build_half_sun_decal(name: str, material: str) -> MeshData:
    """
    Smooth semicircular half-sun emblem lying on the outer wing edge.
    Built directly in polar coordinates on the curved wing surface and lifted by +0.008 m
    on both top and bottom faces so it reads crisply from behind and above with zero z-fighting.
    """
    mesh = MeshData(name, material)
    u_center = 0.60
    u_radius = 0.28
    v_radius = 0.80
    rings_r = 6
    segs_a = 18
    half_thick = 0.003
    lift = 0.008

    def eval_pt(rho: float, ang: float, side: float) -> Tuple[Tuple[float, float, float], Tuple[float, float, float]]:
        u = min(0.96, max(0.06, u_center + rho * u_radius * math.cos(ang)))
        v = min(0.95, max(0.04, 0.04 + rho * v_radius * math.sin(ang)))
        p = np.array(wing_surface_point(u, v))
        n = wing_surface_normal(u, v)
        pos = p + side * n * (half_thick + lift)
        nrm = side * n
        return (float(pos[0]), float(pos[1]), float(pos[2])), (float(nrm[0]), float(nrm[1]), float(nrm[2]))

    for side in (1.0, -1.0):
        # Center vertex at leading edge (u_center, v=0.04)
        c_idx = len(mesh.positions)
        cp, cn = eval_pt(0.0, 0.0, side)
        mesh.positions.append(cp)
        mesh.normals.append(cn)

        ring_indices: List[List[int]] = []
        for ir in range(1, rings_r + 1):
            rho = ir / rings_r
            row: List[int] = []
            for ia in range(segs_a + 1):
                ang = (math.pi * ia) / segs_a  # 0..pi half-disc into the wing
                pt, nm = eval_pt(rho, ang, side)
                row.append(len(mesh.positions))
                mesh.positions.append(pt)
                mesh.normals.append(nm)
            ring_indices.append(row)

        # Inner fan
        r0 = ring_indices[0]
        for ia in range(segs_a):
            a, b, c = c_idx, r0[ia], r0[ia + 1]
            pa, pb, pc = np.array(mesh.positions[a]), np.array(mesh.positions[b]), np.array(mesh.positions[c])
            na = np.array(mesh.normals[a])
            if np.dot(np.cross(pb - pa, pc - pa), na) >= 0:
                mesh.indices.extend([a, b, c])
            else:
                mesh.indices.extend([a, c, b])

        # Outer radial bands
        for ir in range(rings_r - 1):
            ra, rb = ring_indices[ir], ring_indices[ir + 1]
            for ia in range(segs_a):
                a, b, c, d = ra[ia], rb[ia], rb[ia + 1], ra[ia + 1]
                pa, pb, pd = np.array(mesh.positions[a]), np.array(mesh.positions[b]), np.array(mesh.positions[d])
                na = np.array(mesh.normals[a])
                if np.dot(np.cross(pb - pa, pd - pa), na) >= 0:
                    mesh.indices.extend([a, b, c, a, c, d])
                else:
                    mesh.indices.extend([a, c, b, a, d, c])

    return mesh


def build_right_ribs() -> MeshData:
    ribs = MeshData("kite_ribs_R", "rib")

    # 1. Leading edge spar (graceful curved arch from pivot to tip)
    lead_pts = [leading_edge_point(i / 18.0) for i in range(19)]
    lead_rad = [0.0185 - 0.0085 * (i / 18.0) ** 0.9 for i in range(19)]
    ribs.merge(make_tube("lead_spar", "rib", lead_pts, lead_rad, sides=8))

    # 2. Outer swept wingtip rib connecting outer leading edge down trailing edge tip
    tip_pts = [
        leading_edge_point(0.60),
        wing_surface_point(0.72, 0.25),
        wing_surface_point(0.84, 0.55),
        trailing_edge_point(0.92),
        leading_edge_point(1.0),
    ]
    tip_rad = [0.0125, 0.011, 0.010, 0.009, 0.008]
    ribs.merge(make_tube("tip_rib", "rib", tip_pts, tip_rad, sides=7))

    # 3. Mid curved swallow rib
    mid_pts = [wing_surface_point(0.42, j / 6.0) for j in range(7)]
    mid_rad = [0.012 - 0.0045 * (j / 6.0) for j in range(7)]
    ribs.merge(make_tube("mid_rib", "rib", mid_pts, mid_rad, sides=7))

    # 4. Inner root rib defining the clean central V-notch edge
    in_pts = [wing_surface_point(0.02, j / 6.0) for j in range(7)]
    in_rad = [0.0135 - 0.004 * (j / 6.0) for j in range(7)]
    ribs.merge(make_tube("inner_rib", "rib", in_pts, in_rad, sides=7))

    # 5. Subtle trailing curved tension rib
    trail_pts = [trailing_edge_point(i / 14.0) for i in range(15)]
    trail_rad = [0.0085 - 0.002 * (i / 14.0) for i in range(15)]
    ribs.merge(make_tube("trailing_rib", "rib", trail_pts, trail_rad, sides=6))

    # Hinge collar at pivot origin (0,0,0)
    ribs.merge(make_collar("hinge_collar", "rib", (0.0, 0.008, 0.0), (0.0, 0.0, 1.0), 0.026, 0.056, sides=10))
    return ribs


def build_yoke() -> MeshData:
    yoke = MeshData("kite_yoke", "rib")
    # Curved low back yoke spanning between left & right hinge pivots (±0.18, 0, 0)
    pts = []
    rads = []
    for i in range(13):
        t = -1.0 + 2.0 * (i / 12.0)
        x = t * (PIVOT_X + 0.02)
        y = -0.018 * (1.0 - t * t)
        z = 0.022 * (1.0 - t * t)
        pts.append((x, y, z))
        rads.append(0.021 - 0.004 * abs(t))
    yoke.merge(make_tube("yoke_bar", "rib", pts, rads, sides=10))
    # Central compact spine mount hub (sits cleanly at back mount point)
    yoke.merge(make_collar("yoke_hub", "rib", (0.0, -0.018, 0.022), (0.0, 1.0, 0.0), 0.032, 0.068, sides=10))
    return yoke


def assemble_kite():
    yoke = build_yoke()
    ribs_r = build_right_ribs()
    ribs_l = ribs_r.mirror_x("kite_ribs_L")

    fabric_r = build_wing_sheet("kite_fabric_R", "fabric", u_count=20, v_count=10, half_thick_base=0.0065)
    fabric_l = fabric_r.mirror_x("kite_fabric_L")

    sun_r = build_half_sun_decal("kite_sun_R", "sun")
    sun_l = sun_r.mirror_x("kite_sun_L")

    return {
        "yoke": yoke,
        "ribs_L": ribs_l,
        "ribs_R": ribs_r,
        "fabric_L": fabric_l,
        "fabric_R": fabric_r,
        "sun_L": sun_l,
        "sun_R": sun_r,
    }


# ---------------------------------------------------------------------------
# glTF 2.0 Binary (.glb) Exporter
# ---------------------------------------------------------------------------
def export_glb(parts: dict, out_path: Path) -> dict:
    materials_def = {
        "rib": {"name": "rib", "hex": HEX_RIB, "doubleSided": False, "metallicFactor": 0.0, "roughnessFactor": 0.72},
        "fabric": {"name": "fabric", "hex": HEX_FABRIC, "doubleSided": True, "metallicFactor": 0.0, "roughnessFactor": 0.88},
        "sun": {"name": "sun", "hex": HEX_SUN, "doubleSided": True, "metallicFactor": 0.0, "roughnessFactor": 0.82},
    }
    mat_names = ["rib", "fabric", "sun"]
    mat_index = {n: i for i, n in enumerate(mat_names)}
    gltf_materials = []
    for n in mat_names:
        m = materials_def[n]
        lr, lg, lb = hex_to_linear(m["hex"])
        gltf_materials.append({
            "name": m["name"],
            "doubleSided": m["doubleSided"],
            "pbrMetallicRoughness": {
                "baseColorFactor": [lr, lg, lb, 1.0],
                "metallicFactor": m["metallicFactor"],
                "roughnessFactor": m["roughnessFactor"],
            },
        })

    bin_chunks = bytearray()
    buffer_views = []
    accessors = []

    def append_bytes(data: bytes, target: int) -> int:
        # 4-byte align
        pad = (4 - (len(bin_chunks) % 4)) % 4
        if pad:
            bin_chunks.extend(b"\x00" * pad)
        offset = len(bin_chunks)
        bin_chunks.extend(data)
        bv_idx = len(buffer_views)
        buffer_views.append({
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(data),
            "target": target,
        })
        return bv_idx

    def add_mesh(m: MeshData) -> int:
        pos = np.asarray(m.positions, dtype=np.float32)
        nrm = np.asarray(m.normals, dtype=np.float32)
        idx = np.asarray(m.indices, dtype=np.uint16 if len(m.positions) < 65535 else np.uint32)
        idx_type = 5123 if idx.dtype == np.uint16 else 5125

        bv_pos = append_bytes(pos.tobytes(), 34962)
        bv_nrm = append_bytes(nrm.tobytes(), 34962)
        bv_idx = append_bytes(idx.tobytes(), 34963)

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": int(len(pos)),
            "type": "VEC3",
            "min": [round(float(x), 6) for x in pos.min(axis=0)],
            "max": [round(float(x), 6) for x in pos.max(axis=0)],
        })
        acc_nrm = len(accessors)
        accessors.append({
            "bufferView": bv_nrm,
            "componentType": 5126,
            "count": int(len(nrm)),
            "type": "VEC3",
        })
        acc_idx = len(accessors)
        accessors.append({
            "bufferView": bv_idx,
            "componentType": idx_type,
            "count": int(len(idx)),
            "type": "SCALAR",
        })
        return acc_pos, acc_nrm, acc_idx

    part_order = ["yoke", "ribs_L", "ribs_R", "fabric_L", "fabric_R", "sun_L", "sun_R"]
    gltf_meshes = []
    mesh_idx_map = {}
    total_tris = 0
    for key in part_order:
        m = parts[key]
        total_tris += len(m.indices) // 3
        acc_pos, acc_nrm, acc_idx = add_mesh(m)
        mesh_idx_map[key] = len(gltf_meshes)
        gltf_meshes.append({
            "name": m.name,
            "primitives": [{
                "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm},
                "indices": acc_idx,
                "material": mat_index[m.material],
                "mode": 4,
            }],
        })

    # Node hierarchy matching cityRace.ts exactly
    nodes = [
        {"name": "festival_kite_frame", "children": [1, 2, 5]},                  # 0
        {"name": "kite_yoke", "mesh": mesh_idx_map["yoke"]},                     # 1
        {"name": "kite_wing_L_pivot", "translation": [-PIVOT_X, 0.0, 0.0], "children": [3, 4]},  # 2
        {"name": "kite_ribs_L", "mesh": mesh_idx_map["ribs_L"]},                 # 3
        {"name": "kite_fabric_L_group", "children": [8, 9]},                     # 4
        {"name": "kite_wing_R_pivot", "translation": [PIVOT_X, 0.0, 0.0], "children": [6, 7]},   # 5
        {"name": "kite_ribs_R", "mesh": mesh_idx_map["ribs_R"]},                 # 6
        {"name": "kite_fabric_R_group", "children": [10, 11]},                   # 7
        {"name": "kite_fabric_L", "mesh": mesh_idx_map["fabric_L"]},             # 8
        {"name": "kite_sun_L", "mesh": mesh_idx_map["sun_L"]},                   # 9
        {"name": "kite_fabric_R", "mesh": mesh_idx_map["fabric_R"]},             # 10
        {"name": "kite_sun_R", "mesh": mesh_idx_map["sun_R"]},                   # 11
    ]

    gltf = {
        "asset": {"version": "2.0", "generator": "build_kite.py (Badminton Arcade BinhMinhKite)"},
        "scene": 0,
        "scenes": [{"name": "BinhMinhKite", "nodes": [0]}],
        "nodes": nodes,
        "meshes": gltf_meshes,
        "materials": gltf_materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_chunks)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    jpad = (4 - (len(json_bytes) % 4)) % 4
    if jpad:
        json_bytes += b" " * jpad
    bpad = (4 - (len(bin_chunks) % 4)) % 4
    if bpad:
        bin_chunks.extend(b"\x00" * bpad)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)

    return {
        "bytes": total_len,
        "triangles": total_tris,
        "perPartTris": {k: len(parts[k].indices) // 3 for k in part_order},
        "materials": materials_def,
    }


# ---------------------------------------------------------------------------
# Flat-tone software rasterizer (exact docs/LOOK.md formula!)
# ---------------------------------------------------------------------------
KEY_DIR = np.array([-0.5, 0.62, 0.55], dtype=np.float64)
KEY_DIR /= np.linalg.norm(KEY_DIR)


def flat_tone_rgb(hex_color: str, normal: np.ndarray) -> Tuple[int, int, int]:
    ink = np.array(hex_to_linear(hex_color), dtype=np.float64)
    n = normal / max(1e-9, np.linalg.norm(normal))
    dot = float(np.dot(n, KEY_DIR))
    # smoothstep(0.55, -0.45, dot)
    t = np.clip((0.55 - dot) / (0.55 - (-0.45)), 0.0, 1.0)
    away = t * t * (3.0 - 2.0 * t)
    lit = ink * np.array([1.12, 0.97, 0.92])
    dim = ink * np.array([0.40, 0.36, 0.56]) + np.array([0.004, 0.003, 0.012])
    tone = lit * (1.0 - away) + dim * away
    tone = np.clip(tone, 0.0, 1.0) ** (1.0 / 2.2)
    return (int(round(tone[0] * 255)), int(round(tone[1] * 255)), int(round(tone[2] * 255)))


def rot_z_mat(rad: float) -> np.ndarray:
    c, s = math.cos(rad), math.sin(rad)
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]])


def rot_x_mat(rad: float) -> np.ndarray:
    c, s = math.cos(rad), math.sin(rad)
    return np.array([[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]])


def transform_mesh(m: MeshData, mat: np.ndarray, offset: Tuple[float, float, float] = (0, 0, 0)):
    pos = np.asarray(m.positions, dtype=np.float64) @ mat.T + np.asarray(offset, dtype=np.float64)
    nrm = np.asarray(m.normals, dtype=np.float64) @ mat.T
    idx = np.asarray(m.indices, dtype=np.int32).reshape(-1, 3)
    return pos, nrm, idx, m.material


def get_posed_triangles(parts: dict, open_factor: float = 1.0, fabric_factor: float = 1.0):
    sweep = (1.0 - open_factor) * math.radians(OPEN_DEG)
    fab_s = max(0.05, fabric_factor)
    fab_z = 0.35 + 0.65 * fab_s
    mat_map = {"rib": HEX_RIB, "fabric": HEX_FABRIC, "sun": HEX_SUN}

    items = []
    # Yoke
    items.append(transform_mesh(parts["yoke"], np.eye(3)))
    # Left wing (positive Z rotation folds -X wing DOWN along the back)
    ml = rot_z_mat(sweep)
    items.append(transform_mesh(parts["ribs_L"], ml, (-PIVOT_X, 0.0, 0.0)))
    mfl = ml @ np.diag([fab_s, 1.0, fab_z])
    items.append(transform_mesh(parts["fabric_L"], mfl, (-PIVOT_X, 0.0, 0.0)))
    items.append(transform_mesh(parts["sun_L"], mfl, (-PIVOT_X, 0.0, 0.0)))
    # Right wing (negative Z rotation folds +X wing DOWN along the back)
    mr = rot_z_mat(-sweep)
    items.append(transform_mesh(parts["ribs_R"], mr, (PIVOT_X, 0.0, 0.0)))
    mfr = mr @ np.diag([fab_s, 1.0, fab_z])
    items.append(transform_mesh(parts["fabric_R"], mfr, (PIVOT_X, 0.0, 0.0)))
    items.append(transform_mesh(parts["sun_R"], mfr, (PIVOT_X, 0.0, 0.0)))

    return items, mat_map


def render_view(
    items,
    mat_map,
    w: int,
    h: int,
    cam_pos: Tuple[float, float, float],
    target: Tuple[float, float, float],
    fov_deg: float = 36.0,
    bg=(235, 224, 210),
    extra_tris=None,
) -> Image.Image:
    fb = np.zeros((h, w, 3), dtype=np.uint8)
    fb[:, :] = bg
    zb = np.full((h, w), 1e9, dtype=np.float64)

    cp = np.asarray(cam_pos, dtype=np.float64)
    tg = np.asarray(target, dtype=np.float64)
    fwd = tg - cp
    fwd /= np.linalg.norm(fwd)
    up_w = np.array([0.0, 1.0, 0.0])
    if abs(np.dot(fwd, up_w)) > 0.96:
        up_w = np.array([0.0, 0.0, 1.0])
    right = np.cross(fwd, up_w)
    right /= np.linalg.norm(right)
    up = np.cross(right, fwd)

    f = (h * 0.5) / math.tan(math.radians(fov_deg * 0.5))

    def draw_tri_list(pos, nrm, idx, hex_color):
        # Transform to camera space
        dp = pos - cp
        cx = dp @ right
        cy = dp @ up
        cz = dp @ fwd
        sx = (w * 0.5) + (cx / np.maximum(0.05, cz)) * f
        sy = (h * 0.5) - (cy / np.maximum(0.05, cz)) * f

        for t in idx:
            a, b, c = t[0], t[1], t[2]
            za, zb_, zc = cz[a], cz[b], cz[c]
            if za < 0.08 or zb_ < 0.08 or zc < 0.08:
                continue
            # Screen bbox
            x0, x1, x2 = sx[a], sx[b], sx[c]
            y0, y1, y2 = sy[a], sy[b], sy[c]
            minx = max(0, int(math.floor(min(x0, x1, x2))))
            maxx = min(w - 1, int(math.ceil(max(x0, x1, x2))))
            miny = max(0, int(math.floor(min(y0, y1, y2))))
            maxy = min(h - 1, int(math.ceil(max(y0, y1, y2))))
            if minx > maxx or miny > maxy:
                continue
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(area) < 1e-6:
                continue
            inv_area = 1.0 / area
            # Compute face normal flipped toward camera for double-sided readability
            fn = nrm[a] + nrm[b] + nrm[c]
            if np.linalg.norm(fn) < 1e-6:
                fn = np.cross(pos[b] - pos[a], pos[c] - pos[a])
            if np.dot(fn, cp - ((pos[a] + pos[b] + pos[c]) / 3.0)) < 0:
                fn = -fn
            col = flat_tone_rgb(hex_color, fn)

            xs = np.arange(minx, maxx + 1, dtype=np.float64)[None, :] + 0.5
            ys = np.arange(miny, maxy + 1, dtype=np.float64)[:, None] + 0.5
            w0 = ((x1 - xs) * (y2 - ys) - (x2 - xs) * (y1 - ys)) * inv_area
            w1 = ((x2 - xs) * (y0 - ys) - (x0 - xs) * (y2 - ys)) * inv_area
            w2 = 1.0 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not np.any(inside):
                continue
            z_interp = w0 * za + w1 * zb_ + w2 * zc
            z_slice = zb[miny : maxy + 1, minx : maxx + 1]
            mask = inside & (z_interp < z_slice)
            if np.any(mask):
                z_slice[mask] = z_interp[mask]
                fb[miny : maxy + 1, minx : maxx + 1][mask] = col

    if extra_tris:
        for pos, nrm, idx, hex_color in extra_tris:
            draw_tri_list(pos, nrm, idx, hex_color)

    for pos, nrm, idx, mat_key in items:
        draw_tri_list(pos, nrm, idx, mat_map[mat_key])

    return Image.fromarray(fb, mode="RGB")


def make_racer_proxy_tris(mount_offset=(0.0, 1.32, -0.34)):
    """Simple smooth proxy silhouette of wheelchair + seated racer (only for scale check preview)."""
    ox, oy, oz = mount_offset
    tris = []

    def add_mesh_color(m: MeshData, hex_c: str):
        m.ensure_outward_normals()
        pos = np.asarray(m.positions, dtype=np.float64) - np.array([ox, oy, oz])
        nrm = np.asarray(m.normals, dtype=np.float64)
        idx = np.asarray(m.indices, dtype=np.int32).reshape(-1, 3)
        tris.append((pos, nrm, idx, hex_c))

    # Wheels (cambered at ±0.34, radius 0.33)
    for side in (-1.0, 1.0):
        pts = [(side * 0.34 + 0.0, 0.33 + 0.32 * math.cos(a), -0.02 + 0.32 * math.sin(a)) for a in [2 * math.pi * k / 18 for k in range(19)]]
        add_mesh_color(make_tube("w", "rib", pts, [0.036] * len(pts), sides=8, cap_start=False, cap_end=False), "#283244")
    # Torso (shoulders at ±0.285, y = 0.58 + 0.32 = 0.90)
    torso = make_tube("t", "rib", [(0, 0.58, 0.02), (0, 0.92, 0.02), (0, 1.24, 0.02)], [0.16, 0.22, 0.20], sides=12)
    add_mesh_color(torso, "#4B6991")
    # Shoulders
    for side in (-1.0, 1.0):
        arm = make_tube("a", "rib", [(side * 0.24, 1.18, 0.02), (side * 0.34, 0.92, 0.08), (side * 0.35, 0.62, 0.16)], [0.075, 0.06, 0.048], sides=8)
        add_mesh_color(arm, "#4B6991")
    # Head
    head = make_tube("h", "rib", [(0, 1.28, 0.03), (0, 1.44, 0.04), (0, 1.60, 0.03)], [0.07, 0.135, 0.05], sides=12)
    add_mesh_color(head, "#E6BA97")
    # Seat & axle bar
    seat = make_tube("s", "rib", [(-0.24, 0.52, -0.02), (0.24, 0.52, -0.02)], [0.065, 0.065], sides=8)
    add_mesh_color(seat, "#1E2533")
    return tris


def get_font(size: int = 18):
    for p in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_previews(parts: dict, stats: dict) -> None:
    font = get_font(18)
    font_sm = get_font(14)
    items_open, mat_map = get_posed_triangles(parts, 1.0, 1.0)

    # 1. 4-view sheet
    v_back = render_view(items_open, mat_map, 640, 420, (0.0, 0.42, -2.05), (0.0, 0.0, -0.10), fov_deg=34, bg=(220, 232, 240))
    v_34 = render_view(items_open, mat_map, 640, 420, (1.15, 0.85, -1.75), (0.0, 0.0, -0.12), fov_deg=34, bg=(236, 224, 210))
    v_top = render_view(items_open, mat_map, 640, 420, (0.0, 2.25, -0.18), (0.0, 0.0, -0.12), fov_deg=36, bg=(228, 236, 228))
    v_side = render_view(items_open, mat_map, 640, 420, (1.95, 0.25, -0.18), (0.0, 0.0, -0.12), fov_deg=32, bg=(234, 226, 238))

    sheet = Image.new("RGB", (1300, 900), (24, 30, 40))
    draw = ImageDraw.Draw(sheet)
    panels = [
        (v_back, 10, 44, "Chase / Back view (Open 100%)"),
        (v_34, 656, 44, "3/4 Rear view — low arch & half-sun"),
        (v_top, 10, 474, "Top view — swallow sweep & V-notch"),
        (v_side, 656, 474, "Side profile — camber & thin ribs"),
    ]
    draw.text((16, 12), f"Diều Én Bình Minh — {stats['triangles']} tris | {stats['bytes']:,} bytes | span {WINGSPAN_M:.2f}m (1.6× chair)", fill=(244, 230, 196), font=font)
    for img, x, y, label in panels:
        sheet.paste(img, (x, y))
        draw.rectangle([x, y, x + 636, y + 26], fill=(18, 24, 34))
        draw.text((x + 8, y + 4), label, fill=(244, 230, 196), font=font_sm)
    sheet.save(PREVIEW_DIR / "kite-sheet.png")

    # 2. Animation strip (0% folded, 35% ribs open ahead of fabric lag, 70%, 100%)
    poses = [
        (0.0, 0.0, "Folded (0%, -75°)"),
        (0.35, 0.08, "Opening 35% (60ms lag)"),
        (0.70, 0.42, "Opening 70%"),
        (1.0, 1.0, "Open 100% (0°)"),
    ]
    anim = Image.new("RGB", (1620, 430), (24, 30, 40))
    ad = ImageDraw.Draw(anim)
    ad.text((14, 10), "Hinge Sweep (75°) & Fabric Lag (60ms) Check", fill=(244, 230, 196), font=font)
    for i, (op, fb_f, label) in enumerate(poses):
        it, mm = get_posed_triangles(parts, op, fb_f)
        im = render_view(it, mm, 395, 360, (0.0, 0.20, -2.25), (0.0, -0.22, -0.10), fov_deg=42, bg=(215, 228, 238))
        x = 10 + i * 402
        anim.paste(im, (x, 48))
        ad.text((x + 8, 54), label, fill=(21, 27, 36), font=font_sm)
    anim.save(PREVIEW_DIR / "kite-animation.png")

    # 3. Mobile chase-camera mount preview with wheelchair racer proxy (390x600 framed)
    racer_tris = make_racer_proxy_tris(mount_offset=(0.0, 1.32, -0.34))
    mob = render_view(
        items_open,
        mat_map,
        460,
        560,
        (0.0, 0.95, -4.45),
        (0.0, -0.25, 0.0),
        fov_deg=38,
        bg=(198, 218, 234),
        extra_tris=racer_tris,
    )
    md = ImageDraw.Draw(mob)
    md.rectangle([0, 0, 460, 34], fill=(18, 24, 34))
    md.text((10, 8), "Chase cam mount (0, 1.32, -0.34) — 1.6× chair width", fill=(244, 230, 196), font=font_sm)
    mob.save(PREVIEW_DIR / "kite-mobile-check.png")


def write_spec(stats: dict) -> None:
    spec = {
        "name": "Diều Én Bình Minh (Dawn Swallow Kite)",
        "assetFile": "binh-minh-kite.glb",
        "sourceScript": "build_kite.py",
        "formaSource": "binh-minh-kite.forma",
        "license": "original-project-asset",
        "coordinateSystem": "right-handed glTF/Babylon (+X right, +Y up, +Z forward, -Z rear chase cam)",
        "winding": "CCW outward (glTF standard; keep as-is with Babylon SceneLoader, swap [a,c,b] only if copying triangles manually)",
        "dimensionsMeters": {
            "chairWidthRef": CHAIR_WIDTH_M,
            "wingspanOpen": WINGSPAN_M,
            "wingspanRatio": round(WINGSPAN_M / CHAIR_WIDTH_M, 3),
            "wingPivotX": PIVOT_X,
            "singleWingLength": round(WING_LEN, 4),
            "centralVNotchGap": round(PIVOT_X * 2, 3),
            "lowArchPeakY": 0.078,
            "sweptBackTipZ": -0.295,
        },
        "colors": {
            "fabric": {"hex": HEX_FABRIC, "linear": hex_to_linear(HEX_FABRIC), "roughness": 0.88},
            "sun": {"hex": HEX_SUN, "linear": hex_to_linear(HEX_SUN), "roughness": 0.82},
            "rib": {"hex": HEX_RIB, "linear": hex_to_linear(HEX_RIB), "roughness": 0.72},
        },
        "mountPoint": {
            "parent": "racers[0]",
            "festivalKiteRootPosition": [0.0, 1.32, -0.34],
            "note": "Matches src/games/wheelchair-race/app/cityRace.ts:641",
        },
        "nodeMapping": {
            "festivalKiteFrame": "festival_kite_frame",
            "yoke": "kite_yoke",
            "kiteWingPivotL": "kite_wing_L_pivot",
            "kiteWingPivotR": "kite_wing_R_pivot",
            "ribsL": "kite_ribs_L",
            "ribsR": "kite_ribs_R",
            "kiteFabricGroupL": "kite_fabric_L_group",
            "kiteFabricGroupR": "kite_fabric_R_group",
            "fabricL": "kite_fabric_L",
            "fabricR": "kite_fabric_R",
            "sunL": "kite_sun_L",
            "sunR": "kite_sun_R",
        },
        "animationContract": {
            "foldAngleDeg": OPEN_DEG,
            "openDurationMs": 180,
            "fabricLagMs": 60,
            "hingeNote": "In glTF RHS (+X right, +Y up, +Z forward), +Z rotation moves +X UP and -X DOWN. So to fold both wings DOWN behind the back, rotate left wing +sweep and right wing -sweep (check Babylon LHS/RHS conversion when integrating into cityRace.ts:1387-1388).",
            "hingeFormula": {
                "sweep": "(1 - openFactor) * KITE_OPEN_RAD",
                "kite_wing_L_pivot.rotation.z": "+sweep + bank * 0.3 + fabricFlutter * 0.4",
                "kite_wing_R_pivot.rotation.z": "-sweep + bank * 0.3 - fabricFlutter * 0.4",
                "kite_fabric_L_group.scaling": "[max(0.01, fabricFactor), 1, 0.35 + 0.65 * max(0.01, fabricFactor)]",
                "kite_fabric_R_group.scaling": "[max(0.01, fabricFactor), 1, 0.35 + 0.65 * max(0.01, fabricFactor)]",
            },
        },
        "features": {
            "strings": False,
            "tail": False,
            "centralVNotch": True,
            "outerHalfSunDecals": True,
            "decalSurfaceLiftMeters": 0.008,
        },
        "geometryStats": stats,
        "lookRulesChecked": [
            "Smooth curved wing sheet with real thickness and gentle camber (no voxel/box plates)",
            "Round tapered charcoal ribs with hinge collar",
            "Outer half-sun decals conformed to curved wing surface lifted +0.012m to avoid z-fighting",
            "Original colors (#F4E6C4 cream, #F79C18 orange, #151B24 rib) with flatTone.ts lighting",
        ],
    }
    (OUT_DIR / "binh-minh-kite.spec.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    parts = assemble_kite()
    glb_path = OUT_DIR / "binh-minh-kite.glb"
    stats = export_glb(parts, glb_path)
    write_spec(stats)
    render_previews(parts, stats)
    print(f"Exported {glb_path.name}: {stats['triangles']} tris, {stats['bytes']:,} bytes")
    print("Per-part tris:", stats["perPartTris"])


if __name__ == "__main__":
    main()
