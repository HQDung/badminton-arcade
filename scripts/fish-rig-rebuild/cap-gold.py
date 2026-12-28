import json,struct,collections,math
from pathlib import Path
p=Path(__file__).parent;raw=(p/'gold-cut-uncapped.glb').read_bytes();ln=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+ln]);b=bytearray(raw[28+ln:]);mesh=j['meshes'][0]
def read(k):
 a=j['accessors'][k];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);n={'SCALAR':1,'VEC3':3}[a['type']];f={5125:'I',5126:'f'}[a['componentType']];stride=v.get('byteStride',4*n);return [struct.unpack_from('<'+f*n,b,o+i*stride) for i in range(a['count'])]
def add(vals,typ,component,target):
 while len(b)%4:b.append(0)
 o=len(b);dim=len(vals[0]);f='f' if component==5126 else 'I';b.extend(struct.pack('<'+f*(len(vals)*dim),*(x for v in vals for x in v)));vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':len(b)-o,'target':target});a={'bufferView':vi,'componentType':component,'count':len(vals),'type':typ}
 if typ=='VEC3':a.update(min=[min(v[i] for v in vals) for i in range(3)],max=[max(v[i] for v in vals) for i in range(3)])
 j['accessors'].append(a);return len(j['accessors'])-1
for segment,normal in [('body',1),('head',-1)]:
 edges={}
 for pr in mesh['primitives']:
  if pr.get('extras',{}).get('cell')!=2 or pr['extras'].get('segment')!=segment:continue
  pos=read(pr['attributes']['POSITION']);idx=read(pr['indices'])
  for k in range(0,len(idx),3):
   tri=[pos[idx[k+i][0]] for i in range(3)]
   for a,c in zip(tri,tri[1:]+tri[:1]):
    if abs(a[0]-8.16)<1e-5 and abs(c[0]-8.16)<1e-5:
     u=tuple(round(v,5) for v in a[1:]);v=tuple(round(v,5) for v in c[1:]);key=tuple(sorted((u,v)))
     if key in edges:del edges[key]
     else:edges[key]=(u,v)
 directed=list(edges.values());incoming=collections.Counter(v for u,v in directed);outgoing=collections.Counter(u for u,v in directed);missing_out=[v for v in incoming if incoming[v]>outgoing[v]];missing_in=[v for v in outgoing if outgoing[v]>incoming[v]]
 assert len(missing_out)==len(missing_in)==2
 for u in missing_out:
  v=min(missing_in,key=lambda x:math.dist(u,x));missing_in.remove(v);directed.append((u,v))
 assert len(directed)==45
 verts=[]
 for u,v in directed:verts.extend([(8.16,*v),(8.16,*u),(8.16,0,0)])
 signed=[(verts[k+1][1]-verts[k][1])*(verts[k+2][2]-verts[k][2])-(verts[k+1][2]-verts[k][2])*(verts[k+2][1]-verts[k][1]) for k in range(0,len(verts),3)]
 assert all(z*normal>0 for z in signed), (segment,min(signed),max(signed))
 pr={'attributes':{'POSITION':add(verts,'VEC3',5126,34962),'NORMAL':add([(normal,0,0)]*len(verts),'VEC3',5126,34962)},'indices':add([(i,) for i in range(len(verts))],'SCALAR',5125,34963),'material':13,'mode':4,'extras':{'cell':2,'segment':segment,'cap':True}};mesh['primitives'].append(pr)
j['buffers'][0]['byteLength']=len(b);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);b.extend(b'\0'*((-len(b))%4));data=struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+b;(p/'gold-capped.glb').write_bytes(data);print('wrote caps 45 triangles each')
