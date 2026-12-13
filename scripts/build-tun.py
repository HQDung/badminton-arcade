import json,struct,math
from pathlib import Path
p=Path(__file__).resolve().parents[1] / 'src/assets/court/people';(p/'forma').mkdir(exist_ok=True)
colors={'tun_skin':'f0bf93','tun_hair':'4a2f22','tun_white':'fff6e6','tun_red':'e8533a','tun_teal':'2aa3b3','tun_lime':'b8e04a','tun_navy':'24324a','tun_blush':'f08a8a','tun_fire':'ffae2b'}
def lin(h):
 def c(v):v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 return [c(h[i:i+2]) for i in (0,2,4)]
nodes=[]; boxes=[]
def node(name,pos,parent=None,scale=None,rot=None):
 n={'name':name,'translation':list(pos)}
 if scale:n['scale']=scale
 if rot:n['rotation']=rot
 i=len(nodes);nodes.append(n)
 if parent is not None:nodes[parent].setdefault('children',[]).append(i)
 return i
def cube(parent,mat,center,size):
 i=node('',center,parent);nodes[i].pop('name');nodes[i]['mesh']=list(colors).index(mat);nodes[i]['scale']=size;boxes.append((parent,mat,center,size));return i
root=node('tun',(0,0,0));pel=node('pelvis',(0,.44,0),root);cube(pel,'tun_navy',(0,0,0),(.36,.10,.24))
torso=node('torso',(0,.49,0),root);cube(torso,'tun_teal',(0,.21,0),(.4,.42,.24));cube(torso,'tun_white',(0,.414,0),(.40,.025,.245));cube(torso,'tun_lime',(0,.065,.125),(.36,.025,.012));cube(torso,'tun_white',(.0,.325,.125),(.21,.036,.012));cube(torso,'tun_white',(-.082,.275,.125),(.038,.09,.012));cube(torso,'tun_white',(-.055,.205,.125),(.038,.09,.012))
cube(torso,'tun_skin',(0,.47,0),(.16,.10,.14));head=node('head',(0,1.01,0),root);cube(head,'tun_skin',(0,.25,0),(.52,.5,.48));cube(head,'tun_hair',(0,.49,0),(.54,.07,.50));cube(head,'tun_hair',(0,.25,.225),(.54,.50,.06))
for x in [-.235,.235]:cube(head,'tun_hair',(x,.36,-.19),(.07,.25,.11))
ang=math.radians(-6)/2;band=node('headband',(0,.39,0),head,rot=[0,0,math.sin(ang),math.cos(ang)]);cube(band,'tun_red',(0,0,0),(.56,.045,.55));cube(band,'tun_red',(.18,-.09,.284),(.035,.18,.02));cube(band,'tun_red',(.225,-.07,.284),(.035,.14,.02))
a=math.radians(-12)/2;feather=node('feather',(0,.525,0),head,rot=[0,0,math.sin(a),math.cos(a)]);cube(feather,'tun_white',(0,.095,0),(.08,.19,.04));cube(feather,'tun_skin',(0,.215,0),(.08,.05,.04))
normal=node('face_normal',(0,0,0),head);fire=node('face_fire',(0,0,0),head,scale=[0,0,0]);miss=node('face_miss',(0,0,0),head,scale=[0,0,0])
for face in (normal,fire,miss):
 for x in [-.17,.17]:cube(face,'tun_blush',(x,.185,-.246),(.055,.034,.015))
if True:
 for x in [-.105,.105]:cube(normal,'tun_white',(x,.29,-.247),(.088,.075,.015))
 for x in [-.083,.083]:cube(normal,'tun_navy',(x,.29,-.258),(.044,.075,.014))
 cube(normal,'tun_hair',(0,.12,-.248),(.09,.038,.015));cube(normal,'tun_white',(0,.13,-.258),(.026,.025,.014))
 for x in [-.105,.105]:cube(fire,'tun_fire',(x,.29,-.248),(.078,.07,.015))
 cube(fire,'tun_hair',(0,.125,-.248),(.14,.055,.015));cube(fire,'tun_white',(0,.14,-.258),(.045,.021,.014))
 for x in [-.10,.10]:
  for y in [.275,.305]:
   angle=math.radians((45 if y>.29 else -45)*(1 if x<0 else -1))/2; part=node('',(x,y,-.248),miss,rot=[0,0,math.sin(angle),math.cos(angle)]);cube(part,'tun_navy',(0,0,0),(.055,.016,.015))
 cube(miss,'tun_hair',(.015,.12,-.248),(.095,.024,.015))
