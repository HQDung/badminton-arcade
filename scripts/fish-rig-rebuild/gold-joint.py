import json,struct,math
from pathlib import Path
p=Path(__file__).parent;raw=(p/'gold-capped.glb').read_bytes();ln=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+ln]);b=bytearray(raw[28+ln:]);mesh=j['meshes'][0]
def read(k):
 a=j['accessors'][k];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);n={'SCALAR':1,'VEC3':3}[a['type']];f={5125:'I',5126:'f'}[a['componentType']];stride=v.get('byteStride',4*n);return [struct.unpack_from('<'+f*n,b,o+i*stride) for i in range(a['count'])]
def add(vals,typ,component,target):
 while len(b)%4:b.append(0)
 o=len(b);dim=len(vals[0]);f='f' if component==5126 else 'I';b.extend(struct.pack('<'+f*(len(vals)*dim),*(x for v in vals for x in v)));vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':len(b)-o,'target':target});a={'bufferView':vi,'componentType':component,'count':len(vals),'type':typ}
 if typ=='VEC3':a.update(min=[min(v[i] for v in vals) for i in range(3)],max=[max(v[i] for v in vals) for i in range(3)])
 j['accessors'].append(a);return len(j['accessors'])-1
def clip(poly,sign):
 out=[]
 for a,c in zip(poly,poly[1:]+poly[:1]):
  da=sign*(a[1]+.47);dc=sign*(c[1]+.47);ina=da>=0;inc=dc>=0
  if ina:out.append(a)
  if ina!=inc:
   t=da/(da-dc);out.append(tuple(a[k]+t*(c[k]-a[k]) for k in range(3)))
 return out
groups={2:[],13:[]};pr=mesh['primitives'][56];assert pr.get('extras',{}).get('segment')=='body' and pr['extras'].get('cap');pos=read(pr['attributes']['POSITION']);idx=read(pr['indices']);counts={2:0,13:0}
for k in range(0,len(idx),3):
 a,c=[pos[idx[k+i][0]] for i in range(2)];a2=(8.26,a[1]*.99,a[2]*.99);c2=(8.26,c[1]*.99,c[2]*.99);mat=2 if min(a[1],c[1])<-.47001 else 13;counts[mat]+=1
 groups[mat].extend([(a,c,a2),(c,c2,a2)])
 for sign,material in ((-1,2),(1,13)):
  poly=clip([a2,c2,(8.26,0,0)],sign)
  for i in range(1,len(poly)-1):groups[material].append((poly[0],poly[i],poly[i+1]))
assert counts=={2:9,13:36},counts
for mat,tris in groups.items():
 vertices=[];normals=[]
 for a,c,d in tris:
  u=[c[i]-a[i] for i in range(3)];v=[d[i]-a[i] for i in range(3)];n=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);length=math.sqrt(sum(x*x for x in n))
  if length<1e-10:continue
  vertices.extend([a,c,d]);normals.extend([tuple(x/length for x in n)]*3)
 mesh['primitives'].append({'attributes':{'POSITION':add(vertices,'VEC3',5126,34962),'NORMAL':add(normals,'VEC3',5126,34962)},'indices':add([(i,) for i in range(len(vertices))],'SCALAR',5125,34963),'material':mat,'mode':4,'extras':{'cell':2,'segment':'body','part':'submergedJoint','length':0.10}})
j['buffers'][0]['byteLength']=len(b);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);b.extend(b'\0'*((-len(b))%4));data=struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+b;(p/'gold-joint.glb').write_bytes(data);print('edges',counts,'joint primitives',[(q['material'],j['accessors'][q['indices']]['count']//3) for q in mesh['primitives'][-2:]],'bytes',len(data))
