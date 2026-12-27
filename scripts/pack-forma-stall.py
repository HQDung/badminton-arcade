"""Pack untextured, single-mesh GLBs exported by Forma."""
from pathlib import Path
import hashlib
import json
import struct
import sys


def pack(source: Path, output: Path, spec=None, forma=None):
    glb = source.read_bytes()
    size, kind = struct.unpack_from('<II', glb, 12)
    assert kind == 0x4E4F534A
    model = json.loads(glb[20:20 + size])
    binary = glb[28 + size:]
    assert len(model['meshes']) == 1 and 'textures' not in model
    primitives = model['meshes'][0]['primitives']
    accessors, views = model['accessors'], model['bufferViews']

    def read(index, code, component, shape):
        accessor = accessors[index]
        view = views[accessor['bufferView']]
        assert (accessor['componentType'], accessor['type']) == (component, shape)
        assert 'byteStride' not in view and 'sparse' not in accessor
        begin = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        end = begin + accessor['count'] * struct.calcsize(code)
        return list(struct.iter_unpack(code, binary[begin:end]))

    attributes = primitives[0]['attributes']
    positions = read(attributes['POSITION'], '<3f', 5126, 'VEC3')
    normals = read(attributes['NORMAL'], '<3f', 5126, 'VEC3')
    unique = {}
    packed_positions, packed_normals, remap = [], [], []
    for position, normal in zip(positions, normals):
        # Preserve hard edges and weld only identical position/normal pairs.
        key = (position, normal)
        if key not in unique:
            unique[key] = len(packed_positions)
            packed_positions.append(position)
            packed_normals.append(normal)
        remap.append(unique[key])
    assert len(packed_positions) < 4294967296
    wide = len(packed_positions) > 65535

    model['accessors'], model['bufferViews'] = [], []
    data = bytearray()

    def write(items, code, component, shape, bounds=None):
        offset = len(data)
        for item in items:
            data.extend(struct.pack(code, *item))
        views_out = model['bufferViews']
        new = {'bufferView': len(views_out), 'componentType': component, 'type': shape, 'count': len(items)}
        if bounds:
            new.update(bounds)
        views_out.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data) - offset})
        data.extend(b'\0' * (-len(data) % 4))
        model['accessors'].append(new)
        return len(model['accessors']) - 1

    axes = list(zip(*packed_positions))
    position_id = write(packed_positions, '<3f', 5126, 'VEC3',
                        {'min': list(map(min, axes)), 'max': list(map(max, axes))})
    normal_id = write(packed_normals, '<3f', 5126, 'VEC3')
    # Materials that share a name are drawn as one primitive, using the first colour of that name.
    merged = {}
    order = []
    for primitive in primitives:
        assert primitive['attributes'] == attributes and primitive['mode'] == 4
        name = model['materials'][primitive['material']]['name']
        entry = merged.get(name)
        if entry is None:
            entry = {'material': primitive['material'], 'indices': []}
            merged[name] = entry
            order.append(entry)
        for index, in read(primitive['indices'], '<I', 5125, 'SCALAR'):
            entry['indices'].append((remap[index],))
    model['meshes'][0]['primitives'] = []
    for entry in order:
        indices = entry['indices']
        idx_id = write(indices, '<I' if wide else '<H', 5125 if wide else 5123, 'SCALAR')
        model['meshes'][0]['primitives'].append({'attributes': {'POSITION': position_id, 'NORMAL': normal_id},
                                                 'indices': idx_id, 'material': entry['material'], 'mode': 4})
    model['buffers'] = [{'byteLength': len(data)}]
    if forma:
        model['asset']['extras'] = {'formaSha256': hashlib.sha256(forma.read_bytes()).hexdigest(),
                                    'cells': spec['cells']}
    if spec:
        for name in spec.get('nodeAnchors', []):
            model['scenes'][model.get('scene', 0)]['nodes'].append(len(model['nodes']))
            model['nodes'].append({'name': name, 'translation': spec['anchors'][name]})
    meta = json.dumps(model, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4sII', b'glTF', 2, 28 + len(meta) + len(data))
    output.write_bytes(header + struct.pack('<II', len(meta), kind) + meta +
                       struct.pack('<II', len(data), 0x004E4942) + data)


if __name__ == '__main__':
    spec = json.loads(Path(sys.argv[3]).read_text()) if len(sys.argv) > 3 else None
    forma = None
    if spec and 'cells' in spec:
        path = Path(sys.argv[3])
        forma = path.parent / 'forma' / (path.stem + '.forma')
    pack(Path(sys.argv[1]), Path(sys.argv[2]), spec, forma)
