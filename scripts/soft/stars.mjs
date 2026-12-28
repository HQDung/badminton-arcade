// The singer and the ninja rider in the people's square build (src/blockShapes.ts), one list of pieces for each
// joint of their Forma rigs. melt.mjs puts them on. They face +z; colours are the source's own.
import { block as worked, cuts, solid, tile, tuft } from '../../src/blockShapes.ts'
import { placed } from '../../src/roundShapes.ts'

const cut = cuts.block, plain = { ...cut, turns: 1 }
/** A small block needs one cut along its edges, a large one three. */
const block = (hex, _cut, at, size, ...rest) => worked(hex, Math.max(...size) < 0.12 || Math.min(...size) < 0.03 ? plain : cut, at, size, ...rest)
const both = (make) => [...make(-1), ...make(1)]
/** The shared cuts face -z. */
const front = (pieces) => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, [0, Math.PI, 0]) }))
const flat = (hex, x, y, z, w, h, roll = 0) => tile(hex, [x, y, z], w, h, 0.3, { back: true, roll })
const linear = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return Math.round((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 255) })
/** Model files wind the other way round. */
const surfaces = (pieces) => pieces.map(({ hex, shape: { positions, normals, indices } }) => ({ material: 'plain', positions, normals, colors: Array(positions.length / 3).fill([...linear(hex), 255]).flat(), indices: indices.map((_, i) => indices[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]) }))
const worn = (joints) => Object.fromEntries(Object.entries(joints).map(([name, pieces]) => [name, surfaces(pieces)]))

