import json,struct,pathlib
P=pathlib.Path(__file__).parent
for name in ['gate','anglers','grill','crane']:
 pivots={'static':[0,0,0],**json.loads((P/(name+'-nodes.json')).read_text())}; out={'asset':{'version':'2.0','generator':'Sunset Catch motion-v1'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[{}]}; data=bytearray()
 for part,pivot in pivots.items():
  b=(P/f'{name}-{part}.glb').read_bytes();ln=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+ln]); start=20+ln;bl=struct.unpack_from('<I',b,start)[0];blob=b[start+8:start+8+bl]
  while len(data)%4:data.append(0)
  offset=len(data);data.extend(blob);vi=len(out['bufferViews']);ai=len(out['accessors']);mi=len(out['materials']); mesh_i=len(out['meshes'])
  for v in j['bufferViews']:
   v['byteOffset']=v.get('byteOffset',0)+offset;v['buffer']=0;out['bufferViews'].append(v)
  for a in j['accessors']: a['bufferView']+=vi;out['accessors'].append(a)
  out['materials']+=j.get('materials',[])
  for mesh in j['meshes']:
   for pr in mesh['primitives']:
    pr['attributes']={k:v+ai for k,v in pr['attributes'].items()};pr['indices']+=ai;pr['material']+=mi
   out['meshes'].append(mesh)
  out['scenes'][0]['nodes'].append(len(out['nodes']));out['nodes'].append({'name':part,'mesh':mesh_i,'translation':pivot})
 out['buffers'][0]['byteLength']=len(data)
 jb=json.dumps(out,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4);data+=b'\0'*((-len(data))%4)
 glb=struct.pack('<4sII',b'glTF',2,12+8+len(jb)+8+len(data))+struct.pack('<I4s',len(jb),b'JSON')+jb+struct.pack('<I4s',len(data),b'BIN\0')+data
 (P/(name+'.glb')).write_bytes(glb)
 print(name,len(pivots),'nodes',len(out['meshes']),'meshes',sum(len(m['primitives']) for m in out['meshes']),'primitives',sum(out['accessors'][p['indices']]['count']//3 for m in out['meshes'] for p in m['primitives']))
