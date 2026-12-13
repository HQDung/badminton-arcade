import type { Spot } from './fishing.hot'
import type { Stage } from './pond.hot'

export const tools = {
  bell: ['Bait Bell', 'Lure two fish out of the roots', 4000],
  lens: ['Reef Lens', 'Reveal fish behind coral', 5000],
  float: ['Glow Float', 'Light up your next two casts', 2],
  pin: ['Current Pin', 'Stop the current', 4000],
  knot: ['Lucky Knot', 'Save one broken streak', 1],
  orb: ['Thaw Orb', 'Open the nearest ice gate', 6000],
  sinker: ['Sinker', 'Cast 30% faster once', 1],
  pearl: ['Echo Pearl', 'Clear false reflections', 5000],
  key: ['Rust Key', 'Open the nearest chest', 0],
  flag: ['Wind Flag', 'See two landing forecasts', 2],
} as const

export type Tool = keyof typeof tools
export type Coast = {
  name: string
  spot: Spot
  pace: number
  tint: string
  color: string
  species: string
  lesson: string
  tool: Tool
  task: string
  uses: number
  challenge: 'combo' | 'perfect' | 'fish'
  target: number
  hint: string
  boss: string
  pulls: number
  tell: string
  rhythm: NonNullable<Stage['rhythm']>
}

