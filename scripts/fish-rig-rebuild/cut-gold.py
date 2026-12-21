import json,struct,copy,math
from pathlib import Path
p=Path(__file__).parent;b0=(p/'dorsal-study.glb').read_bytes();n=struct.unpack_from('<I',b0,12)[0];j=json.loads(b0[20:20+n]);buf=bytearray(b0[28+n:]);mesh=j['meshes'][0]
def read(i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);t={5126:'f',5125:'I',5123:'H'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];stride=v.get('byteStride',struct.calcsize('<'+t*n));return [struct.unpack_from('<'+t*n,buf,o+k*stride) for k in range(a['count'])]
P,N,U=read(0),read(1),read(2)
def add(values,typ,comp=5126,target=34962):
 while len(buf)%4:buf.append(0)
 off=len(buf);fmt='f' if comp==5126 else 'I';count=len(values);dim=len(values[0]);buf.extend(struct.pack('<'+fmt*(count*dim),*(x for row in values for x in row)));vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(buf)-off,'target':target});a={'bufferView':vi,'componentType':comp,'count':count,'type':typ}
 if typ=='VEC3' and target==34962:a.update(min=[min(v[k] for v in values) for k in range(3)],max=[max(v[k] for v in values) for k in range(3)])
 j['accessors'].append(a);return len(j['accessors'])-1
def mix(a,b,t):
 p=[a[0][k]+t*(b[0][k]-a[0][k]) for k in range(3)];n=[a[1][k]+t*(b[1][k]-a[1][k]) for k in range(3)];ln=math.sqrt(sum(v*v for v in n));n=[v/ln for v in n] if ln else n;u=[a[2][k]+t*(b[2][k]-a[2][k]) for k in range(2)];return (p,n,u)
def clip(poly,sign):
 out=[]
 for a,b in zip(poly,poly[1:]+poly[:1]):
  da=sign*(a[0][0]-8.16);db=sign*(b[0][0]-8.16);ina=da>=-1e-7;inb=db>=-1e-7
  if ina:out.append(a)
  if ina!=inb:out.append(mix(a,b,da/(da-db)))
 return out
report={}
for pr in list(mesh['primitives']):
 mat=j['materials'][pr['material']]['name']
 if mat not in ('sun','cream'):continue
 ids=[x[0] for x in read(pr['indices'])];keep=[];groups={-1:[],1:[]}
 for k in range(0,len(ids),3):
  tri=ids[k:k+3];verts=[(P[i],N[i],U[i]) for i in tri];x=sum(v[0][0] for v in verts)/3;y=sum(v[0][1] for v in verts)/3
  if round(x/4)!=2 or round(-y/4)!=0:keep.extend(tri);continue
  for sign in (-1,1):
   poly=clip(verts,sign)
   for z in range(1,len(poly)-1):
    a,b,c=poly[0],poly[z],poly[z+1];v1=[b[0][q]-a[0][q] for q in range(3)];v2=[c[0][q]-a[0][q] for q in range(3)];cross=[v1[1]*v2[2]-v1[2]*v2[1],v1[2]*v2[0]-v1[0]*v2[2],v1[0]*v2[1]-v1[1]*v2[0]]
    if sum(v*v for v in cross)>1e-16:groups[sign].extend([a,b,c])
 if keep: pr['indices']=add([(x,) for x in keep],'SCALAR',5125,34963)
 else: mesh['primitives'].remove(pr)
 for sign,verts in groups.items():
  sub=copy.deepcopy(pr);sub['attributes']={'POSITION':add([x[0] for x in verts],'VEC3'),'NORMAL':add([x[1] for x in verts],'VEC3'),'TEXCOORD_0':add([x[2] for x in verts],'VEC2')};sub['indices']=add([(x,) for x in range(len(verts))],'SCALAR',5125,34963);sub['extras']={'cell':2,'segment':'head' if sign==1 else 'body','uncapped':True};mesh['primitives'].append(sub)
 report[mat]={('head' if sign==1 else 'body'):len(v)//3 for sign,v in groups.items()}
j['buffers'][0]['byteLength']=len(buf);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);buf.extend(b'\0'*((-len(buf))%4));out=struct.pack('<4sII',b'glTF',2,28+len(js)+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf;(p/'gold-cut-uncapped.glb').write_bytes(out);(p/'gold-cut-report.json').write_text(json.dumps(report,indent=2));print(report)
