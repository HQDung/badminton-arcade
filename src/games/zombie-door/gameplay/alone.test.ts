// Fights of one person as they were before a room could hold several (2026-12-30), step by step.
// A change that is meant to alter the game for one person changes these; anything else must not.
// Levels 3 and later were taken again when they became harder for one alone (2026-12-30). All were taken again when friends
// from later maps became quicker (2026-12-31), for they stand there as well; without that bonus they are what they were.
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
  '1.0': '1e84fhu 8vf3q1 5zgeoy 13u34ky 19z96z8 mp33ba sytn8f 160fwwb',
  '1.1': '1u4ygi9 1c6ytx0 1ri27h0 at6hp2 1qw8prf 1fwq5ro x0pdzf 1ukmvgg',
  '1.2': '16e7wog 9njfwt 8wbfik 23uqfn 1ho37wp 8k25sj dyztna 15tbelm',
  '1.3': '2hcp9h 1i7y3cf y0wjn4 13wg6l0 m2vz0r 19smzj6 1ub7i2r 11omo8m',
  '3.0': '1ne32sb 1ss5jjb exqt5p 1ske2ku 4csxw2 eguk1k ea37zp 1ovtobf',
  '3.1': '6oumu9 1agojfv 1qvou16 yvrzkf 1kou0j6 wlb967 74pmtt qec4be',
  '3.2': 'qvschd 1qngxr6 neqsac 1q4qef1 1in8t6l 1kvxaoh 1u3too9 1hx6vvy',
  '3.3': 'o6pl7e 1oifiy7 1lt42mc wzth0y 1hetqui 1fo3e0u ahzd8o nhrdec',
  '6.0': 'o8r0p4 ur2rvf 1a2a8ax syeq9b 18d0wy5 17009gh pvoel5 1xnl4gv',
  '6.1': '1kzs5df 1utqgzi vfeq5y 4ucxj5 17snz2x 12h9rug fguzu2 13xdgzo',
  '6.2': '1u8b9c3 b23ynq l67ce4 8go23k 10w86zc as3prk 1k4lyl8 1h0euvh',
  '6.3': '17uns13 1m691p3 8b63uy 9tuu1n icpsxe eph6c8 94kzi6 1u6vk2e',
  '9.0': '1r330ok 3c2efy 17vfb28 16bguk7 u5x3zo 1he5x0y 1hcu3gc 1bbo6qn',
  '9.1': 'xlh8r9 37wfc6 xu93l3 1yk63yt 1hfo2yg 14x7thi 1bi9jae csppol',
  '9.2': '1hm183v 65ocew 1b36o0c i19xdy 1w45qhi c3wm8g 1kwcrag 1vlvtz3',
  '9.3': 'i1ztsk 1gbh6ux 10m7efq 1oz9gkx 1qsad1g czkhtw 194zsdm 2fhj13',
  '12.0': '1ij0w9h 1qwqke1 1f1uspg sjpjpe 1mnyfla 1eccbtb 1wynux0 8d1lpf',
  '12.1': '9czon8 11tc691 vhyxgs 1pb8nig 1t2g82n 1wicipy 8bfoch 4ud8cm',
  '12.2': '1hee78t 1qkvwpj 1adl3f7 1gxt4kc 10dbgpy hl1ssh 1hjvqar 1tjyv9p',
  '12.3': '1wfyjld 1urfhiz 16j5nu4 1cyr4st mn7mk b21ndk kah77a cqtv7t',
  '15.0': '17begzs 1w831wx 115t61q a5ez6s fqf94t omg2fl en1pc2 1nwpgkj',
  '15.1': '1wzfvxu 86akvv e28x7a 1ars0ui 1n3s6e8 1cl7mr6 eiuvdb 1l1bmlk',
  '15.2': '1xrlwiv sg6gwv edair8 dcqv35 dqmf2k zivhgb d331bq ghag5i',
  '15.3': '1dzrffb y56ovq weroda 1thl4rx 146lhce cg0fa4 1esyx8a 1ik2qmi',
  '18.0': '1ch9s0j 1g7i0ep lbwlv0 r5jjdv ji8pcy 14miylz 18t65ne 1c8i4hv',
  '18.1': '13lyt03 7jatg 1gs5s3n lk7m5u qnly8t 1ykhfmn r1hwf5 7f6y8s',
  '18.2': '1s8ikta ybmfha 1ebq97y 3bo42p z8caou qxgqa6 pry85v 1oz00xr',
  '18.3': '1frdpkn 5nzre6 d9tqdr pykn20 1tq3u9a w0cv9i 1vm6nix ln8j19',
  '27.0': '1d3u12c 7d3fxl zwsv4c amlqxd o5cxox 4ztd8i 9e2yrd 11etanx',
  '27.1': '7wqt56 sxouy2 1ns2mmx 4chjcw tf6vq6 74xnsr 14ssqtk enkaoy',
  '27.2': 'emeav 9t3xsv auwdpt 28n1iu 6jvhwu 1kstr27 7akls6 lphe6u',
  '27.3': '5uboci 14mu3pg sja19b p25hhi 7egugo kpjyj5 1k10kua uub2gk',
  '30.0': '1ygn854 1rr2gdp 1av75ji 8uf9xf izyk6v 1q3rzvf sga2h7 1xxb3ui',
  '30.1': '71zxs3 onxfaq 1x026wk 1k2aie3 1krxlz1 ghnteu 1hr8jmp 1yisc89',
  '30.2': '15bgxe6 5wxih8 udb450 17ayfcy 24jtri a1brl 1q0bewz gv7muw',
  '30.3': 'wd94zt 1meq1ze 10sr085 rufa7d f9w8uk 1442fwt 1pamu7y 5p7wiz',
  '33.0': '1erk6yq wziufe zfh7pv 1apgsrw 69dvj8 dzxzvj 1t2mfcn dafdu1',
  '33.1': 'hzuofp 1b9c6bc 1k0h96y sxrfhd yx6tl8 5wfnwi 10wmgbc dbvkoz',
  '33.2': 'lk2wha 1ascg5k ryiced whrq7s c8q5xw 9d2dux 1usnchq 1o30i5w',
  '33.3': 'w6r1vv 1k75vuz 1g9iuzq 1wbia63 o1vszr 1d0jlw1 1jooacw 6tle9g',
}
it.each([1, 3, 6, 9, 12, 15, 18, 27, 30, 33].flatMap((level) => [0, 1, 2, 3].map((part) => [level, part])))('level %i with a quarter of all friends (%i) goes as before', (level, part) => {
  const now = play(level, part)
  if (process.env.RECORD) appendFileSync(process.env.RECORD, `  '${level}.${part}': '${now}',\n`)
  else expect(now).toBe(before[`${level}.${part}`])
})