for side,x in [('L',-.265),('R',.265)]:
 upper=node('arm_upper_'+side,(x,.88,0),torso if False else root);cube(upper,'tun_teal',(0,-.11,0),(.13,.22,.13));lower=node('arm_lower_'+side,(0,-.22,0),upper);cube(lower,'tun_skin',(0,-.09,0),(.13,.18,.13))
 if side=='R':node('socket_hand_r',(0,-.18,0),lower)
for side,x in [('L',-.105),('R',.105)]:
 leg=node('leg_'+side,(x,.39,0),root);cube(leg,'tun_navy',(0,-.16,0),(.15,.32,.15));foot=node('foot_'+side,(0,-.33,0),leg);cube(foot,'tun_white',(0,-.03,-.035),(.17,.06,.22));cube(foot,'tun_lime',(0,.004,-.09),(.065,.009,.035))
# 24-vertex flat shaded cube shared across materials.
vs=[];ns=[];idx=[]
for n,coords in [((0,0,-1),[(-1,-1,-1),(-1,1,-1),(1,1,-1),(1,-1,-1)]),((0,0,1),[(1,-1,1),(1,1,1),(-1,1,1),(-1,-1,1)]),((-1,0,0),[(-1,-1,1),(-1,1,1),(-1,1,-1),(-1,-1,-1)]),((1,0,0),[(1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)]),((0,1,0),[(-1,1,-1),(-1,1,1),(1,1,1),(1,1,-1)]),((0,-1,0),[(-1,-1,1),(-1,-1,-1),(1,-1,-1),(1,-1,1)])]:
 k=len(vs)//3
 for v in coords:vs.extend([c*.5 for c in v]);ns.extend(n)
 idx.extend([k,k+1,k+2,k,k+2,k+3])
pos=struct.pack('<72f',*vs);norm=struct.pack('<72f',*ns);ind=struct.pack('<36H',*idx);binary=pos+norm+ind
materials=[]
for k,v in colors.items():
 col=lin(v);m={'name':k,'pbrMetallicRoughness':{'baseColorFactor':col+[1],'metallicFactor':0,'roughnessFactor':.93}}
 if k=='tun_fire':m['emissiveFactor']=col
 materials.append(m)
meshes=[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1},'indices':2,'material':i}]} for i in range(9)]
j={'asset':{'version':'2.0','generator':'Tũn custom box rig, source Forma'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':nodes,'meshes':meshes,'materials':materials,'buffers':[{'byteLength':len(binary)}],'bufferViews':[{'buffer':0,'byteOffset':0,'byteLength':len(pos),'target':34962},{'buffer':0,'byteOffset':len(pos),'byteLength':len(norm),'target':34962},{'buffer':0,'byteOffset':len(pos)+len(norm),'byteLength':len(ind),'target':34963}],'accessors':[{'bufferView':0,'componentType':5126,'count':24,'type':'VEC3','min':[-.5]*3,'max':[.5]*3},{'bufferView':1,'componentType':5126,'count':24,'type':'VEC3'},{'bufferView':2,'componentType':5123,'count':36,'type':'SCALAR'}]}
s=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();s+=b' '*((-len(s))%4);binary+=b'\0'*((-len(binary))%4);glb=struct.pack('<4sII',b'glTF',2,12+8+len(s)+8+len(binary))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(binary),b'BIN\0')+binary;(p/'tun.glb').write_bytes(glb)
# Convert local boxes to world transforms for Forma and diagram renders.
def transform(i):
 n=nodes[i];q=n.get('rotation',[0,0,0,1]);z=2*math.atan2(q[2],q[3]);return n['translation'],z
parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
def world(i,point):
 while i is not None:
  t,a=transform(i);x,y,z=point;point=(x*math.cos(a)-y*math.sin(a)+t[0],x*math.sin(a)+y*math.cos(a)+t[1],z+t[2]);i=parents.get(i)
 return point
# Static normal-pose Forma preview, while the GLB rig has separate named nodes.
lines=['# Static normal-pose geometry; axes converted from Y-up glTF to Forma Z-up.',' # Rig and alternate faces are in the GLB; see docs/ASSETS.md.'];groups={}
for parent,mat,c,size in boxes:
 if parent in (fire,miss):continue
 x,y,z=world(parent,c);w,h,d=size;groups.setdefault(mat,[]).append(f'box({w},{d},{h},at=({x:.5f},{-z:.5f},{y:.5f}))')
for k,items in groups.items():
 lines.append(k+' = '+items[0]);lines += ['  | add('+v+')' for v in items[1:]];lines.append(f'  | mat("{k}",color=({",".join(f"{x:.6f}" for x in lin(colors[k]))}),metallic=0,roughness=0.93)')
lines.append('tun = '+' | add('.join(groups)+')'*(len(groups)-1));(p/'forma/tun.forma').write_text('\n'.join(lines)+'\n')
print('boxes',len(boxes),'glb',len(glb),'triangles',len(boxes)*12)
