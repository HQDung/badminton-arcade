import json,struct,hashlib
from pathlib import Path
import numpy as np
p=Path(__file__).resolve().parent;root=p.parent
exec((root/'preview-gold-joint.py').read_text().split('def render(')[0])
src=root/'six-tail-candidate.glb'; raw=src.read_bytes();sz=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+sz]);data=bytearray(raw[28+sz:])
def add(a,typ,target):
 a=np.ascontiguousarray(a);data.extend(b'\0'*((-len(data))%4));off=len(data);data.extend(a.tobytes());vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes,'target':target});ai=len(j['accessors']);ac={'bufferView':vi,'componentType':5126 if a.dtype==np.float32 else 5125,'count':len(a),'type':typ}
 if typ=='VEC3' and target==34962:ac.update(min=a.min(0).astype(float).tolist(),max=a.max(0).astype(float).tolist())
 j['accessors'].append(ac);return ai
# Forma box center (-.17,-.435,-.18), size (.06,.07,.04); GLB (x,z,-y).
lo=np.array([-.20,-.20,.40]);hi=np.array([-.14,-.16,.47]);corners=np.array([[x,y,z] for x in (lo[0],hi[0]) for y in (lo[1],hi[1]) for z in (lo[2],hi[2])]);faces=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
for cell,material in [(6,'fin blue')]:
 mat=next(i for i,v in enumerate(j['materials']) if v['name']==material);verts=[];norm=[];uv=[]
 for a,b,c,d in faces:
  for ids in ((a,b,c),(a,c,d)):
   t=corners[list(ids)];n=np.cross(t[1]-t[0],t[2]-t[0]);n/=np.linalg.norm(n)
   for x in t:verts.append(x+np.array([4*(cell%4),-4*(cell//4),0]));norm.append(n);uv.append([0,0])
 attrs={'POSITION':add(np.array(verts,dtype='<f4'),'VEC3',34962),'NORMAL':add(np.array(norm,dtype='<f4'),'VEC3',34962),'TEXCOORD_0':add(np.array(uv,dtype='<f4'),'VEC2',34962)};ind=add(np.arange(len(verts),dtype='<u4').reshape(-1,1),'SCALAR',34963);j['meshes'][0]['primitives'].append({'attributes':attrs,'indices':ind,'material':mat,'mode':4,'extras':{'cell':cell,'segment':'finPectoral','part':'buriedRoot','sourceForma':'fin-contact/source/hidden-root.forma'}})
j['buffers'][0]['byteLength']=len(data);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);data.extend(b'\0'*((-len(data))%4));out=root/'six-fin-root-candidate.glb';out.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(js)+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\0')+data);print('sha',hashlib.sha256(out.read_bytes()).hexdigest())
