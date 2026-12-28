import json,struct,math
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
p=Path(__file__).parent

def load(path):
 raw=path.read_bytes();size=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+size]);buf=raw[28+size:]
 def read(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']];o=v.get('byteOffset',0)+a.get('byteOffset',0);item=np.dtype(dt).itemsize;stride=v.get('byteStride',item*n)
  return np.ndarray((a['count'],n),dtype=dt,buffer=buf,offset=o,strides=(stride,item)).copy()
 return j,read

def rotate(v,pivot,angle):
 t=math.radians(angle);c=math.cos(t);s=math.sin(t);m=np.array([[c,0,s],[0,1,0],[-s,0,c]]);return (v-pivot)@m.T+pivot

def render(path,body,tail):
 j,read=load(path);w,h=720,530;rgb=np.full((h,w,3),[240,236,226],dtype=np.uint8);depth=np.full((h,w),-np.inf);scale=230;angle=math.radians(15);co,si=math.cos(angle),math.sin(angle)
 for i,pr in enumerate(j['meshes'][0]['primitives']):
  pos=read(pr['attributes']['POSITION']);ids=read(pr['indices']).reshape(-1,3);tri=pos[ids];center=tri.mean(axis=1);sel=(np.rint(center[:,0]/4)==2)&(np.rint(-center[:,1]/4)==0);tri=tri[sel].astype(float)
  if not len(tri):continue
  name=j['materials'][pr['material']]['name'];ex=pr.get('extras',{});seg=ex.get('segment');isbody=seg=='body' or name=='fin mango';istail=name=='tail mango'
  if istail:tri=rotate(tri,np.array([7.19,0,0]),tail);isbody=True
  if isbody:tri=rotate(tri,np.array([8.16,0,0]),body)
  color=np.array(j['materials'][pr['material']].get('pbrMetallicRoughness',{}).get('baseColorFactor',[.8,.8,.8,1])[:3]);color=np.clip(np.power(color,1/2.2)*255,0,255)
  for v in tri:
   q=v-np.array([8,0,0]);sx=w*.51+scale*(q[:,0]*co-q[:,2]*si);sy=h*.57-scale*q[:,1];z=q[:,0]*si+q[:,2]*co
   x0=max(0,int(np.floor(sx.min())));x1=min(w-1,int(np.ceil(sx.max())));y0=max(0,int(np.floor(sy.min())));y1=min(h-1,int(np.ceil(sy.max())))
   if x1<x0 or y1<y0:continue
   den=(sy[1]-sy[2])*(sx[0]-sx[2])+(sx[2]-sx[1])*(sy[0]-sy[2])
   if abs(den)<1e-10:continue
   yy,xx=np.mgrid[y0:y1+1,x0:x1+1];a=((sy[1]-sy[2])*(xx-sx[2])+(sx[2]-sx[1])*(yy-sy[2]))/den;b=((sy[2]-sy[0])*(xx-sx[2])+(sx[0]-sx[2])*(yy-sy[2]))/den;c=1-a-b;d=a*z[0]+b*z[1]+c*z[2];dst=depth[y0:y1+1,x0:x1+1];mask=(a>=-1e-6)&(b>=-1e-6)&(c>=-1e-6)&(d>dst)
   n=np.cross(v[1]-v[0],v[2]-v[0]);length=np.linalg.norm(n);light=.72+.28*abs(float(n@np.array([-.35,.75,.55]))/length) if length else .8;dst[mask]=d[mask];rgb[y0:y1+1,x0:x1+1][mask]=np.clip(color*light,0,255).astype(np.uint8)
 return Image.fromarray(rgb)

cases=[('goc',p/'reference/lagoon-raw.glb',0,0),('nghi',p/'gold-joint.glb',0,0),('quay-trai',p/'gold-joint.glb',-10.08,-28.8),('quay-phai',p/'gold-joint.glb',10.08,28.8)]
board=Image.new('RGB',(1440,1120),'white');d=ImageDraw.Draw(board)
for i,(name,path,body,tail) in enumerate(cases):
 im=render(path,body,tail);im.save(p/f'gold-{name}-15deg.png');x=(i%2)*720;y=(i//2)*560;board.paste(im,(x,y+30));d.text((x+12,y+7),f'{name.upper()} | body {body:+g} deg | tail {tail:+g} deg',fill='black')
board.save(p/'gold-comparison-15deg.png');print('created four PNGs and comparison')
