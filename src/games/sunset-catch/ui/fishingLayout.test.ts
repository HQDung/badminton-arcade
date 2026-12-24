import { expect,it,vi } from 'vitest'
import { fishingLayoutTop } from './fishingLayout'
it('ignores entrance transform while preserving nested layout offsets and scroll',()=>{
 vi.stubGlobal('window',{scrollY:10})
 const parent={offsetTop:40,offsetParent:null,scrollTop:3,parentElement:null}
 const canvas={offsetTop:37,offsetParent:parent,parentElement:parent,getBoundingClientRect:()=>({top:90})} as unknown as HTMLElement
 expect(fishingLayoutTop(canvas)).toBe(64)
 canvas.getBoundingClientRect=()=>({top:64}) as DOMRect
 expect(fishingLayoutTop(canvas)).toBe(64)
 vi.unstubAllGlobals()
})
