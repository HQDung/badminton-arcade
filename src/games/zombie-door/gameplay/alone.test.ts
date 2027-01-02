// Fights of one person as they were before a room could hold several (2026-12-30), step by step.
// A change that is meant to alter the game for one person changes these; anything else must not.
// Levels 3 and later were taken again when they became harder for one alone (2026-12-30). All were taken again when friends
// from later maps became quicker (2026-12-31), for they stand there as well; without that bonus they are what they were.
// And once more when one came to take six bites, got up where one fell and the levels grew a little easier (2027-01-01).
// Three of them (15.1, 15.2, 33.2) changed when the racket came to turn to whoever is nearest (2027-01-02): it reaches some it missed before.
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
  '1.0': 'kc6hc7 84v5xk 1phiiyz x6wa9 11754nr 8oc9yp 1w9oacc 1cl6amo',
  '1.1': '5osqt2 pazox3 1hflx5 1nhwex1 1o2rnhw 100a9n7 1dju2ik 941m09',
  '1.2': '1bm2zb 1t3r7vu 11mrt8n 1fldmmu 16pz3ym 3mfhsq 1vowrq1 17gqv77',
  '1.3': '1eg0x5y 1lpch0c eogxs7 1hfszhp auf8q0 sxq6m7 l7s6v4 a9ptfr',
  '3.0': '1xsuylg 1ejrf4k 1k6tfhz 1rcoilz 1n3jrvh 13gil35 r8qs4m 1ube1do',
  '3.1': 'gqsaka nttx4z rgg3e4 1ojpv3u 1hr584n hj3kk6 15honby 1cmc6qs',
  '3.2': 'i0m510 c3lejt jopftm h6bxu9 2jqb33 1kgz6j2 zrlfvn xkms0v',
  '3.3': 'd9urhg 1o71wsi bivkqn 1x7k0a4 ib4012 1aavjz6 1wtp64l 1f9vcgg',
  '6.0': '1yert8j 1h5kbxp 150mdae 1uzioci 3y1vfv gkmak6 1hu7t26 1hyfowo',
  '6.1': '1pghsb8 nf7x86 alxze mfvuao 14elh39 ohswsu 1dsl1gu 1fdoh2r',
  '6.2': '1jc9nya vk13fh koosnm o5jdqx pdtqn0 hwcx0m 17q6ikf g09rzf',
  '6.3': '1abygaw 18yx0mv 1rqkrte 1349x2c 14i7cu7 opeujo m6qp3o b680sk',
  '9.0': '95rvec e8hnl4 1ecff1x 7l03h9 3r564s nbl4yk 40rjwq 1eltdeh',
  '9.1': '159tlhz ajxxjm 1vfg4dv 1fyyew 17sp6sw 1woiudk 2j3hsi zcqv1l',
  '9.2': '9jq6fs 1ndtopa 1yhsjtk c8g03s 1t9qgea 1armrie 1lhuo4k 14qctn7',
  '9.3': 'z3ozxj 10sivqh ovhaq7 1wtzdek kbvc13 lw8q1h 1v8xflb 1javhna',
  '12.0': '18ak1ks 1pdkl5v 16n1ams 1ygyf3m e2zmmx 1u2mv1j 1u3t73x 1akmgof',
  '12.1': '1to4lxm 83g486 2vx275 yrm341 1om30c0 1rvwnn9 15u8of1 9zcydb',
  '12.2': '1d23w4l wl8wz5 i34wcv 1aba6ka t5zlzs 9d2ab2 96nqpn 9v2ymw',
  '12.3': '1ulky1c 1pk8957 1yanfc1 1n70jy5 y6wdy4 rbaryw 4t1nsk 17n97ts',
  '15.0': 'txfqq9 1cmkrnk 112a0dh 1txiegd 1ja1ao2 q87m6k 1ofvivo dr47hh',
  '15.1': 'mm0sgi l8cqjr csq8mo 1rton9x 16vdrg5 mzxtet 1bv0y7i 15i0n5q',
  '15.2': '1pt79bo q23l0b ovj44n e37dei 6egsjn 9p4p6l 1fsycdb vetb9c',
  '15.3': '1axjsrn ax07yd 19kq55v z33mpu 13zxqwr 1sd0253 yvj6j3 1lyxntu',
  '18.0': 'hcyqld ibhuru 1sajhab ptvgud 1fqiql3 i1b7on nbll9d 1u2crxt',
  '18.1': '129dzaz 1jrb9kt 1vjx3pe 1fk234y 13jvx3d 1jk8tur 1tboo67 sfn9go',
  '18.2': '1uee5lk 1cl46qu 1q8swqb 1nk21bp 4bf6ng 73bj32 ae9483 2arce',
  '18.3': '342fvx 18o0t4j 1xr651w 1bp2rtu 1icu7yb eslech wnemlp okow67',
  '27.0': '1f3cb5i mehojk 5z46me 15opwy5 pre3j 12r5jlm 13sm03x 1yrgvt7',
  '27.1': 'qzvxgu 12z5smo 1k27b7h 1hlm2t2 1a8azqe ufmxql 11q2c2e rxs8fu',
  '27.2': '1ik28mg vpx2bt 1hjiaob mdorfo 1at9br6 1sx0zav 18o7p44 woo8gy',
  '27.3': 'hbfq6z 69a71e 1etv7xc kd7zn dsvy6l 1pcejz8 b4pni7 1onh7nd',
  '30.0': '6qjowz obfaer r43mxr 1w89ofe tgzq76 auxr60 1nufwv 93lle4',
  '30.1': '1179pz 1dkujd8 1sjmncm 1axz021 15m8jdh 19j6jdu 9s0yat bmifrx',
  '30.2': '159571g 11hi3fe niki0 eptdn3 4w30bp 1nlknb7 rxeaav 1rxjqph',
  '30.3': 'k6iz6h ndqs21 pu9mps o7y7ln x34lpo 1paql2q diqakq 1kg6c2f',
  '33.0': '1u9bhta qnu5wa 146kg1u 15ajd89 9kqi2g 1dyt28r bdf6g6 1epz7tg',
  '33.1': 'wgg1yn zmrpra 1y4tgeo 1e2ux4y hnucgh uky8cf 91sz5b oaotmk',
  '33.2': '1g8l5qt eywvd3 v4h8pf 1r25gm7 ull566 11opbcx mlhd86 16wuo4p',
  '33.3': '1mv64qh 99613y 4qnhq 1q1xw3r 1s3hmcs labl3q lum1to z0k4di',
}
it.each([1, 3, 6, 9, 12, 15, 18, 27, 30, 33].flatMap((level) => [0, 1, 2, 3].map((part) => [level, part])))('level %i with a quarter of all friends (%i) goes as before', (level, part) => {
  const now = play(level, part)
  if (process.env.RECORD) appendFileSync(process.env.RECORD, `  '${level}.${part}': '${now}',\n`)
  else expect(now).toBe(before[`${level}.${part}`])
})
