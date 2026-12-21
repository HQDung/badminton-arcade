import json,struct,sys,math
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
p=Path(__file__).resolve().parents[1]/'src/assets/fishing'
name=sys.argv[1] if len(sys.argv)>1 else 'corgi'
aux=Path(sys.argv[2]) if len(sys.argv)>2 else None
if aux: aux.mkdir(parents=True,exist_ok=True)
r=(p/(name+'.glb')).read_bytes(); n=struct.unpack_from('<I',r,12)[0];j=json.loads(r[20:20+n]);b=r[28+n:]
def read(i):
 a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; off=v.get('byteOffset',0)+a.get('byteOffset',0); ty={5126:'f',5125:'I',5123:'H',5121:'B'}[a['componentType']]; d={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; st=v.get('byteStride',struct.calcsize('<'+ty*d)); return [struct.unpack_from('<'+ty*d,b,off+k*st) for k in range(a['count'])]
tri=[]
for mesh in j['meshes']:
 for part in mesh['primitives']:
  pts=np.array(read(part['attributes']['POSITION'])); ids=np.array(read(part['indices'])).ravel(); rgb=j['materials'][part['material']]['pbrMetallicRoughness']['baseColorFactor'][:3]
  for a in ids.reshape(-1,3):
   v=pts[a]; x,y,z=v.T; cross=np.cross(v[1]-v[0],v[2]-v[0]); norm=np.linalg.norm(cross)
   if norm<1e-10: continue
   normal=cross/norm; light=.92+.08*abs(float(normal[1])); color=tuple(int(max(0,min(1,c))**(1/2.2)*255*light) for c in rgb)
   xy=np.array([(x-z)*.7071,-y*.94+(x+z)*.015]).T; dep=(x+z)*.7071+y*.12
   tri.append((xy,dep,color))
allp=np.concatenate([t[0] for t in tri]); lo=allp.min(0);hi=allp.max(0); scale=min(54/(hi[0]-lo[0]),48/(hi[1]-lo[1]));
def screen(xy): return np.column_stack((31+(xy[:,0]-(lo[0]+hi[0])/2)*scale, 51+(xy[:,1]-hi[1])*scale))
S=8; depth=np.full((52*S,62*S),-1e9); img=np.zeros((52*S,62*S,4),np.uint8); svg=['<svg xmlns="http://www.w3.org/2000/svg" width="62" height="52" viewBox="0 0 62 52">']
for xy,z,c in sorted(tri,key=lambda t:t[1].mean()):
 q=screen(xy); coords=' '.join(f'{x:.3f},{y:.3f}' for x,y in q); col='#%02x%02x%02x'%c;svg.append(f'<polygon points="{coords}" fill="{col}"/>')
 q=q*S; x0=max(0,math.floor(q[:,0].min()));x1=min(62*S-1,math.ceil(q[:,0].max()));y0=max(0,math.floor(q[:,1].min()));y1=min(52*S-1,math.ceil(q[:,1].max()))
 if x1<x0 or y1<y0:continue
 X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);xA,yA=q[0];xB,yB=q[1];xC,yC=q[2];den=(yB-yC)*(xA-xC)+(xC-xB)*(yA-yC)
 if abs(den)<1e-9:continue
 a=((yB-yC)*(X-xC)+(xC-xB)*(Y-yC))/den;bb=((yC-yA)*(X-xC)+(xA-xC)*(Y-yC))/den;cc=1-a-bb; zz=a*z[0]+bb*z[1]+cc*z[2]; d=depth[y0:y1+1,x0:x1+1];mask=(a>=-1e-8)&(bb>=-1e-8)&(cc>=-1e-8)&(zz>d);d[mask]=zz[mask];region=img[y0:y1+1,x0:x1+1];region[mask]=(*c,255)
Image.fromarray(img).resize((248,208),Image.Resampling.LANCZOS).save(p/'voxel'/ (name+'-248.png'))
if aux:
 svg.append('</svg>');(aux/(name+'.svg')).write_text('\n'.join(svg))
 im=Image.fromarray(img).resize((62,52),Image.Resampling.LANCZOS)
 im.save(aux/(name+'-62.png'));im.resize((35,29),Image.Resampling.LANCZOS).save(aux/(name+'-35.png'))
 Image.fromarray(img).save(aux/(name+'-close.png'))
