import { describe, expect, it } from 'vitest'
import { fighterOf, friends, type FighterId } from '../../../friends'
import { ways } from '../../../otherSide'
import { createGuard, pick, putDown, ring, type Level } from './guard'
import { stepGuard } from './guard.hot'

const level: Level = { id: 1, map: 1, ways: [0], light: 1000, gap: 0.4, lotus: 6, rushes: 1, crowd: { size: 10, tough: 2, bucket: 2, big: 1 } }
const creatures = friends.filter(({ kind }) => kind !== 'plant').map(({ id }) => fighterOf(id))

/** One creature beside the way: how far from its spot it went, whether anyone stood still, and where it is kept. */
function watch(id: FighterId) {
  const g = createGuard(level, [{ id, hearts: 3, lent: false }], 3), at = ways[0][2]
  pick(g, id)
  for (let r = 1.2; r < 8 && !putDown(g, at.x + r, at.z, 0); r += 0.2);
  const post = g.posts.find((one) => one.on)!, home = { x: post.x, z: post.z }
  g.me.x = at.x + 30
  ring(g)
  let roamed = 0, stood = false
  for (let t = 0; t < 600 && g.phase === 'wave'; t++) {
    for (const place of g.areas) place.hold = g.tough
    stepGuard(g, 0.05)
    roamed = Math.max(roamed, Math.hypot(post.x - home.x, post.z - home.z))
    stood ||= g.foes.some((foe) => foe.on && foe.still > 0)
  }
  return { roamed, stood, kept: { x: post.hx, z: post.hz }, home }
}

describe('creatures move to fight', () => {
  const seen = Object.fromEntries(creatures.map((id) => [id, watch(id)]))

  it('leaves its spot for the fight, all but those that look after others from where they are', () => {
    const stay = ['animal:huou', 'animal:dadieu', 'animal:heovoi', 'animal:cay', 'animal:cuu', 'animal:saola', 'animal:vooc', 'animal:tete', 'animal:lacda', 'animal:trau', 'animal:cong', 'animal:ruabien', 'animal:haicau', 'animal:okapi',
      'ghost:dinh', 'ghost:nhai', 'ghost:luoi', 'ghost:den', 'ghost:chuong', 'ghost:giay', 'ghost:bong', 'ghost:em', 'ghost:nhang', 'ghost:thay', 'ghost:do']
    expect(creatures.filter((id) => !stay.includes(id) && seen[id].roamed < 1)).toEqual([])
  })

  it('leaves only the sheep and the hiding child to hold zombies still', () => {
    expect(creatures.filter((id) => seen[id].stood)).toEqual(['animal:cuu', 'ghost:em'])
  })

  it('is still kept at the spot it was given', () => {
    for (const id of creatures) expect([seen[id].kept.x, seen[id].kept.z], id).toEqual([seen[id].home.x, seen[id].home.z])
  })
})
