// A low-resolution light pass behind the sprites. Canvas art remains usable without GL.
import { zoomShore } from '../art/fishingArt.hot'
import type { Spot } from '../../gameplay/fishing.hot'

export function createPondLight(spot: Spot, onRestored?: () => void) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true, premultipliedAlpha: false })
  if (!gl) return null

  const baseCurrent = Number(spot === 'river')
  const nightVal = Number(spot === 'night')
  const tintR = spot === 'night' ? 0.54 : 0.22
  const tintG = spot === 'night' ? 0.4 : 0.94
  const tintB = spot === 'pond' ? 0.66 : 1

  const pass = {
    canvas,
    gl,
    program: null as WebGLProgram | null,
    texture: null as WebGLTexture | null,
    updated: -Infinity,
    lost: false,
    currentValue: baseCurrent,
    depthValue: -1, qualityValue: -1,
    depthLoc: null as WebGLUniformLocation | null,
    qualityLoc: null as WebGLUniformLocation | null,
    time: null as WebGLUniformLocation | null,
    currentLoc: null as WebGLUniformLocation | null,
    dispose() {},
  }

  function build(): boolean {
    if (gl!.isContextLost()) return false
    const program = gl!.createProgram()
    if (!program) return false
    function attach(type: number, source: string) {
      const shader = gl!.createShader(type)
      if (!shader) return
      gl!.shaderSource(shader, source)
      gl!.compileShader(shader)
      gl!.attachShader(program!, shader)
      gl!.deleteShader(shader)
    }
    attach(gl!.VERTEX_SHADER, `#version 300 es
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`)
    attach(gl!.FRAGMENT_SHADER, `#version 300 es
  precision highp float;
  uniform float time;
  uniform sampler2D shore;
  uniform vec3 tint;
  uniform float current;
  uniform float night;
  uniform float projectedDepth, quality;
  out vec4 light;
  void main() {
    vec2 uv = gl_FragCoord.xy / 256.0;
    float z = 1.0 - uv.y;
    vec2 swell = sin(uv.yx * vec2(83.,34.) + time * vec2(1.7,1.4))
      + 0.55*cos(uv.xy * vec2(46.,120.) - time*1.8);
    float x = uv.x + 0.32*z + swell.x*0.007;
    float wave = sin(19.0*x + time) + sin(41.0*x - time*1.4);
    float rays = pow(0.5 + 0.5*sin(42.0*x + wave + time*0.6), 4.0);
    vec2 p = uv * vec2(21.0, 32.0);
    p.x -= current*time*1.7;
    p += 1.7*sin(p.yx*0.84 + time*0.7);
    float cells = abs(sin(p.x+time) + cos(p.y-time*0.6));
    float glint = (1.0 - smoothstep(0.0, 0.19, cells))*exp(-pow((z*projectedDepth-80.)/45.,2.))*quality;
    float crest = 1.0 - smoothstep(0.0, 0.009, abs(z-0.015-wave*0.005));
    float sun = exp(-6.0*abs(x-0.72));
    float glow = (0.13*rays + 0.12*glint + 0.28*sun)*uv.y + 0.7*crest;
    vec3 sky = mix(vec3(1.0,0.84,0.47),vec3(0.55,0.69,1.0),night);
    vec3 lit = mix(tint, sky, sun);
    float fog = smoothstep(0.3,1.0,z)*0.38;
    vec2 mirror = vec2(uv.x,1.0-z*4.0) + swell*vec2(0.018,0.046);
    vec4 reflected = texture(shore,mirror);
    float shine = reflected.a * (1.0-smoothstep(0.0,0.21,z)) * 0.36;
    float alpha = glow + fog + shine;
    vec3 color = lit*glow + vec3(0.05,0.1,0.26)*fog + reflected.rgb*shine;
    light = vec4(color/max(alpha,0.001), min(0.88,alpha));
  }`)
    gl!.linkProgram(program)
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
      gl!.deleteProgram(program)
      return false
    }
    gl!.useProgram(program)
    const texture = gl!.createTexture()
    if (!texture) {
      gl!.deleteProgram(program)
      return false
    }
    gl!.bindTexture(gl!.TEXTURE_2D, texture)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, 1, 1, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
    const currentLoc = gl!.getUniformLocation(program, 'current')
    gl!.uniform1f(currentLoc, pass.currentValue)
    gl!.uniform1f(gl!.getUniformLocation(program, 'night'), nightVal)
    gl!.uniform3f(gl!.getUniformLocation(program, 'tint'), tintR, tintG, tintB)
    pass.program = program
    pass.texture = texture
    pass.currentLoc = currentLoc
    pass.depthLoc = gl!.getUniformLocation(program, 'projectedDepth')
    pass.qualityLoc = gl!.getUniformLocation(program, 'quality')
    pass.depthValue = pass.qualityValue = -1
    pass.time = gl!.getUniformLocation(program, 'time')
    pass.updated = -Infinity
    pass.lost = false
    return true
  }

  if (!build()) return null

  function handleLost(event: Event) {
    event.preventDefault()
    pass.lost = true
    pass.updated = -Infinity
  }
  function handleRestored() {
    if (build()) onRestored?.()
  }
  canvas.addEventListener('webglcontextlost', handleLost)
  canvas.addEventListener('webglcontextrestored', handleRestored)
  pass.dispose = () => {
    canvas.removeEventListener('webglcontextlost', handleLost)
    canvas.removeEventListener('webglcontextrestored', handleRestored)
    if (pass.texture) gl.deleteTexture(pass.texture)
    if (pass.program) gl.deleteProgram(pass.program)
    pass.texture = null
    pass.program = null
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return pass
}
export type PondLight = ReturnType<typeof createPondLight>

// Bake only when the art changes. Never copy the game canvas back from the GPU.
export function reflectShore(pass: PondLight, image: HTMLCanvasElement | HTMLImageElement, skyScale: number) {
  if (!pass || pass.lost || !pass.texture || pass.gl.isContextLost()) return
  const strip = document.createElement('canvas')
  strip.width = 640
  strip.height = 136
  const ctx = strip.getContext('2d')
  if (!ctx) return
  zoomShore(ctx, skyScale, 136)
  for (let i = 0; i < 4; i++) ctx.drawImage(image, 0, i * 272, 1280, 272, 0, 0, 640, 136 * skyScale)
  ctx.restore()
  pass.updated = -Infinity
  const { gl } = pass
  gl.bindTexture(gl.TEXTURE_2D, pass.texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip)
}
