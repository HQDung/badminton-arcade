import json, struct, hashlib, copy
from pathlib import Path
import numpy as np
p=Path(__file__).parent
exec((p/'preview-gold-joint.py').read_text().split('def render(')[0])
src=p/'six-joint-puffer80.glb'; raw=src.read_bytes(); size=struct.unpack_from('<I',raw,12)[0]; j=json.loads(raw[20:20+size]); data=bytearray(raw[28+size:]); orig,read=load(src)
tj,tr=load(p/'gold-tail-source.glb'); tail=tj['meshes'][0]['primitives'][0]; prim=j['meshes'][0]['primitives'][7]; assert j['materials'][prim['material']]['name']=='tail mango'

def add(arr,typ,target):
 arr=np.ascontiguousarray(arr); data.extend(b'\0'*((-len(data))%4)); offset=len(data); data.extend(arr.tobytes()); vi=len(j['bufferViews']); j['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':arr.nbytes,'target':target}); ai=len(j['accessors']); entry={'bufferView':vi,'componentType':5126 if arr.dtype==np.float32 else 5125,'count':len(arr),'type':typ};
 if typ=='VEC3' and target==34962: entry.update(min=arr.min(axis=0).astype(float).tolist(),max=arr.max(axis=0).astype(float).tolist())
 j['accessors'].append(entry);return ai
pos=read(prim['attributes']['POSITION']); idx=read(prim['indices']).reshape(-1,3); centers=pos[idx].mean(axis=1); gold=(np.rint(centers[:,0]/4)==2)&(np.rint(-centers[:,1]/4)==0); print('removed Gold tail triangles:',int(gold.sum()),'retained:',int((~gold).sum())); assert gold.sum()>0
prim['indices']=add(idx[~gold].reshape(-1,1).astype('<u4'),'SCALAR',34963)
attrs={}
for name,ai in tail['attributes'].items():
 a=tr(ai).astype('<f4');
 if name=='POSITION': a[:,0]+=8
 attrs[name]=add(a,{'POSITION':'VEC3','NORMAL':'VEC3','TEXCOORD_0':'VEC2'}[name],34962)
new={'attributes':attrs,'indices':add(tr(tail['indices']).astype('<u4'),'SCALAR',34963),'material':prim['material'],'mode':4,'extras':{'segment':'tail','cell':2,'source':'gold-tail-source.glb'}}
j['meshes'][0]['primitives'].append(new);j['buffers'][0]['byteLength']=len(data); js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);data.extend(b'\0'*((-len(data))%4));out=p/'gold-tail-replaced-candidate.glb';out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\0')+data);print('new primitive',len(j['meshes'][0]['primitives'])-1,'triangles',tr(tail['indices']).size//3,'SHA256',hashlib.sha256(out.read_bytes()).hexdigest())