export const coasts: Coast[] = [
  { name: 'Mangrove Creek', spot: 'pond', pace: 0.94, tint: '#74ab4038', color: '#e3ad64',
    species: 'Mudskipper', lesson: 'Hook them while they rest between hops.', tool: 'bell', task: 'Lure fish', uses: 2,
    challenge: 'combo', target: 4, hint: 'Aim through gaps in the roots.',
    boss: 'Mud King', pulls: 3, tell: 'Pull at rest. Release for the dash.', rhythm: [2290, 870, 1850, 470] },
  { name: 'Coral Steps', spot: 'sea', pace: 1.06, tint: '#ff825335', color: '#ff8247',
    species: 'Clownfish', lesson: 'Watch for lane changes behind the coral.', tool: 'lens', task: 'Lens catches', uses: 2,
    challenge: 'perfect', target: 3, hint: 'Cast on green as they leave the reef.',
    boss: 'Crown Wrasse', pulls: 3, tell: 'Pull as the crown surfaces.', rhythm: [1970, 590, 2370, 910] },
  { name: 'Jelly Cove', spot: 'night', pace: 0.92, tint: '#a45dff48', color: '#f5a4ff',
    species: 'Jellyfish', lesson: 'Touch glowing halos to take photos.', tool: 'float', task: 'Lit photos', uses: 2,
    challenge: 'combo', target: 4, hint: 'Photograph four glowing bells in a row.',
    boss: 'Moon Jelly', pulls: 3, tell: 'Hold as the bell expands.', rhythm: [2220, 740, 2040, 610] },
  { name: 'Kelp Forest', spot: 'river', pace: 0.92, tint: '#18a96548', color: '#ffdf54',
    species: 'Seahorse', lesson: 'Follow the kelp as the current turns.', tool: 'pin', task: 'Still catches', uses: 2,
    challenge: 'perfect', target: 3, hint: 'Watch the current. Cast on green.',
    boss: 'Leaf Dragon', pulls: 4, tell: 'The flow reverses after each pull.', rhythm: [2110, 740, 1790, 420] },
  { name: 'Rain Canal', spot: 'river', pace: 1, tint: '#38518158', color: '#90afd9',
    species: 'Catfish', lesson: 'Lightning signals a burst of speed.', tool: 'knot', task: 'Knot streak', uses: 4,
    challenge: 'fish', target: 5, hint: 'Lead the catfish after each flash.',
    boss: 'Thunder Catfish', pulls: 4, tell: 'Bright whiskers warn of a dash.', rhythm: [1880, 480, 2310, 860] },
  { name: 'Ice Inlet', spot: 'sea', pace: 1.12, tint: '#aaefff47', color: '#b1edff',
    species: 'Cod', lesson: 'Cod turn at the ice edges.', tool: 'orb', task: 'Open ice gates', uses: 2,
    challenge: 'combo', target: 4, hint: 'Thread casts between the ice gates.',
    boss: 'Glacier Halibut', pulls: 4, tell: 'Pull when the dorsal fin rises.', rhythm: [2380, 950, 1930, 550] },
  { name: 'Steam Springs', spot: 'pond', pace: 1.15, tint: '#fb582946', color: '#ff6749',
    species: 'Red Shrimp', lesson: 'Watch the bubbles lift the shrimp.', tool: 'sinker', task: 'Fast catches', uses: 2,
    challenge: 'perfect', target: 3, hint: 'Time green casts near the top of a jump.',
    boss: 'Ember Lobster', pulls: 4, tell: 'Pull after two tail flicks.', rhythm: [2090, 640, 2340, 840] },
  { name: 'Mirror Lake', spot: 'pond', pace: 1.13, tint: '#978fff45', color: '#fc96b6',
    species: 'Discus', lesson: 'Only real fish have shadows.', tool: 'pearl', task: 'Pearl catches', uses: 3,
    challenge: 'combo', target: 4, hint: 'Avoid pale reflections without shadows.',
    boss: 'Twin Carp', pulls: 4, tell: 'Follow the fin with a shadow.', rhythm: [1830, 420, 2180, 770] },
  { name: 'Shipwreck Sound', spot: 'night', pace: 1.1, tint: '#bb6b3948', color: '#f49054',
    species: 'Hermit Crab', lesson: 'Hook the crab when its claws emerge.', tool: 'key', task: 'Unlock chests', uses: 2,
    challenge: 'perfect', target: 3, hint: 'Avoid scrap. Wait for the green ring.',
    boss: 'Anchor Crab', pulls: 4, tell: 'Release as the pincers close.', rhythm: [2190, 750, 1770, 400] },
  { name: 'Wind Strait', spot: 'sea', pace: 1.12, tint: '#b9ffd333', color: '#7cdffa',
    species: 'Flying Fish', lesson: 'Catch them as they splash down.', tool: 'flag', task: 'Forecast catches', uses: 2,
    challenge: 'combo', target: 5, hint: 'Lead the landing in a crosswind.',
    boss: 'Sailfin', pulls: 4, tell: 'Pull on landing. Let go as it glides.', rhythm: [1920, 520, 2220, 830] },
  { name: 'Midnight Trench', spot: 'night', pace: 1.07, tint: '#08093277', color: '#64ffd1',
    species: 'Lanternfish', lesson: 'Watch for a double flash in the dark.', tool: 'float', task: 'Deep catches', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Find the green ring between jellyfish.',
    boss: 'Lantern Maw', pulls: 4, tell: 'Ignore the single flash. Pull after two.', rhythm: [2350, 790, 2080, 510] },
  { name: 'Aurora Shelf', spot: 'river', pace: 1.02, tint: '#43ffac45', color: '#ff9079',
    species: 'Salmon', lesson: 'Lead the salmon swimming upstream.', tool: 'pin', task: 'Still catches', uses: 3,
    challenge: 'combo', target: 5, hint: 'Watch for openings in the ice.',
    boss: 'Polar Sturgeon', pulls: 5, tell: 'Pull when the fin drops. Watch the turn.', rhythm: [2010, 590, 1850, 440] },
  { name: 'Starfall Isle', spot: 'night', pace: 1.15, tint: '#7037bc52', color: '#ffcb53',
    species: 'Meteor Fish', lesson: 'A bright trail signals acceleration.', tool: 'pearl', task: 'Clear Perfects', uses: 4,
    challenge: 'combo', target: 6, hint: 'Follow three waves of shifting current.',
    boss: 'Celestial Ray', pulls: 5, tell: 'Watch the dive, double flash and glide.', rhythm: [2290, 850, 1790, 390] },
]

export const voyageStages = coasts.flatMap((coast): Stage[] => {
  const { species, tool, task, challenge, target, boss, pulls, rhythm } = coast
  const chain = challenge === 'combo'
  const count = species === 'Meteor Fish' ? 4 : 3
  return [
    { coast, name: species, goal: species === 'Jellyfish' ? 'Take photos' : 'Catch ' + species, metric: 'fish', target: count, seconds: 42, tip: coast.lesson },
    { coast, name: tools[tool][0], goal: task, tool, metric: 'task', target: coast.uses, seconds: 50, tip: 'Hook + ' + tools[tool][0] + ' · ' + tools[tool][1] },
    { coast, name: species + (chain ? ' streak' : challenge === 'fish' ? ' rush' : ' precision'),
      goal: chain ? 'In a row' : challenge === 'fish' ? 'Catch ' + species : 'Perfect catches', metric: challenge, target, seconds: 50,
      hazard: species === 'Hermit Crab' ? 'tire' : undefined, tip: coast.hint },
    { coast, name: boss, goal: 'Land ' + boss, metric: 'boss', target: 1, seconds: 35 + pulls * 2,
      boss: 'grouper', pulls, rhythm, tip: coast.tell + ' ' + pulls + ' clean pulls.' },
  ]
})
