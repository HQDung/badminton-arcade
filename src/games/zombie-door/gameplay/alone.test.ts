// Fights of one person as they were before a room could hold several (2026-12-30), step by step.
// A change that is meant to alter the game for one person changes these; anything else must not.
// Levels 3 and later were taken again when they became harder for one alone (2026-12-30); 1 is as it always was.
import { appendFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { canStand, createGuard, goodSpot, pick, putDown, ring, swing, type Guard, type Mate } from './guard'
import { stepGuard } from './guard.hot'
import { levels } from './levels'
import { skills } from './skills'
import type { FighterId } from '../../../friends'

const all: Mate[] = (Object.keys(skills) as FighterId[]).map((id, i) => ({ id, hearts: (i % 3 + 1) as 1 | 2 | 3, lent: false }))
const personal = ['x', 'z', 'yaw', 'power', 'down', 'swing', 'safe', 'mend', 'pushX', 'pushZ', 'shield', 'fast'] as const
/** Everything that counts, by name, so that new fields change nothing here. */
function digest(g: Guard) {
  const out: unknown[] = [g.phase, g.turn, g.light, g.sent, g.wait, g.fallen, g.score, g.carrying, g.bearing, g.struck, g.cheer, g.hidden, g.through, g.areas, g.nests, g.culms, g.broth, g.washed, g.foes, g.shots, g.fires, g.drops, g.traps,
    personal.map((key) => g.me[key]), g.posts.map(({ on, id, hearts, x, z, hits, asleep, wait, act, used, stored, go, safe }) => [on, id, hearts, x, z, hits, asleep, wait, act, used, stored, go, safe])]
  const text = JSON.stringify(out)
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(36)
}
function play(level: number, part: number) {
  const g = createGuard({ ...levels[level - 1], light: 6000 }, all, 7), at = goodSpot(g) ?? { x: g.me.x, z: g.me.z - 6 }, marks: string[] = []
  all.filter((_, i) => i % 4 === part).forEach(({ id }, i) => {
    for (let far = 0; far < 14; far += 0.5) {
      const x = at.x + Math.sin(i * 2.4) * (2 + far), z = at.z + Math.cos(i * 2.4) * (2 + far)
      if (canStand(g, x, z) && pick(g, id) && putDown(g, x, z, i)) return
    }
  })
  ring(g)
  for (let i = 1; i <= 1600; i++) {
    if (!g.me.down) Object.assign(g.me, { x: at.x + Math.sin(i / 60) * 3, z: at.z + Math.cos(i / 60) * 3, yaw: i / 40 })
    if (i % 12 === 0) swing(g)
    stepGuard(g, 0.05)
    if (i % 200 === 0) marks.push(digest(g))
  }
  return marks.join(' ')
}

const before: Record<string, string> = {
  '1.0': '5dh5pc vrk5mr os7d2h 4ruluf q2m8vc xx1u33 czy00x 1txfgsd',
  '1.1': '1u4ygi9 1c6ytx0 1ri27h0 1fn6wco t19j46 wda2u6 1l61gzk y7jz0d',
  '1.2': 'mk7bmn 1avggar 1thx47q vg63rw 19lrxq3 aushrl mf6c8d biswin',
  '1.3': '1e0n0tb rli0us 23qk9b 14hblsy 10ojkxh 104jdi3 en9zav 10iybky',
  '3.0': '10s31pz 1hepqsl 1xrj007 ni30wa npp7yy 1bcccn 1193h1y adfzag',
  '3.1': '6oumu9 1agojfv 1qvou16 1gu17c7 14l5gir n6m833 17l17k9 7wmy0e',
  '3.2': '10foclj 17x74qk z92x86 1lpuozg 10ezc4l ld3unp k071k 5fpjqn',
  '3.3': '1fbejx5 sat7o4 mij9wc 2acq8n 1is1156 120fwou uw94un ifb1vb',
  '6.0': '1ftfl59 x0tp4m 1svxoap 1834vxb 1q6kx9t 1yaipaz 87uvrc hj1ys7',
  '6.1': '1fzrw8n v8efju 1ued3f 13ghe7c 1iax299 10abhm3 1fybeui 8kkszr',
  '6.2': '9wcy0r 1a36ljq 13u50bp ufmwr3 om8ax1 ztricr qii04l 1f449vx',
  '6.3': '1lfgj5e 15m0mm6 1gw6026 1hyutcx t4kdtb 14lp6vw 1hnsd1b 18u9x4v',
  '9.0': '19thysb 1urml4x a4g4h pj9fuy 4enlj9 169yp5n 1h9z1i1 1ps70ic',
  '9.1': 'xlh8r9 37wfc6 xu93l3 1vom9xl 1k5xxx6 a9jq9g du2d8q 1l2xvuj',
  '9.2': 'vx0dex rlo6u1 100793r 1em0x4z 1nnmtdm 1qhmzvu cqcjo6 11kfpmd',
  '9.3': 'aemyps 1tb8vj3 w0fbsd 1tlf9u3 19m0dfo scj4y8 1yqqeau d04ch7',
  '12.0': '1s7s3sv n1w7u3 1vne3jf 1wue47i 1vzzaf5 wdhi1d vyxpss 1wbarpb',
  '12.1': '9czon8 9httum 1xuoe1d n00amd frfe37 9m855f 10y986u dtwxle',
  '12.2': '1t8rgge 1p5zouz f0j8aj 37aups 1tzl128 7ep1po edfbp3 v6oewd',
  '12.3': '1e8nydh 1k89slf 19001ao twu0hu 1wmtjmx gpnm4b 19s8zt 1qqaqba',
  '15.0': '1y4suww e1lfus l4e7xf 1finp3y 6azdcw 1bmst7d 1ipozz3 160niih',
  '15.1': '1wzfvxu syu1dv snidcm nfbv33 mmukxp 13rzir7 bnas9z mcufrz',
  '15.2': '1xrlwiv zqrc4k 14h2nsf xwtm2d 8mceux enk0cj 1u71isy 50ica9',
  '15.3': '2bd0ug 5c2sb7 1euzk30 1mubx67 oh9wpd vqklod 2a97bw gpqutn',
  '18.0': '6hrou5 42780d 1hpfhb2 16tl5k4 10025h edmcld lhh2q8 k12egq',
  '18.1': '13lyt03 7jatg dlsvzv u5lkyp hdli4n 1vp80og az0087 bh7gqq',
  '18.2': '1s8ikta ybmfha vzil24 1mzunli 12q7ae0 cdu0zu 19kbhmk 1i1rmok',
  '18.3': 'dq6fxk 1vo57ev oemnb6 p7jmgw xqdjai 1s00w0i 120k3f7 mpiulu',
  '27.0': 'tq9t0e 14uzz3w v8qnbh 1oza658 1x2q6jg 15l5fu7 1ou6xbo 2xw7tk',
  '27.1': '7wqt56 sxouy2 1ns2mmx 4chjcw tf6vq6 74xnsr 14ssqtk enkaoy',
  '27.2': 'emeav 9t3xsv auwdpt 28n1iu 6jvhwu 1kstr27 7akls6 lphe6u',
  '27.3': 's695j9 midhjg 114885o cguq17 1dkruzl 1k2x3ni 1fvje4b wioje1',
  '30.0': '10cosjt r881nv bv1508 11g5w24 16dobn1 2j5ewh 1s0sg16 1iwx3rd',
  '30.1': '71zxs3 onxfaq 9jzc1v n2x61a 15py2pv 5gc8c6 1nbyhzc 1xmzjz4',
  '30.2': '15bgxe6 2ew56r azkbzp eqpsmm qad9i0 334ej9 hih1p9 1bxfdbe',
  '30.3': '1s4er0o 1vqr2q7 58ancf 186y0gi 15ijwav tkuapz grjt44 172xnnd',
  '33.0': '1pmr9kd 12a86nd 12xckxi gf1a2z 10k20c 1xa1z5q m0ewyb ykcnl1',
  '33.1': 'hzuofp 1iz3v94 10ww0s6 1a4zur4 1mmf75u lh7rf8 16sze4h 104xfdj',
  '33.2': 'lk2wha 83kmrz 1ribl82 1nuv1jr 181vxkr 1khujd 175yukq 1se9tmw',
  '33.3': 'w6r1vv 11m5jbp ihaium 1igoiu 179jeta 1elc5oo 10ky31h qqmrgl',
}
it.each([1, 3, 6, 9, 12, 15, 18, 27, 30, 33].flatMap((level) => [0, 1, 2, 3].map((part) => [level, part])))('level %i with a quarter of all friends (%i) goes as before', (level, part) => {
  const now = play(level, part)
  if (process.env.RECORD) appendFileSync(process.env.RECORD, `  '${level}.${part}': '${now}',\n`)
  else expect(now).toBe(before[`${level}.${part}`])
})
