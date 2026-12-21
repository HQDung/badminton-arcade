import json,struct,collections,math,copy
from pathlib import Path
p=Path(__file__).parent;raw=(p/'six-cut-study.glb').read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);b=bytearray(raw[28+n:]);mesh=j['meshes'][0]
def read(k):
 a=j['accessors'][k];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);dim={'SCALAR':1,'VEC3':3}[a['type']];f={5125:'I',5123:'H',5126:'f'}[a['componentType']];stride=v.get('byteStride',struct.calcsize('<'+f*dim));return [struct.unpack_from('<'+f*dim,b,o+i*stride) for i in range(a['count'])]
def add(vals,typ,component,target):
 while len(b)%4:b.append(0)
 o=len(b);dim=len(vals[0]);f='f' if component==5126 else 'I';b.extend(struct.pack('<'+f*(len(vals)*dim),*(x for v in vals for x in v)));vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':len(b)-o,'target':target});a={'bufferView':vi,'componentType':component,'count':len(vals),'type':typ}
 if typ=='VEC3':a.update(min=[min(v[i] for v in vals) for i in range(3)],max=[max(v[i] for v in vals) for i in range(3)])
 j['accessors'].append(a);return len(j['accessors'])-1
for pr in list(mesh['primitives']):
 if j['materials'][pr['material']]['name']!='lemon' or pr.get('extras'):continue
 P=read(pr['attributes']['POSITION']);I=read(pr['indices']);groups={'keep':[],'head':[],'finDorsal':[]}
 for k in range(0,len(I),3):
  ids=[I[k+i][0] for i in range(3)];v=[P[i] for i in ids];x=sum(q[0] for q in v)/3;y=sum(q[1] for q in v)/3;cell=round(x/4)+4*round(-y/4);group='keep' if cell!=5 else ('head' if x>4.10 else 'finDorsal');groups[group].extend(ids)
 assert len(groups['head'])==126 and len(groups['finDorsal'])==48,[(k,len(v)) for k,v in groups.items()]
 if groups['keep']: pr['indices']=add([(i,) for i in groups['keep']],'SCALAR',5125,34963)
 else: mesh['primitives'].remove(pr)
 for seg in ('head','finDorsal'):
  cp=copy.deepcopy(pr);cp['indices']=add([(i,) for i in groups[seg]],'SCALAR',5125,34963);cp['extras']={'cell':5,'segment':seg,'part':'horn'};mesh['primitives'].append(cp)
for cell in (0,1,4,5,6):
 x=(cell%4)*4+.16;cy=-4*(cell//4);edges={};edge_material={}
 for pr in mesh['primitives']:
  e=pr.get('extras',{})
  if e.get('cell')!=cell or e.get('segment')!='body' or not e.get('uncapped'):continue
  P=read(pr['attributes']['POSITION']);I=read(pr['indices'])
  for k in range(0,len(I),3):
   t=[P[I[k+i][0]] for i in range(3)]
   for a,c in zip(t,t[1:]+t[:1]):
    if abs(a[0]-x)<1e-5 and abs(c[0]-x)<1e-5:
     u=tuple(round(v,5) for v in a[1:]);v=tuple(round(v,5) for v in c[1:]);key=tuple(sorted((u,v)))
     if key in edges:del edges[key];edge_material.pop(key)
     else:edges[key]=(u,v);edge_material[key]=pr['material']
 inc=collections.Counter(v for u,v in edges.values());out=collections.Counter(u for u,v in edges.values());mo=[q for q in inc if inc[q]>out[q]];mi=[q for q in out if out[q]>inc[q]];assert len(mo)==len(mi)<=1,(cell,mo,mi)
 for u,v in zip(mo,mi):edges[tuple(sorted((u,v)))]=(u,v);edge_material[tuple(sorted((u,v)))]=next(iter(edge_material.values()))
 tris={}
 for key,(u,v) in edges.items():
  a=(x,*v);c=(x,*u);z=(x,cy,0);a2=(x+.10,cy+(a[1]-cy)*(.80 if cell==1 else .99),a[2]*(.80 if cell==1 else .99));c2=(x+.10,cy+(c[1]-cy)*(.80 if cell==1 else .99),c[2]*(.80 if cell==1 else .99));z2=(x+.10,cy,0);mat=edge_material[key];tris.setdefault((mat,'body'),[]).extend([(a,c,z),(a,c,a2),(c,c2,a2),(a2,c2,z2)]);tris.setdefault((mat,'head'),[]).append((c,a,z))
 for (mat,seg),lst in tris.items():
  vv=[];nn=[]
  for a,c,d in lst:
   u=[c[i]-a[i] for i in range(3)];v=[d[i]-a[i] for i in range(3)];q=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);ln=math.sqrt(sum(i*i for i in q))
   if ln<1e-9:continue
   vv.extend((a,c,d));nn.extend([tuple(i/ln for i in q)]*3)
  if vv:mesh['primitives'].append({'attributes':{'POSITION':add(vv,'VEC3',5126,34962),'NORMAL':add(nn,'VEC3',5126,34962)},'indices':add([(i,) for i in range(len(vv))],'SCALAR',5125,34963),'material':mat,'mode':4,'extras':{'cell':cell,'segment':seg,'part':'experimentalCapAndJoint'}})
 print('cell',cell,'closed edges',len(edges))
j['buffers'][0]['byteLength']=len(b);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);b.extend(b'\0'*((-len(b))%4));out=struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+b;(p/'six-joint-puffer80.glb').write_bytes(out)
report=[{'primitive':i,'material':j['materials'][q['material']]['name'],'triangles':j['accessors'][q['indices']]['count']//3,'extras':q.get('extras',{})} for i,q in enumerate(mesh['primitives'])];(p/'six-joint-puffer80.mapping.json').write_text(json.dumps(report,indent=2));print('wrote',len(out),'bytes')
