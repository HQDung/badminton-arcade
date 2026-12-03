import base64
import gzip
import io
import json
from pathlib import Path
import struct
import sys
from zipfile import ZipFile

from PIL import Image


def pad(data, byte=b"\0"):
    return data + byte * (-len(data) % 4)


def pack_model(source, clips, texture_size):
    json_size, = struct.unpack_from("<I", source, 12)
    model = json.loads(source[20:20 + json_size])
    original = source[28 + json_size:]
    model["animations"] = [clip for clip in model["animations"] if clip["name"] in clips]
    if {clip["name"] for clip in model["animations"]} != clips:
        raise ValueError("Missing animation in the licensed export")

    attributes = []
    for mesh in model["meshes"]:
        for primitive in mesh["primitives"]:
            attributes.extend((primitive["attributes"], *primitive.get("targets", [])))
    references = [(entry, key) for entry in attributes for key in entry]
    references.extend((primitive, "indices") for mesh in model["meshes"]
                      for primitive in mesh["primitives"] if "indices" in primitive)
    references.extend((skin, "inverseBindMatrices") for skin in model.get("skins", [])
                      if "inverseBindMatrices" in skin)
    references.extend((sampler, key) for clip in model["animations"]
                      for sampler in clip["samplers"] for key in ("input", "output"))
    used_accessors = sorted({entry[key] for entry, key in references})
    accessor_indices = {old: new for new, old in enumerate(used_accessors)}
    model["accessors"] = [model["accessors"][index] for index in used_accessors]
    for entry, key in references:
        entry[key] = accessor_indices[entry[key]]

    images = {image["bufferView"]: image for image in model["images"]}
    view_references = [*model["accessors"], *model["images"]]
    used_views = sorted({entry["bufferView"] for entry in view_references})
    view_indices = {old: new for new, old in enumerate(used_views)}
    model["bufferViews"] = [model["bufferViews"][index] for index in used_views]
    for entry in view_references:
        entry["bufferView"] = view_indices[entry["bufferView"]]
    packed = bytearray()
    for index, view in zip(used_views, model["bufferViews"]):
        start = view.get("byteOffset", 0)
        data = original[start:start + view["byteLength"]]
        if index in images:
            with Image.open(io.BytesIO(data)) as texture:
                texture = texture.convert("RGB")
                texture.thumbnail((texture_size, texture_size), Image.Resampling.LANCZOS)
                output = io.BytesIO()
                texture.save(output, format="JPEG", quality=88, optimize=True)
            data = output.getvalue()
            images[index]["mimeType"] = "image/jpeg"
        view["byteOffset"] = len(packed)
        view["byteLength"] = len(data)
        packed.extend(pad(data))
    model["buffers"][0]["byteLength"] = len(packed)
    metadata = pad(json.dumps(model, separators=(",", ":")).encode(), b" ")
    return (struct.pack("<4sIII4s", b"glTF", 2, 28 + len(metadata) + len(packed), len(metadata), b"JSON")
            + metadata + struct.pack("<I4s", len(packed), b"BIN\0") + packed)


if len(sys.argv) != 2:
    sys.exit("Usage: python3 scripts/prepare-zinnia.py <Plumberry Plains Vol. 2 ZIP>")

# Keep the licensed data in ignored game modules, outside public/.
characters = {
    "zinnia-the-fox": ({"idle", "walk"}, 512),
    "kiki-the-rabbit": ({"walk", "stick_swing"}, 512),
    "bruno-the-bear": ({"walk", "stick_swing"}, 256),
    "orson-the-penguin": ({"sit"}, 256),
}
with ZipFile(sys.argv[1]) as archive:
    for character, (clips, texture_size) in characters.items():
        source = archive.read(f"exports/{character}/{character}.glb")
        data = base64.b64encode(gzip.compress(pack_model(source, clips, texture_size), mtime=0)).decode("ascii")
        name = character.split("-")[0]
        destination = Path(__file__).resolve().parent.parent / "src" / f"{name}.generated.ts"
        destination.write_text(f"export default '{data}'\n", encoding="utf-8")
