"""Project the approved Forma GLB to a painter-sorted static canvas sprite."""
import json,struct,math
from pathlib import Path
p=Path(__file__).resolve().parents[1];raw=(p/'src/assets/fishing/corgi.glb').read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);binary=raw[28+n:]
def read(i,fmt):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];start=v.get('byteOffset',0)+a.get('byteOffset',0);step=struct.calcsize(fmt)
 return [struct.unpack_from(fmt,binary,start+k*step) for k in range(a['count'])]
tri=[]
for mesh in j['meshes']:
 for part in mesh['primitives']:
  pts=read(part['attributes']['POSITION'],'<fff');ids=[v[0] for v in read(part['indices'],{5123:'<H',5125:'<I',5121:'<B'}[j['accessors'][part['indices']]['componentType']])]
  rgb=j['materials'][part['material']]['pbrMetallicRoughness']['baseColorFactor'][:3];color='#'+''.join(f'{round(max(0,min(1,v))**(1/2.2)*255):02x}' for v in rgb)
  for k in range(0,len(ids),3):
   vs=[pts[i] for i in ids[k:k+3]]
   # GLB (X,Z,-Y), camera on Forma +X,-Y.
   projected=[((x-z)*.7071, -y*.94+(x+z)*.24) for x,y,z in vs]
   tri.append((sum(x+z for x,y,z in vs)/3,projected,color))
allp=[v for _,vs,_ in tri for v in vs];lo=[min(v[i] for v in allp) for i in range(2)];hi=[max(v[i] for v in allp) for i in range(2)];scale=min(116/(hi[0]-lo[0]),116/(hi[1]-lo[1]));out=['<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">']
for _,vs,color in sorted(tri,key=lambda v:v[0]):
 coords=' '.join(f'{64+(x-(lo[0]+hi[0])/2)*scale:.2f},{122+(y-hi[1])*scale:.2f}' for x,y in vs);out.append(f'<polygon points="{coords}" fill="{color}" stroke="{color}" stroke-width=".15"/>')
out.append('</svg>');(p/'src/assets/fishing/voxel/corgi.svg').write_text(''.join(out))
