import json,struct,copy,math
from pathlib import Path
p=Path(__file__).parent;raw=(p/'gold-joint.glb').read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);buf=bytearray(raw[28+n:]);mesh=j['meshes'][0]
def read(i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);t={5126:'f',5125:'I',5123:'H',5121:'B'}[a['componentType']];d={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];stride=v.get('byteStride',struct.calcsize('<'+t*d));return [struct.unpack_from('<'+t*d,buf,o+k*stride) for k in range(a['count'])]
def add(values,typ,comp=5126,target=34962):
 while len(buf)%4:buf.append(0)
 off=len(buf);fmt='f' if comp==5126 else 'I';dim=len(values[0]);buf.extend(struct.pack('<'+fmt*(len(values)*dim),*(x for row in values for x in row)));vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(buf)-off,'target':target});a={'bufferView':vi,'componentType':comp,'count':len(values),'type':typ}
 if typ=='VEC3' and target==34962:a.update(min=[min(v[k] for v in values) for k in range(3)],max=[max(v[k] for v in values) for k in range(3)])
 j['accessors'].append(a);return len(j['accessors'])-1
def mix(a,b,t):
 vals=[tuple(a[q][k]+t*(b[q][k]-a[q][k]) for k in range(len(a[q]))) for q in range(3)];ln=math.sqrt(sum(v*v for v in vals[1]));vals[1]=tuple(v/ln for v in vals[1]) if ln else vals[1];return vals
def clip(poly,x,sign):
 out=[]
 for a,b in zip(poly,poly[1:]+poly[:1]):
  da=sign*(a[0][0]-x);db=sign*(b[0][0]-x);ina=da>=-1e-7;inb=db>=-1e-7
  if ina:out.append(a)
  if ina!=inb:out.append(mix(a,b,da/(da-db)))
 return out
cfg={0:{'lagoon','stripes','cream'},1:{'papaya','lemon'},4:{'berry','lilac'},5:{'lagoon','cream'},6:{'indigo','cream'}};counts={i:0 for i in cfg}
for pr in list(mesh['primitives']):
 if pr.get('extras',{}).get('segment'):continue
 mat=j['materials'][pr['material']]['name'];cells=[c for c,m in cfg.items() if mat in m]
 if not cells:continue
 attrs=pr['attributes'];positions=read(attrs['POSITION']);normals=read(attrs['NORMAL']);uv=read(attrs['TEXCOORD_0']);ids=read(pr['indices']);keep=[];groups={}
 for k in range(0,len(ids),3):
  idx=[ids[k+i][0] for i in range(3)];verts=[(positions[i],normals[i],uv[i]) for i in idx];x=sum(v[0][0] for v in verts)/3;y=sum(v[0][1] for v in verts)/3;cell=round(x/4)+4*round(-y/4)
  if cell not in cells:keep.extend(idx);continue
  for sign in (-1,1):
   poly=clip(verts,(cell%4)*4+.16,sign)
   for z in range(1,len(poly)-1):
    a,b,c=poly[0],poly[z],poly[z+1];u=[b[0][q]-a[0][q] for q in range(3)];v=[c[0][q]-a[0][q] for q in range(3)];cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    if sum(q*q for q in cross)>1e-16:groups.setdefault((cell,sign),[]).extend([a,b,c]);counts[cell]+=1
 if keep:pr['indices']=add([(x,) for x in keep],'SCALAR',5125,34963)
 else:mesh['primitives'].remove(pr)
 for (cell,sign),verts in groups.items():
  sub=copy.deepcopy(pr);sub['attributes']={'POSITION':add([v[0] for v in verts],'VEC3'),'NORMAL':add([v[1] for v in verts],'VEC3'),'TEXCOORD_0':add([v[2] for v in verts],'VEC2')};sub['indices']=add([(x,) for x in range(len(verts))],'SCALAR',5125,34963);sub['extras']={'cell':cell,'segment':'head' if sign==1 else 'body','uncapped':True};mesh['primitives'].append(sub)
j['buffers'][0]['byteLength']=len(buf);js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);buf.extend(b'\0'*((-len(buf))%4));out=struct.pack('<4sII',b'glTF',2,28+len(js)+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf;(p/'six-cut-study.glb').write_bytes(out);print('uncapped triangles',counts,'bytes',len(out))
