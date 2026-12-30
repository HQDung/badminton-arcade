import { readFileSync } from 'node:fs'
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

it('lays out item slots horizontally with 44px minimum height in short landscape side panel',()=>{
 const css = readFileSync('src/games/sunset-catch/ui/fishing.css','utf8')
 const mediaStart = css.indexOf('@media (orientation: landscape) and (min-width: 620px) and (max-height: 480px)')
 expect(mediaStart).toBeGreaterThan(-1)
 const block = css.slice(mediaStart, css.indexOf('/* Laptop / wide landscape', mediaStart))
 expect(block).toContain('.catch-side-panel .catch-item-slot-wide')
 expect(block).toContain('flex-direction: row !important;')
 expect(block).toContain('min-height: 44px !important;')
 expect(block).toContain('.catch-side-panel .catch-item-key')
 expect(block).toContain('position: static;')
 expect(block).toContain('.catch-side-panel .catch-item-copy')
 const shortStart = css.indexOf('@media (orientation: landscape) and (min-width: 620px) and (max-height: 384px)')
 expect(shortStart).toBeGreaterThan(-1)
 const shortBlock = css.slice(shortStart, css.indexOf('/* Laptop / wide landscape', shortStart))
 expect(shortBlock).toContain('.catch-side-panel .catch-side-scroll-inner > .catch-hud-wrap { order: -2; }')
 expect(shortBlock).toContain('.catch-side-panel .catch-side-scroll-inner > .catch-items-group { order: -1; }')
 expect(shortBlock).toContain('.catch-side-panel .catch-side-scroll-inner > .catch-rod-slot { order: 1; }')
})
