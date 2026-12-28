"""Build the UV-smoothed concert cloth and phone from the approved Forma profiles."""

import math
import json
import struct
import sys
from pathlib import Path
import numpy as np

P = Path(sys.argv[1])
P.mkdir(parents=True, exist_ok=True)


def write_glb(name, parts, materials):
    data = bytearray()
    views = []
    access = []
    meshes = []
    nodes = []

    def add(a, target, typ, component):
        while len(data) % 4:
            data.append(0)
        a = np.asarray(a, dtype={"f": "<f4", "I": "<u4"}[component])
        off = len(data)
        data.extend(a.tobytes())
        views.append(dict(buffer=0, byteOffset=off, byteLength=a.nbytes, target=target))
        n = len(a)
        entry = dict(
            bufferView=len(views) - 1,
            componentType=5126 if component == "f" else 5125,
            count=n,
            type=typ,
        )
        if typ == "VEC3":
            entry.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        access.append(entry)
        return len(access) - 1

    for nm, pos, norm, uv, ind, mat in parts:
        attrs = {
            "POSITION": add(pos, 34962, "VEC3", "f"),
            "NORMAL": add(norm, 34962, "VEC3", "f"),
            "TEXCOORD_0": add(uv, 34962, "VEC2", "f"),
        }
        ix = add(ind, 34963, "SCALAR", "I")
        meshes.append(
            {
                "name": nm,
                "primitives": [{"attributes": attrs, "indices": ix, "material": mat}],
            }
        )
        nodes.append({"name": nm, "mesh": len(meshes) - 1})
    doc = {
        "asset": {"version": "2.0", "generator": "Tuan Tour asset build.py"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [
            {
                "name": n,
                "pbrMetallicRoughness": {
                    "baseColorFactor": c,
                    "metallicFactor": 0,
                    "roughnessFactor": 0.85,
                },
            }
            for n, c in materials
        ],
        "buffers": [{"byteLength": len(data)}],
        "bufferViews": views,
        "accessors": access,
    }
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * ((-len(js)) % 4)
    data += b"\0" * ((-len(data)) % 4)
    out = (
        struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(data))
        + struct.pack("<I4s", len(js), b"JSON")
        + js
        + struct.pack("<I4s", len(data), b"BIN\0")
        + data
    )
    (P / name).write_bytes(out)


def banner():
    parts = []
    N = 32
    M = 8
    for side in [1, -1]:
        pos = []
        uv = []
        idx = []
        for j in range(M + 1):
            v = j / M
            for i in range(N + 1):
                x = -1 + 2 * i / N
                sag = 0.055 * (1 - x * x)
                y = -0.235 + 0.525 * v - sag
                z = 0.018 * (1 - x * x) * math.sin(math.pi * v) + side * 0.002
                pos.append((x, y, z))
                uv.append((i / N if side == 1 else 1 - i / N, 1 - v))
        for j in range(M):
            for i in range(N):
                a = j * (N + 1) + i
                b = a + 1
                c = a + N + 1
                d = c + 1
                idx.extend([a, b, d, a, d, c] if side == 1 else [a, d, b, a, c, d])
        # Analytic smooth normal from surface derivatives.
        norm = []
        for j in range(M + 1):
            v = j / M
            for i in range(N + 1):
                x = -1 + 2 * i / N
                dzdx = -0.036 * x * math.sin(math.pi * v)
                dzdy = 0.018 * (1 - x * x) * math.pi * math.cos(math.pi * v) / 0.525
                n = np.array([-dzdx, -dzdy, 1.0]) * side
                n /= np.linalg.norm(n)
                norm.append(n)
        parts.append(
            ("banner_front" if side == 1 else "banner_back", pos, norm, uv, idx, 0)
        )
    return parts


def rounded(w, h, r, z):
    p = []
    for cx, cy, start in [
        (w / 2 - r, h / 2 - r, 0),
        (-w / 2 + r, h / 2 - r, 90),
        (-w / 2 + r, -h / 2 + r, 180),
        (w / 2 - r, -h / 2 + r, 270),
    ]:
        for i in range(7):
            a = math.radians(start + i * 15)
            p.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return p


def phone():
    outline = rounded(0.08, 0.15, 0.012, 0)
    count = len(outline)
    pos = []
    norm = []
    uv = []
    ind = []
    # rounded bevel rings, contiguous normals along rim
    for sc, z in [(0.94, -0.005), (1, -0.003), (1, 0.003), (0.94, 0.005)]:
        for x, y, _ in outline:
            pos.append((x * sc, y * sc, z))
            n = np.array(
                [0.0, 0.0, math.copysign(1.0, z)]
                if abs(z) == 0.005
                else [x / 0.04, y / 0.075, 0.0]
            )
            n /= np.linalg.norm(n)
            norm.append(n)
            uv.append((x / 0.08 + 0.5, 0.5 - y / 0.15))
    for k in range(3):
        for i in range(count):
            a = k * count + i
            b = k * count + (i + 1) % count
            c = (k + 1) * count + i
            d = (k + 1) * count + (i + 1) % count
            ind.extend([a, b, d, a, d, c])
    for z, sc, side in [(0.005, 0.94, 1), (-0.005, 0.94, -1)]:
        base = len(pos)
        pos.append((0, 0, z))
        norm.append((0, 0, side))
        uv.append((0.5, 0.5))
        for x, y, _ in outline:
            pos.append((x * sc, y * sc, z))
            norm.append((0, 0, side))
            uv.append((x / 0.08 + 0.5, 0.5 - y / 0.15))
        for i in range(count):
            ind.extend(
                [base, base + 1 + i, base + 1 + (i + 1) % count]
                if side == 1
                else [base, base + 1 + (i + 1) % count, base + 1 + i]
            )
    # inset, rounded screen on front; all vertices above front surface
    screen = rounded(0.068, 0.135, 0.009, 0.0052)
    base = len(pos)
    pos.append((0, 0, 0.0052))
    norm.append((0, 0, 1))
    uv.append((0.5, 0.5))
    for x, y, z in screen:
        pos.append((x, y, z))
        norm.append((0, 0, 1))
        uv.append((x / 0.068 + 0.5, 0.5 - y / 0.135))
    shell = (pos[:base], norm[:base], uv[:base], ind[:])
    si = []
    for i in range(count):
        si.extend([0, i + 1, (i + 1) % count + 1])
    return [
        ("phone_shell", *shell, 0),
        ("phone_screen", pos[base:], norm[base:], uv[base:], si, 1),
    ]


for name, color in [("pink", [0.92, 0.49, 0.64, 1]), ("yellow", [0.95, 0.76, 0.25, 1])]:
    write_glb("banner-" + name + ".glb", banner(), [("fabric_" + name, color)])
write_glb(
    "phone.glb",
    phone(),
    [
        ("phone_shell", [0.055, 0.065, 0.095, 1]),
        ("phone_screen", [0.12, 0.18, 0.25, 1]),
    ],
)