/** The singer: every detail of the Forma figure, down to the fringes, laces, chain and glove, on square blocks. */
export function singer() {
  const wine = '#790026', red = '#b6002a', bright = '#dc1a3d', hot = '#fb3251', skin = '#ffcdae', gold = '#dab578', steel = '#e4edff', grey = '#9498ae', ink = '#17131f', white = '#fffdf4'
  const blond = '#ffe5ae', light = '#fff0c4', deep = '#eed28f', root = '#dfb37a'
  const arm = (s) => [tuft(red, cut, [[0, 0.06, 0, 0.17, 0.18], [0, -0.16, 0, 0.178, 0.186], [0, -0.33, 0, 0.15, 0.158]]),
    // A broad shoulder piece: gold edge, gold studs, and a fringe of cords on three sides.
    solid(bright, cut, [[0.034, 0.235, 0.25, s * 0.02], [0.078, 0.225, 0.24, s * 0.02], [0.108, 0.15, 0.16, s * 0.015]], 0.026, [0.006, 0.012]), block(gold, cut, [s * 0.02, 0.026, 0], [0.242, 0.02, 0.256], 0.006),
    ...[-0.09, -0.045, 0, 0.045, 0.09].map((z, i) => block(i % 2 ? bright : hot, cut, [s * 0.118, -0.045 - i % 2 * 0.012, z], [0.03, 0.125, 0.034], 0.007)),
    ...[-1, 1].flatMap((f) => [-0.045, 0.01, 0.065].map((x, i) => block(i % 2 ? bright : hot, cut, [s * x + s * 0.01, -0.04 - i % 2 * 0.012, f * 0.114], [0.036, 0.115, 0.028], 0.007))),
    ...[-1, 1].map((f) => block(gold, cut, [s * 0.03, 0.04, f * 0.13], [0.036, 0.036, 0.014], 0.004, [0, 0, Math.PI / 4])), block(gold, cut, [s * 0.142, 0.04, 0], [0.014, 0.036, 0.036], 0.004, [Math.PI / 4, 0, 0])]
  const forearm = (glove, s) => [tuft(red, cut, [[0, 0.04, 0, 0.148, 0.156], [0, -0.12, 0, 0.152, 0.16], [0, -0.23, 0, 0.138, 0.146]]), block(wine, cut, [0, -0.215, 0], [0.164, 0.08, 0.172], 0.014), block(bright, cut, [0, -0.17, 0], [0.158, 0.014, 0.166], 0.004), block(steel, cut, [s * 0.085, -0.212, 0.01], [0.012, 0.026, 0.026], 0.004),
    block(glove, cut, [0, -0.3, 0], [0.11, 0.1, 0.126], 0.018)]
  /** Four fingers hang from the glove; the bare hand folds its own round the microphone. */
  const open = [-0.046, -0.0155, 0.0155, 0.046].map((z, i) => tuft(i % 2 ? hot : '#e92a48', cut, [[0, -0.33, z, 0.07, 0.028], [-0.006, -0.38, z * 1.08, 0.06, 0.026], [-0.02, -0.432 + Math.abs(z) * 0.3, z * 1.1, 0.044, 0.022]]))
  const folded = [0.03, 0.001, -0.028, -0.057].map((y) => block(skin, cut, [0.004, -0.3 + y, 0.062], [0.098, 0.026, 0.04], 0.008))
  const thumb = (glove, s) => tuft(glove, cut, [[-s * 0.05, -0.27, 0.03, 0.034, 0.036], [-s * 0.066, -0.31, 0.056, 0.032, 0.034], [-s * 0.056, -0.348, 0.07, 0.026, 0.028]])
  const leg = (s) => [solid(wine, cut, [[-0.74, 0.17, 0.186], [-0.4, 0.176, 0.196], [0.02, 0.194, 0.24]], 0.026, [0.006, 0.02]), tuft(red, cut, [[s * 0.094, -0.01, 0, 0.012, 0.05], [s * 0.086, -0.4, 0, 0.012, 0.046], [s * 0.083, -0.72, 0, 0.012, 0.044]]), block('#8f1a3a', cut, [0, -0.72, 0], [0.18, 0.045, 0.197], 0.012),
    ...front([solid(white, cut, [[-0.848, 0.19, 0.33, 0, -0.06], [-0.79, 0.19, 0.33, 0, -0.06]], 0.026, [0.006, 0.012]), solid(bright, cut, [[-0.802, 0.178, 0.312, 0, -0.057], [-0.76, 0.176, 0.3, 0, -0.05], [-0.705, 0.16, 0.2, 0, -0.01]], 0.024, [0.004, 0.014])]),
    block(red, cut, [0, -0.727, 0.15], [0.12, 0.014, 0.11], 0.004, [0.55, 0, 0]), ...[0, 1, 2].map((i) => block(white, cut, [0, -0.7 - i * 0.018, 0.122 + i * 0.029], [0.112, 0.012, 0.016], 0.004, [0.55, 0, 0])),
    ...both((q) => [block(white, cut, [q * 0.0885, -0.765, 0.05], [0.01, 0.022, 0.12], 0.003, [-0.18, 0, 0])]), block(red, cut, [0, -0.745, -0.092], [0.09, 0.06, 0.02], 0.006)]
  const lock = (hex, points) => tuft(hex, cut, points)
  const hair = [
    // Two full halves with a dip between them where the hair parts, the roots showing at the crown.
    block(blond, cut, [0, 0.36, -0.03], [0.5, 0.22, 0.42], 0.04), lock(blond, [[-0.09, 0.46, 0.19, 0.27, 0.11], [-0.11, 0.525, 0.03, 0.27, 0.12], [-0.11, 0.49, -0.13, 0.26, 0.12], [-0.1, 0.41, -0.215, 0.23, 0.09]]), lock(light, [[0.15, 0.45, 0.18, 0.18, 0.1], [0.155, 0.51, 0.03, 0.19, 0.11], [0.15, 0.475, -0.13, 0.19, 0.11], [0.14, 0.4, -0.21, 0.17, 0.09]]),
    block(root, cut, [0.043, 0.478, -0.02], [0.05, 0.02, 0.3], 0.006), block(root, cut, [0.015, 0.435, -0.243], [0.17, 0.09, 0.03], 0.01),
    // The nape: long loose locks of uneven length.
    block(deep, cut, [0, 0.24, -0.185], [0.46, 0.28, 0.08], 0.024), ...[[-0.2, deep, 0.1], [-0.12, blond, 0.045], [-0.04, light, 0.075], [0.04, blond, 0.04], [0.12, light, 0.08], [0.2, deep, 0.055]].map(([x, hex, low]) => lock(hex, [[x, 0.4, -0.225, 0.085, 0.05], [x * 1.04, 0.24, -0.25, 0.084, 0.05], [x * 1.06, low, -0.225, 0.045, 0.028]])),
    ...both((s) => [lock(deep, [[s * 0.235, 0.42, -0.12, 0.05, 0.13], [s * 0.255, 0.3, -0.13, 0.045, 0.12], [s * 0.245, 0.14, -0.13, 0.03, 0.06]]), lock(blond, [[s * 0.235, 0.43, 0.03, 0.055, 0.14], [s * 0.26, 0.34, 0.04, 0.05, 0.12], [s * 0.255, 0.265, 0.05, 0.035, 0.06]]), lock(light, [[s * 0.225, 0.43, 0.14, 0.06, 0.1], [s * 0.25, 0.34, 0.165, 0.05, 0.08], [s * 0.25, 0.27, 0.18, 0.03, 0.04]])]),
    // The curtain over the brow, falling away from the parting.
    ...[[[0.03, 0.47], [-0.14, 0.41], [-0.225, 0.285], blond], [[0.02, 0.46], [-0.09, 0.4], [-0.155, 0.3], light], [[0.02, 0.45], [-0.03, 0.4], [-0.08, 0.32], deep], [[0.06, 0.46], [0.16, 0.41], [0.225, 0.29], light], [[0.06, 0.45], [0.11, 0.4], [0.15, 0.315], deep]].map(([a, b, c, hex], i) => lock(hex, [[...a, 0.19, 0.09, 0.06], [...b, 0.236 - i % 3 * 0.004, 0.1, 0.05], [...c, 0.232 - i % 3 * 0.004, 0.05, 0.03]]))]
  return worn({
    Pelvis: [solid(wine, cut, [[-0.11, 0.37, 0.25], [0.1, 0.39, 0.265]], 0.03, [0.02, 0.006]), block(red, cut, [0, 0.076, 0], [0.42, 0.07, 0.295], 0.016), block(steel, cut, [0, 0.076, 0.15], [0.115, 0.08, 0.022], 0.008), block(ink, cut, [0, 0.076, 0.161], [0.082, 0.05, 0.01], 0.003), block(steel, cut, [0.012, 0.076, 0.166], [0.058, 0.013, 0.008], 0.002), ...both((s) => [block(wine, cut, [s * 0.14, 0.076, 0.15], [0.02, 0.084, 0.012], 0.004)])],
    Torso: [solid(red, cut, [[0.0, 0.4, 0.27], [0.3, 0.42, 0.28], [0.48, 0.4, 0.26], [0.56, 0.26, 0.2]], 0.032, [0.012, 0.012]), solid(skin, cut, [[0.5, 0.17, 0.15], [0.66, 0.16, 0.145]], 0.02, [0, 0]), solid(wine, cut, [[0.51, 0.31, 0.25], [0.56, 0.27, 0.225], [0.59, 0.25, 0.21]], 0.03, [0.006, 0.006]), block(skin, cut, [0, 0.565, 0.1], [0.1, 0.07, 0.03], 0.008),
      // An open jacket over a bare chest with a chain: two pairs of lapels, buttons and pointed flaps.
      flat(skin, 0, 0.41, 0.139, 0.15, 0.27), ...[0.405, 0.38, 0.355].map((y) => block(y === 0.38 ? steel : grey, cut, [0.02, y, 0.147], [0.07, 0.009, 0.006], 0.002, [0, 0, 0.35])),
      ...both((s) => [block(wine, cut, [s * 0.09, 0.37, 0.148], [0.075, 0.34, 0.024], 0.007, [0, 0, -s * 0.16]), block(bright, cut, [s * 0.125, 0.41, 0.163], [0.046, 0.26, 0.018], 0.006, [0, 0, s * 0.2]), block(red, cut, [s * 0.165, 0.27, 0.15], [0.05, 0.3, 0.018], 0.006, [0, 0, -s * 0.05]), block(wine, cut, [s * 0.11, 0.115, 0.149], [0.16, 0.17, 0.02], 0.007, [0, 0, s * 0.1]),
        block(gold, cut, [s * 0.15, 0.17, 0.163], [0.032, 0.032, 0.016], 0.005), block(gold, cut, [s * 0.145, 0.11, 0.163], [0.026, 0.026, 0.014], 0.004), block(wine, cut, [s * 0.207, 0.25, 0], [0.012, 0.36, 0.05], 0.004)]), block(wine, cut, [0, 0.02, 0], [0.425, 0.05, 0.292], 0.012)],
    Head: [solid(skin, cut, [[0.0, 0.4, 0.37], [0.07, 0.45, 0.42], [0.42, 0.46, 0.43]], 0.04, [0.035, 0.02]), ...both((s) => [block(skin, cut, [s * 0.24, 0.19, -0.01], [0.04, 0.09, 0.075], 0.012), block(ink, cut, [s * 0.257, 0.195, 0.0], [0.03, 0.055, 0.05], 0.01), block(steel, cut, [s * 0.274, 0.182, 0.02], [0.01, 0.02, 0.02], 0.003)]), ...hair,
      // Wrapped dark glasses with a slanted light on each lens.
      ...both((s) => [block(ink, cut, [s * 0.1, 0.225, 0.226], [0.175, 0.092, 0.036], 0.02, [0, 0, s * 0.08]), block('#2c2f3d', cut, [s * 0.1, 0.223, 0.2455], [0.135, 0.056, 0.004], 0.0015, [0, 0, s * 0.08]), block('#7f8799', cut, [s * 0.1 - 0.02, 0.235, 0.249], [0.066, 0.011, 0.003], 0.001, [0, 0, 0.16]), block('#5b6473', cut, [s * 0.1 + 0.012, 0.212, 0.249], [0.036, 0.008, 0.003], 0.001, [0, 0, 0.16]),
        block(ink, cut, [s * 0.212, 0.238, 0.2], [0.05, 0.07, 0.06], 0.014), block(ink, cut, [s * 0.24, 0.242, 0.1], [0.018, 0.036, 0.24], 0.006)]), block(ink, cut, [0, 0.235, 0.232], [0.06, 0.024, 0.026], 0.006),
      block('#e99e87', cut, [0, 0.15, 0.218], [0.04, 0.034, 0.03], 0.009), flat('#b9685c', 0, 0.084, 0.2085, 0.132, 0.066), flat(ink, 0, 0.084, 0.212, 0.114, 0.05), flat(white, 0, 0.098, 0.2155, 0.096, 0.018), flat(hot, 0, 0.069, 0.2155, 0.056, 0.014)],
    NeckRibbon: [block(hot, cut, [0, 0, 0], [0.075, 0.075, 0.05], 0.014), tuft(wine, cut, [[0.02, 0, 0.01, 0.05, 0.016], [0.05, -0.2, 0.03, 0.055, 0.016], [0.06, -0.39, 0.035, 0.04, 0.014]]), tuft(bright, cut, [[-0.01, 0, 0.02, 0.055, 0.016], [-0.035, -0.3, 0.046, 0.06, 0.016], [-0.06, -0.58, 0.05, 0.06, 0.016]]), tuft(red, cut, [[-0.058, -0.56, 0.054, 0.062, 0.018], [-0.075, -0.73, 0.056, 0.05, 0.016]])],
    ArmL: arm(1), ArmR: arm(-1), ForearmL: [...forearm(hot, 1), ...open, thumb(hot, 1)], ForearmR: [...forearm(skin, -1), ...folded, thumb(skin, -1)], LegL: leg(1), LegR: leg(-1),
    Mic: [block(ink, cut, [0, -0.02, 0], [0.056, 0.28, 0.056], 0.01), block('#c9d6ee', cut, [0, -0.035, 0.029], [0.018, 0.05, 0.006], 0.002), block(steel, cut, [0, 0.105, 0], [0.074, 0.024, 0.074], 0.007), block(grey, cut, [0, 0.16, 0], [0.092, 0.092, 0.092], 0.022), block('#5b6473', cut, [0, 0.16, 0], [0.097, 0.016, 0.097], 0.004), block(steel, cut, [0, -0.158, 0], [0.062, 0.02, 0.062], 0.006)],
  })
}

