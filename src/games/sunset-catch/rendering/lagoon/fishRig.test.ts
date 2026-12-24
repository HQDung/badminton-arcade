import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { createFishRigRuntime, resolveFishRig, sha256, type FishRigTable, type RigPrimitive } from './fishRig'
import { actorCell, drawActor, renderLagoon } from './lagoon.hot'
import { blockSchool, configureLagoon, loadSchool, type Lagoon } from './lagoon'
import { makeFishingRun, pondRun } from '../../gameplay/fishing'
import { readFile } from 'node:fs/promises'
import { lagoonShader } from './lagoonShader'
const bytes=new Uint8Array([1,2,3])
const primitive:RigPrimitive={mesh:0,primitive:0,material:'disco',positions:[0,0,0,.1,0,0,0,.1,0],indices:[0,1,2,0,2,1]}
async function fixture() {
 const table:FishRigTable={schemaVersion:1,glbSha256:await sha256(bytes),formaSha256:await sha256(new TextEncoder().encode('source')),cells:{'0':{groups:{
 head:{segment:'head',parent:null,pivotForma:[.2,.3,.4],axisForma:[0,0,1],triangles:[{mesh:0,primitive:0,material:'disco',ranges:[[0,1]]}]},
 body:{segment:'body',parent:'head',pivotForma:[0,0,0],axisForma:[0,0,1],triangles:[{mesh:0,primitive:0,material:'disco',ranges:[[1,2]]}]},
 }}}}
 return table
}
it('locks hashes and original primitive identity, converts Forma axes once and rejects incomplete or overlapping ranges',async()=>{
 const table=await fixture(), rig=await resolveFishRig(table,bytes,'source',[primitive])
 expect(rig).toBeTruthy();expect(rig!.pivots.slice(3,6)).toEqual([.2,.4,-.3]);expect(rig!.axes.slice(3,6)).toEqual([0,1,-0]);expect(rig!.parents[2]).toBe(1)
 expect(rig!.triangles.get('0/0')).toEqual([1,2])
 expect(await resolveFishRig(table,new Uint8Array([2]),'source',[primitive])).toBeNull()
 expect(await resolveFishRig(table,bytes,'other',[primitive])).toBeNull()
 expect(await resolveFishRig(table,bytes,'source',[{...primitive,primitive:1}])).toBeNull()
 table.cells['0'].groups.body.triangles[0].ranges=[[0,2]]
 expect(await resolveFishRig(table,bytes,'source',[primitive])).toBeNull()
 table.cells['0'].groups.body.triangles=[]
 expect(await resolveFishRig(table,bytes,'source',[primitive])).toBeNull()
})
it('falls back to current production geometry without a table and does not alter color.a effect ids',async()=>{
 const engine=new NullEngine(), scene=new Scene(engine),material=configureLagoon(scene)
 const glb=await readFile(new URL('../../../../assets/fishing/lagoon.glb',import.meta.url))
 vi.stubGlobal('fetch',async()=>new Response(glb))
 try {
  const mesh=await loadSchool(scene,material,new AbortController().signal)
  expect(new Set(mesh!.getVerticesData('fishSegment'))).toEqual(new Set([0]))
  expect(mesh!.metadata?.fishRig).toBeUndefined()
  const colors=mesh!.getVerticesData('color')!
  expect(colors.some((v,i)=>i%4===3&&v===8)).toBe(true)
 } finally {vi.unstubAllGlobals();engine.dispose()}
})
it('duplicates shared corners across segments while preserving effect color and original cell coordinates',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),material=configureLagoon(scene)
 const glb=await readFile(new URL('../../../../assets/fishing/lagoon.glb',import.meta.url))
 const document=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString())
 const table:FishRigTable={schemaVersion:1,glbSha256:await sha256(glb),formaSha256:await sha256(new TextEncoder().encode('fixture')),cells:{'0':{groups:{
 head:{segment:'head',parent:null,pivotForma:[0,0,0],axisForma:[0,0,1],triangles:[]},
 body:{segment:'body',parent:'head',pivotForma:[0,0,0],axisForma:[0,0,1],triangles:[]},
 }}}}
 // Fixture assigns production cell-zero triangles by their ORIGINAL mesh/primitive IDs.
 const binOffset=28+glb.readUInt32LE(12)
 function accessor(id:number) {
  const a=document.accessors[id],v=document.bufferViews[a.bufferView],start=binOffset+(v.byteOffset??0)+(a.byteOffset??0)
  return a.componentType===5126?new Float32Array(glb.buffer.slice(glb.byteOffset+start,glb.byteOffset+start+a.count*12)):a.componentType===5125?new Uint32Array(glb.buffer.slice(glb.byteOffset+start,glb.byteOffset+start+a.count*4)):new Uint16Array(glb.buffer.slice(glb.byteOffset+start,glb.byteOffset+start+a.count*2))
 }
 let counter=0
 document.meshes.forEach((mesh:any,mi:number)=>mesh.primitives.forEach((p:any,pi:number)=>{
  const ids=accessor(p.indices),pos=accessor(p.attributes.POSITION)
  for(let tri=0;tri<ids.length/3;tri++) {
   const v=ids[tri*3]*3,cell=Math.round(pos[v]/4)-4*Math.round(pos[v+1]/4)
   if(cell!==0)continue
   table.cells['0'].groups[counter++%2?'body':'head'].triangles.push({mesh:mi,primitive:pi,material:document.materials[p.material].name,ranges:[[tri,tri+1]]})
  }
 }))
 vi.stubGlobal('fetch',async()=>new Response(glb))
 try {
  const mesh=await loadSchool(scene,material,new AbortController().signal,undefined,{table,forma:'fixture'})
  expect(mesh!.metadata?.fishRig).toBeTruthy()
  const segments=mesh!.getVerticesData('fishSegment')!,positions=mesh!.getVerticesData('position')!,colors=mesh!.getVerticesData('color')!
  expect(new Set(segments)).toEqual(new Set([0,1,2]))
  const shared=new Map<string,Set<number>>()
  segments.forEach((segment,i)=>{if(!segment)return;const key=positions.slice(i*3,i*3+3).join(',')+':'+colors.slice(i*4,i*4+4).join(',');const set=shared.get(key)??new Set();set.add(segment);shared.set(key,set)})
  expect([...shared.values()].some(set=>set.size===2)).toBe(true)
 }finally{vi.unstubAllGlobals();engine.dispose()}
})
it('uses distinct idle and active snapshots, game clock, reduced amplitude and a 30Hz atlas gate',async()=>{
 const rig=(await resolveFishRig(await fixture(),bytes,'source',[primitive]))!
 const context={clearRect:vi.fn(),drawImage:vi.fn()}
 const idleCanvas={getContext:()=>context} as unknown as HTMLCanvasElement
 const activeCanvas={getContext:()=>context} as unknown as HTMLCanvasElement
 const runtime=createFishRigRuntime(rig,idleCanvas,activeCanvas)
 const run=makeFishingRun(42);run.caught=run.fish[0];run.caught.kind='minnow';run.phase='reel';run.motion=100
 const material={isReady:()=>true,setFloat:vi.fn(),setFloats:vi.fn(),setArray4:vi.fn(),setArray3:vi.fn()}
 const render=vi.fn()
 const pass={canvas:{},fishRig:runtime,material,scene:{render},mesh:{},loaded:true,ready:false,lost:false,updated:-Infinity,poseKey:-1} as unknown as Lagoon
 renderLagoon(pass,run,.1)
 expect(render).toHaveBeenCalledTimes(2)
 run.motion=110;renderLagoon(pass,run,.11)
 expect(render).toHaveBeenCalledTimes(2)
 run.motion=150;renderLagoon(pass,run,.15)
 expect(render).toHaveBeenCalledTimes(4)
 expect(runtime.active.clockMs).toBe(150);expect(runtime.idle[0].clockMs).toBe(150)
 const ctx=new Proxy({drawImage:vi.fn()}, {get:(o,key)=>key in o?o[key as 'drawImage']:()=>{}}) as unknown as CanvasRenderingContext2D
 drawActor(ctx,pass,run,run.caught,1,.15)
 expect(vi.mocked(ctx.drawImage).mock.calls[0][0]).toBe(activeCanvas)
 drawActor(ctx,pass,run,{...run.caught},1,.15)
 expect(vi.mocked(ctx.drawImage).mock.calls.at(-1)![0]).toBe(idleCanvas)
 const before=runtime.active.phase
 renderLagoon(pass,run,.18)
 expect(runtime.active.phase).toBe(before)
 run.motion=200;renderLagoon(pass,run,0,true)
 expect(runtime.active.clockMs).toBe(200)
 expect(pass.updated).toBe(.2)
 run.lastCatch=run.caught.kind;run.awarded=50;run.feedbackAt=run.motion;run.lastCatchCredited=true
 const original=run.caught;run.caught=null;run.phase='aim';run.motion+=40
 renderLagoon(pass,run,run.motion/1000)
 expect(runtime.heldFish).not.toBe(original)
 expect(runtime.heldFish?.kind).toBe(original.kind)
 expect(runtime.caught).toBe(true)
 run.phase='cast';run.motion+=40;renderLagoon(pass,run,run.motion/1000)
 expect(runtime.heldFish).toBeNull()
 expect(lagoonShader.vertexSource).toContain('n=jointRotate(n,rigAxisParents[segment].xyz,rigPivotAngles[segment].w)')
 const koi=pondRun(42,{motor:false,album:0},4);expect(actorCell(koi,{...original,kind:'grouper'})).toBe(3)
 expect(actorCell(run,{...original,kind:'tuna'})).toBe(-1);run.stage=12;expect(actorCell(run,{...original,kind:'tuna'})).toBe(5)
})
it('loads the approved production rig for exactly all six cells with matching source hashes',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),material=configureLagoon(scene)
 const glb=await readFile(new URL('../../../../assets/fishing/lagoon.glb',import.meta.url))
 const table=JSON.parse(await readFile(new URL('../../../../assets/fishing/lagoon.rig.json',import.meta.url),'utf8'))
 const forma=await readFile(new URL('../../../../assets/fishing/forma/lagoon.forma',import.meta.url),'utf8')
 vi.stubGlobal('fetch',async()=>new Response(glb))
 try {
  const mesh=await loadSchool(scene,material,new AbortController().signal,undefined,{table,forma})
  expect(mesh!.metadata?.fishRig).toBeTruthy()
  expect([...new Set(mesh!.metadata.fishRig.cells.filter((v:number)=>v>=0))].sort()).toEqual([0,1,2,4,5,6])
  expect(mesh!.getTotalIndices()/3).toBe(8272)
  expect(Object.values(table.cells).reduce((sum:number,e:any)=>sum+Object.values(e.groups).reduce((n:number,g:any)=>n+g.triangles.reduce((v:number,t:any)=>v+t.ranges.reduce((a:number,r:number[])=>a+r[1]-r[0],0),0),0),0)).toBe(5182)
  expect(Object.keys(table.cells['6'].groups)).toEqual(['head','body','tail'])
 }finally{vi.unstubAllGlobals();engine.dispose()}
})
