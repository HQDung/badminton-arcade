import { expect, it, vi } from 'vitest'
import { lightWater } from '../art/pondArt.hot'
import type { PondLight } from './pondLight'
import { readFileSync } from 'node:fs'
it('sends projected water depth and slow-frame strength, freezing time only for reduced motion',()=>{
 const uniform1f=vi.fn()
 const pass={program:{},lost:false,canvas:{},depthLoc:'depth',qualityLoc:'quality',time:'time',updated:-Infinity,
 gl:{isContextLost:()=>false,useProgram:vi.fn(),uniform1f,drawArrays:vi.fn(),TRIANGLES:4}} as unknown as NonNullable<PondLight>
 const ctx={save(){},restore(){},drawImage(){}} as unknown as CanvasRenderingContext2D
 lightWater(ctx,pass,322,522,2,-1,false,true)
 expect(uniform1f).toHaveBeenCalledWith('depth',522)
 expect(uniform1f).toHaveBeenCalledWith('quality',.35)
 expect(uniform1f).toHaveBeenCalledWith('time',2)
 lightWater(ctx,pass,322,522,4,-1,true,false)
 expect(uniform1f).toHaveBeenCalledWith('quality',1)
 expect(uniform1f).toHaveBeenLastCalledWith('time',0)
 const shader=readFileSync(new URL('./pondLight.ts',import.meta.url),'utf8')
 expect(shader).toContain('z*projectedDepth-80.')
})