export function rider() {
  const cloth = '#dfdaff', trim = '#aba3db', deep = '#7262ad', shell = '#fff1d5', strap = '#532a31', teal = '#007e82', navy = '#0d2c50', ink = '#171320', amber = '#ffbe50', red = '#fc7869', mint = '#35d1b7'
  const sleeve = (s) => [tuft(cloth, cut, [[0, 0.0, -0.05, 0.12, 0.12], [-s * 0.005, 0.0, -0.22, 0.15, 0.15], [-s * 0.04, 0.05, -0.36, 0.165, 0.165], [-s * 0.15, 0.155, -0.52, 0.17, 0.17]]), block(navy, cut, [0, 0.005, 0], [0.128, 0.122, 0.13], 0.024), block(trim, cut, [0, 0.0, -0.085], [0.146, 0.146, 0.045], 0.014),
    block(red, cut, [s * 0.078, 0.01, -0.19], [0.014, 0.05, 0.05], 0.004), ...[-0.29, -0.36, -0.43].map((z, i) => block(deep, cut, [s * (0.06 - i * 0.035), 0.09 + i * 0.045, z], [0.03, 0.03, 0.03], 0.006))]
  return worn({
    Torso: [solid(cloth, cut, [[-0.02, 0.42, 0.35, 0, 0.02], [0.3, 0.42, 0.35, 0, 0.02], [0.46, 0.34, 0.27, 0, 0.02]], 0.032, [0.02, 0.012]), block(trim, cut, [0, 0.0, 0.02], [0.436, 0.05, 0.366], 0.012), block(trim, cut, [0, 0.42, 0.03], [0.3, 0.06, 0.26], 0.014),
      block(deep, cut, [0, 0.2, 0.198], [0.032, 0.37, 0.018], 0.005), ...both((s) => [block(trim, cut, [s * 0.13, 0.22, 0.196], [0.022, 0.24, 0.014], 0.004), block(amber, cut, [s * 0.075, 0.235, 0.2], [0.03, 0.03, 0.016], 0.005)])],
    Head: [solid(cloth, cut, [[-0.045, 0.45, 0.42, 0, 0.0], [0.08, 0.49, 0.46, 0, 0.0], [0.44, 0.49, 0.46, 0, 0.0]], 0.04, [0.04, 0.03]), block(trim, cut, [0, 0.17, 0.222], [0.45, 0.36, 0.05], 0.02),
      // The covered face: dark round the eyes, a mask below, two reflecting strips.
      block(navy, cut, [0, 0.2, 0.243], [0.37, 0.3, 0.04], 0.016), block(teal, cut, [0, 0.115, 0.262], [0.31, 0.15, 0.036], 0.016), ...[0.142, 0.1].map((y) => block(mint, cut, [0, y, 0.282], [0.2, 0.014, 0.008], 0.003)),
      ...both((s) => [block(ink, cut, [s * 0.107, 0.262, 0.286], [0.175, 0.105, 0.032], 0.018), block('#5b6a7c', cut, [s * 0.107, 0.262, 0.3025], [0.13, 0.066, 0.004], 0.0015), block('#dbfaff', cut, [s * 0.107 - 0.025, 0.264, 0.3055], [0.014, 0.05, 0.003], 0.001, [0, 0, -0.5]), block(ink, cut, [s * 0.226, 0.285, 0.278], [0.078, 0.03, 0.022], 0.005), block(ink, cut, [s * 0.254, 0.285, 0.15], [0.022, 0.03, 0.26], 0.006),
        block(strap, cut, [s * 0.251, 0.22, 0.02], [0.016, 0.3, 0.05], 0.005), block(amber, cut, [s * 0.282, 0.4, 0.06], [0.026, 0.04, 0.04], 0.006)]), block(ink, cut, [0, 0.275, 0.288], [0.06, 0.024, 0.022], 0.005),
      solid(strap, cut, [[0.35, 0.55, 0.53], [0.392, 0.55, 0.53]], 0.05, [0.008, 0.008]), solid(shell, cut, [[0.38, 0.565, 0.545], [0.5, 0.555, 0.535], [0.605, 0.47, 0.45]], 0.055, [0.012, 0.05]), block(shell, cut, [0, 0.392, 0.33], [0.44, 0.036, 0.2], 0.014), block(red, cut, [0, 0.47, 0.274], [0.075, 0.075, 0.022], 0.012)],
    HoodTail: both((s) => [tuft(deep, cut, [[s * 0.02, -0.01, 0, 0.06, 0.03], [s * 0.06, -0.05, -0.12, 0.065, 0.03], [s * 0.1, -0.1, -0.2, 0.055, 0.026]]), tuft(red, cut, [[s * 0.096, -0.095, -0.19, 0.06, 0.03], [s * 0.115, -0.12, -0.25, 0.05, 0.026]])]),
    SleeveL: sleeve(1), SleeveR: sleeve(-1),
  })
}
