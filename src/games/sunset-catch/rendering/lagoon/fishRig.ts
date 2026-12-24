import { fishMotionProfile, resetFishMotion, type FishMotionState } from './fishMotion.hot'
import type { Fish } from '../../gameplay/fishing.hot'

export const fishRigLimit = 48
export type RigGroup = { segment: 'head' | 'body' | 'tail' | 'finDorsal' | 'finPectoral'; parent: string | null;
  pivotForma: [number,number,number]; axisForma: [number,number,number]; side?: 'near' | 'far' | 'center';
  triangles: { mesh:number; primitive:number; material:string; ranges:[number,number][] }[] }
export type FishRigTable = { schemaVersion:1; formaSha256:string; glbSha256:string; cells:Record<string,{groups:Record<string,RigGroup>}> }
export type RigPrimitive = { mesh:number; primitive:number; material:string; indices:ArrayLike<number>; positions:ArrayLike<number> }
export type ResolvedFishRig = { pivots:number[]; axes:number[]; parents:number[]; types:number[]; cells:number[]; triangles:Map<string,number[]> }
const supported = [0,1,2,4,5,6]
const types = ['head','body','tail','finDorsal','finPectoral']
export async function sha256(bytes: Uint8Array) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)), b => b.toString(16).padStart(2,'0')).join('')
}
/** Invalid or stale assignments are rejected atomically, before any mesh is changed. */
export async function resolveFishRig(table:FishRigTable, glb:Uint8Array, forma:string, primitives:readonly RigPrimitive[]):Promise<ResolvedFishRig | null> {
  try {
    if (table.schemaVersion !== 1 || table.glbSha256 !== await sha256(glb) || table.formaSha256 !== await sha256(new TextEncoder().encode(forma))) return null
    const out:ResolvedFishRig = {pivots:Array(fishRigLimit*3).fill(0),axes:Array(fishRigLimit*3).fill(0),parents:Array(fishRigLimit).fill(0),types:Array(fishRigLimit).fill(0),cells:Array(fishRigLimit).fill(-1),triangles:new Map()}
    const lookup = new Map(primitives.map(p => [`${p.mesh}/${p.primitive}`,p]))
    if (lookup.size !== primitives.length) return null
    let next = 1
    for (const [cellKey,entry] of Object.entries(table.cells)) {
      const cell=Number(cellKey)
      if (!supported.includes(cell) || String(cell)!==cellKey) return null
      const ids=new Map<string,number>()
      const groups=Object.entries(entry.groups)
      if (!groups.some(([key,g]) => key==='head' && g.segment==='head' && g.parent===null) || !groups.some(([key,g])=>key==='body'&&g.segment==='body'&&g.parent==='head')) return null
      for (const [key,g] of groups) {
        if (next>=fishRigLimit || !types.includes(g.segment) || ![...g.pivotForma,...g.axisForma].every(Number.isFinite)) return null
        if (g.segment==='finPectoral' && (g.side!=='near'&&g.side!=='far')) return null
        if (g.segment==='finDorsal' && g.side!=='center') return null
        if (g.segment!=='head' && (g.segment==='body' ? g.parent!=='head' : g.parent!=='body')) return null
        const id=next++, [x,y,z]=g.pivotForma, [ax,ay,az]=g.axisForma
        const length=Math.hypot(ax,ay,az)
        if (length<.00001) return null
        ids.set(key,id);out.cells[id]=cell;out.types[id]=types.indexOf(g.segment)+1
        out.pivots.splice(id*3,3,x,z,-y);out.axes.splice(id*3,3,ax/length,az/length,-ay/length)
      }
      for (const [key,g] of groups) {
        const id=ids.get(key)!
        if (g.parent!==null && !ids.has(g.parent)) return null
        out.parents[id]=g.parent===null?0:ids.get(g.parent)!
        let parent=id
        for (let depth=0;parent;depth++) {if (depth>5) return null;parent=out.parents[parent]}
        for (const range of g.triangles) {
          const primitiveKey=`${range.mesh}/${range.primitive}`, p=lookup.get(primitiveKey)
          if (!p || p.material!==range.material || p.indices.length%3) return null
          let assignments=out.triangles.get(primitiveKey)
          if (!assignments) {assignments=Array(p.indices.length/3).fill(0);out.triangles.set(primitiveKey,assignments)}
          for (const [start,end] of range.ranges) {
            if (!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>assignments.length) return null
            for (let tri=start;tri<end;tri++) {
              if (assignments[tri]) return null
              for (let corner=0;corner<3;corner++) {
                const v=p.indices[tri*3+corner]*3
                const c=Math.round(p.positions[v]/4)-4*Math.round(p.positions[v+1]/4)
                if (c!==cell) return null
              }
              assignments[tri]=id
            }
          }
        }
      }
    }
    if (next===1) return null
    // Every triangle in a declared cell needs exactly one cluster; other cells stay legacy.
    for (const p of primitives) for (let tri=0;tri<p.indices.length/3;tri++) {
      const v=p.indices[tri*3]*3,cell=Math.round(p.positions[v]/4)-4*Math.round(p.positions[v+1]/4)
      if (Object.hasOwn(table.cells,String(cell)) && !out.triangles.get(`${p.mesh}/${p.primitive}`)?.[tri]) return null
    }
    return out
  } catch { return null }
}
function state(kind:string) {const out={} as FishMotionState;resetFishMotion(out,fishMotionProfile(kind));return out}
export function createFishRigRuntime(rig:ResolvedFishRig, canvas:HTMLCanvasElement, activeCanvas:HTMLCanvasElement) {
  const pivotAngles=Array(48*4).fill(0) as number[]
  const axisParents=Array(48*4).fill(0) as number[]
  for(let i=0;i<48;i++) {
    for(let j=0;j<3;j++) {pivotAngles[i*4+j]=rig.pivots[i*3+j];axisParents[i*4+j]=rig.axes[i*3+j]}
    axisParents[i*4+3]=rig.parents[i]
  }
  return {rig, pivotAngles, axisParents, canvas, activeCanvas, context:canvas.getContext('2d')!, activeContext:activeCanvas.getContext('2d')!,
    idle:['minnow','puffer','gold','koi','grouper','tuna','shark'].map(state), active:state('minnow'), activeFish:null as Fish|null,
    heldFish:null as Fish|null, heldEvent:-1, heldStarted:0, owner:null as object|null,
    activeCell:-1, activeStarted:0, caught:false, angles:Array(fishRigLimit).fill(0) as number[], roots:Array(21).fill(0) as number[], activeReady:false}
}
export type FishRigRuntime = ReturnType<typeof createFishRigRuntime>

export function retainCaughtFish(runtime:FishRigRuntime, fish:Fish, at:number) {
  runtime.heldFish={...fish};runtime.heldStarted=at;runtime.heldEvent=at
}
