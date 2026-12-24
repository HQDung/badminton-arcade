import type { Spot } from '../../gameplay/fishing.hot'
import type { Stage } from '../pond/pond.hot'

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
  habitat?: 'bamboo' | 'moon' | 'wreck' | 'crystal' | 'storm' | 'reef' | 'abyss' | 'sunset' | 'volcanic' | 'clockwork' | 'mirage' | 'maelstrom' | 'starlight'
  rehook?: boolean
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
    boss: 'Mud King', rehook: true, pulls: 3, tell: 'Tap it when it returns.', rhythm: [2290, 870, 1850, 470] },
  { name: 'Coral Steps', spot: 'sea', pace: 1.06, tint: '#ff825335', color: '#ff8247',
    species: 'Clownfish', lesson: 'Watch for lane changes behind the coral.', tool: 'lens', task: 'Lens catches', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Cast on green as they leave the reef.',
    boss: 'Crown Wrasse', pulls: 3, tell: 'Fill each pull to crack the armor.', rhythm: [1970, 590, 2370, 910] },
  { name: 'Jelly Cove', spot: 'night', pace: 0.92, tint: '#a45dff48', color: '#f5a4ff',
    species: 'Jellyfish', lesson: 'Tap to photograph jellyfish without a minus sign.', tool: 'float', task: 'Lit photos', uses: 4,
    challenge: 'combo', target: 4, hint: 'Photograph four in a row. Avoid the minus sign.',
    boss: 'Moon Jelly', pulls: 3, tell: 'Stay off red until the shock ends.', rhythm: [2220, 740, 2040, 610] },
  { name: 'Kelp Forest', spot: 'river', pace: 0.92, tint: '#18a96548', color: '#ffdf54',
    species: 'Seahorse', lesson: 'Follow the kelp as the current turns.', tool: 'pin', task: 'Still catches', uses: 4,
    challenge: 'perfect', target: 4, hint: 'Green on seahorses only. Avoid striped fish.',
    boss: 'Leaf Dragon', pulls: 4, tell: 'Watch for short pulls after the turn.', rhythm: [2110, 740, 1790, 420] },
  { name: 'Rain Canal', spot: 'river', pace: 1, tint: '#38518158', color: '#90afd9',
    species: 'Catfish', lesson: 'Lightning signals a burst of speed.', tool: 'knot', task: 'Knot streak', uses: 4,
    challenge: 'fish', target: 7, hint: 'Lead the catfish after each flash.',
    boss: 'Thunder Catfish', pulls: 4, tell: 'Lightning starts a burst of quick pulls.', rhythm: [1880, 480, 2310, 860] },
  { name: 'Ice Inlet', spot: 'sea', pace: 1.12, tint: '#aaefff47', color: '#b1edff',
    species: 'Cod', lesson: 'Cod turn at the ice edges.', tool: 'orb', task: 'Open ice gates', uses: 2,
    challenge: 'combo', target: 4, hint: 'Thread casts between the ice gates.',
    boss: 'Glacier Halibut', pulls: 4, tell: 'Hold without gaps to break the ice.', rhythm: [2380, 950, 1930, 550] },
  { name: 'Steam Springs', spot: 'pond', pace: 1.15, tint: '#fb582946', color: '#ff6749',
    species: 'Red Shrimp', lesson: 'Watch the bubbles lift the shrimp.', tool: 'sinker', task: 'Fast catches', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Time green casts near the top of a jump.',
    boss: 'Ember Lobster', pulls: 4, tell: 'At full heat, release faster to cool down.', rhythm: [2090, 640, 2340, 840] },
  { name: 'Mirror Lake', spot: 'pond', pace: 1.13, tint: '#978fff45', color: '#fc96b6',
    species: 'Discus', lesson: 'Only real fish have shadows.', tool: 'pearl', task: 'Pearl catches', uses: 3,
    challenge: 'combo', target: 4, hint: 'Avoid pale reflections without shadows.',
    boss: 'Twin Carp', rehook: true, pulls: 4, tell: 'Tap the glowing twin.', rhythm: [1830, 420, 2180, 770] },
  { name: 'Shipwreck Sound', spot: 'night', pace: 1.1, tint: '#bb6b3948', color: '#f49054',
    species: 'Hermit Crab', lesson: 'Hook the crab when its claws emerge.', tool: 'key', task: 'Unlock chests', uses: 2,
    challenge: 'perfect', target: 4, hint: 'Avoid scrap. Wait for the green ring.',
    boss: 'Anchor Crab', pulls: 4, tell: 'A late release costs a clean pull.', rhythm: [2190, 750, 1770, 400] },
  { name: 'Wind Strait', spot: 'sea', pace: 1.12, tint: '#b9ffd333', color: '#7cdffa',
    species: 'Flying Fish', lesson: 'Catch them as they splash down.', tool: 'flag', task: 'Forecast catches', uses: 4,
    challenge: 'combo', target: 4, hint: 'Lead the landing in a crosswind.',
    boss: 'Sailfin', rehook: true, pulls: 4, tell: 'Tap at splashdown.', rhythm: [1920, 520, 2220, 830] },
  { name: 'Midnight Trench', spot: 'night', pace: 1.07, tint: '#08093277', color: '#64ffd1',
    species: 'Lanternfish', lesson: 'Watch for a double flash in the dark.', tool: 'float', task: 'Deep catches', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Find the green ring between jellyfish.',
    boss: 'Lantern Maw', pulls: 4, tell: 'Cast after the double flash.', rhythm: [2350, 790, 2080, 510] },
  { name: 'Aurora Shelf', spot: 'river', pace: 1.02, tint: '#43ffac45', color: '#ff9079',
    species: 'Salmon', lesson: 'Lead the salmon swimming upstream.', tool: 'pin', task: 'Still catches', uses: 4,
    challenge: 'combo', target: 4, hint: 'Watch for openings in the ice.',
    boss: 'Polar Sturgeon', pulls: 5, tell: 'Keep holding against the current.', rhythm: [2010, 590, 1850, 440] },
  { name: 'Starfall Isle', spot: 'night', pace: 1.15, tint: '#7037bc52', color: '#ffcb53',
    species: 'Meteor Fish', lesson: 'A bright trail signals acceleration.', tool: 'pearl', task: 'Clear Perfects', uses: 3,
    challenge: 'combo', target: 5, hint: 'Follow three waves of shifting current.',
    boss: 'Celestial Ray', rehook: true, pulls: 5, tell: 'Break armor, tap the ray, then pull fast.', rhythm: [2290, 850, 1790, 390] },
  { name: 'Bamboo Marsh', habitat: 'bamboo', spot: 'pond', pace: 0.93, tint: '#648b2c50', color: '#bcf257',
    species: 'Reed Barb', lesson: 'Cast in the gap between the reeds.', tool: 'bell', task: 'Catch lured fish', uses: 3,
    challenge: 'combo', target: 5, hint: 'Wait for a clear lane. Misses reset the streak.',
    boss: 'Bamboo Catfish', pulls: 5, tell: 'Bent reeds signal a short pull.', rhythm: [2520, 940, 1780, 370] },
  { name: 'Moonlit Lake', habitat: 'moon', spot: 'night', pace: 0.98, tint: '#53339663', color: '#c698fc',
    species: 'Moondrop', lesson: 'Aim at the brighter twin.', tool: 'pearl', task: 'Clear Perfects', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Follow the bright fish. Cast on green.',
    boss: 'Lunar Koi', pulls: 5, rehook: true, tell: 'Tap the koi under the crescent.', rhythm: [2370, 790, 2020, 620] },
  { name: 'Shipwreck Cove', habitat: 'wreck', spot: 'sea', pace: 1.02, tint: '#79513e59', color: '#e18c53',
    species: 'Rust Snapper', lesson: 'Catch snappers between dives.', tool: 'key', task: 'Unlock chests', uses: 2,
    challenge: 'fish', target: 7, hint: 'Skip the diving fish. Avoid the bomb.',
    boss: 'Wreck Guardian', pulls: 5, tell: 'Break two plates, then follow the quick pulls.', rhythm: [2450, 960, 1950, 540] },
  { name: 'Crystal Cavern', habitat: 'crystal', spot: 'night', pace: 1, tint: '#4eb3ed42', color: '#79ecff',
    species: 'Prism Dart', lesson: 'Watch for turns at the crystal walls.', tool: 'orb', task: 'Open ice gates', uses: 2,
    challenge: 'perfect', target: 4, hint: 'Wait for green in the open channel.',
    boss: 'Crystal Eel', pulls: 5, tell: 'Hold through the long third pull.', rhythm: [2090, 670, 1850, 470] },
  { name: 'Storm Coast', habitat: 'storm', spot: 'river', pace: 1.04, tint: '#284e7f65', color: '#6fbaff',
    species: 'Gale Mackerel', lesson: 'Lightning warns of a current change.', tool: 'pin', task: 'Still catches', uses: 4,
    challenge: 'combo', target: 5, hint: 'Follow the current arrows.',
    boss: 'Thunder Marlin', pulls: 5, tell: 'Lightning warns of two quick pulls.', rhythm: [2190, 610, 2440, 840] },
  { name: 'Coral Kingdom', habitat: 'reef', spot: 'sea', pace: 0.92, tint: '#ff7a693d', color: '#ff89c9',
    species: 'Fan Butterfly', lesson: 'Catch fish between the dotted lines.', tool: 'lens', task: 'Lens catches', uses: 4,
    challenge: 'perfect', target: 4, hint: 'Time the green ring after each turn.',
    boss: 'Coral Emperor', pulls: 5, rehook: true, tell: 'Tap it across the reef.', rhythm: [2450, 880, 1880, 450] },
  { name: 'Abyssal Trench', habitat: 'abyss', spot: 'night', pace: 0.9, tint: '#05062895', color: '#70ffd9',
    species: 'Glow Squid', lesson: 'Hook the squid when the minus sign disappears.', tool: 'float', task: 'Lit catches', uses: 4,
    challenge: 'combo', target: 4, hint: 'Wait for the minus sign to disappear.',
    boss: 'Abyss Kraken', pulls: 5, tell: 'Hook after the double flash.', rhythm: [2340, 830, 2210, 520] },
  { name: 'Sunset Horizon', habitat: 'sunset', spot: 'sea', pace: 0.88, tint: '#ff954434', color: '#ffc243',
    species: 'Sun Skipper', lesson: 'Watch the rise and fall of each leap.', tool: 'sinker', task: 'Fast catches', uses: 3,
    challenge: 'perfect', target: 5, hint: 'Cast on green through the last swell.',
    boss: 'Golden Leviathan', pulls: 6, rehook: true, tell: 'Break armor and tap at the golden wave.', rhythm: [2540, 930, 1990, 540] },
  { name: 'Volcanic Vent', habitat: 'volcanic', spot: 'night', pace: 0.84, tint: '#45395244', color: '#df8665',
    species: 'Cinder Goby', lesson: 'Steady casts through rising thermal vents.', tool: 'float', task: 'Lit catches', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Cast on green between vent surges.',
    boss: 'Magma Coelacanth', pulls: 5, tell: 'Watch the valve past 60% and release on red to vent heat.', rhythm: [2460, 880, 1960, 520] },
  { name: 'Sunken Clockwork', habitat: 'clockwork', spot: 'sea', pace: 0.88, tint: '#23535b40', color: '#dfbe8d',
    species: 'Brass Boxfish', lesson: 'Lead the boxfish across the tidal current.', tool: 'pin', task: 'Still catches', uses: 4,
    challenge: 'combo', target: 5, hint: 'Pin the current and keep a clean streak.',
    boss: 'Chrono Nautilus', pulls: 4, tell: 'Read the silver gear tooth for long and short beats.', rhythm: [2420, 900, 1980, 560] },
  { name: 'Mirage Atoll', habitat: 'mirage', spot: 'sea', pace: 0.9, tint: '#34668440', color: '#f7ccba',
    species: 'Veil Bannerfish', lesson: 'Aim cleanly through rosy atoll glare.', tool: 'pearl', task: 'Clear Perfects', uses: 3,
    challenge: 'perfect', target: 4, hint: 'Time green casts as the bannerfish glides.',
    boss: 'Phantom Manta', pulls: 5, rehook: true, tell: 'Follow the solid diamond ray ◆, not the dashed mirage ◇.', rhythm: [2440, 860, 1980, 500] },
  { name: 'Maelstrom Eye', habitat: 'maelstrom', spot: 'river', pace: 0.92, tint: '#29455e48', color: '#899ba8',
    species: 'Scissor Gar', lesson: 'Lead the swift gar across storm channels.', tool: 'flag', task: 'Forecast catches', uses: 4,
    challenge: 'combo', target: 5, hint: 'Keep a steady five-catch streak in the eye.',
    boss: 'Tempest Leviathan', pulls: 4, rehook: true, tell: 'Crack armor, tap the calm eye, then brace for raised sails.', rhythm: [2480, 890, 2040, 560] },
  { name: 'Starlight Sanctuary', habitat: 'starlight', spot: 'night', pace: 0.94, tint: '#342a5948', color: '#c498ff',
    species: 'Halo Grunt', lesson: 'Track the purple shoal under vertical starlight.', tool: 'lens', task: 'Lens catches', uses: 4,
    challenge: 'perfect', target: 5, hint: 'Wait for the green centre chevron on each glide.',
    boss: 'Astral Kraken', pulls: 6, rehook: true, tell: 'Shatter three plates, spot ◆ real, then survive the fanned frenzy.', rhythm: [2520, 910, 1970, 510] },
]

export const voyageStages = coasts.flatMap((coast, index): Stage[] => {
  const { species, tool, task, challenge, target, boss, pulls, rhythm } = coast
  const chain = challenge === 'combo'
  const tier = Math.floor(index / 3)
  const count = species === 'Flying Fish' || species === 'Rust Snapper' || species === 'Glow Squid' || species === 'Fan Butterfly' ? 6 :
    species === 'Hermit Crab' ? 4 : coast.habitat ? 8 : species === 'Jellyfish' ? 6 : 4 + tier
  const hazard = tier >= 2 ? 'bomb' : 'can'
  const pin = species === 'Seahorse'
  const unlock = tool === 'orb' || tool === 'key'
  const levels: Stage[] = [
    { coast, name: species, goal: species === 'Jellyfish' ? 'Take photos' : 'Catch ' + species, metric: 'fish', target: count,
      seconds: species === 'Flying Fish' || species === 'Lanternfish' || species === 'Salmon' || species === 'Meteor Fish' || species === 'Reed Barb' ? 40 + tier : coast.habitat ? 42 : 31 + tier, hazard, tip: coast.lesson },
    { coast, name: tools[tool][0], goal: task, tool, metric: 'task', target: coast.uses, seconds: (tool === 'key' || tool === 'orb') && !coast.habitat ? 24 : unlock ? 20 : 28 + tier * 2,
      hazard: unlock ? 'bomb' : tier ? 'can' : 'tire', tip: pin ? '4 catches in still water. Only 3 pins.' : 'Hook + ' + tools[tool][0] + ' · ' + tools[tool][1] },
    { coast, name: species + (chain ? ' streak' : challenge === 'fish' ? ' rush' : ' precision'),
      goal: chain ? 'In a row' : challenge === 'fish' ? 'Catch ' + species : 'Perfect catches', metric: challenge,
      target, seconds: species === 'Flying Fish' ? 55 : chain ? 48 : (species === 'Clownfish' || species === 'Seahorse' || species === 'Prism Dart' ? 28 : species === 'Hermit Crab' || species === 'Lanternfish' || species === 'Fan Butterfly' ? 29 : species === 'Red Shrimp' ? 35 : species === 'Sun Skipper' ? 33 : 37),
      hazard: species === 'Hermit Crab' ? 'tire' : 'bomb', tip: coast.hint },
    { coast, name: boss, goal: 'Land ' + boss, metric: 'boss', target: 1, seconds: (coast.habitat ? (boss === 'Bamboo Catfish' ? 33 : 32) : boss === 'Crown Wrasse' ? 27 : 25) + (coast.rehook ? 5 : 0),
      hazard: tier ? 'bomb' : 'tire', boss: 'grouper', pulls, rhythm, tip: coast.tell + ' ' + pulls + ' clean pulls.' },
  ]
  if (coast.habitat === 'wreck') {
    levels[1] = { ...levels[1], name: 'Chest rescue', goal: 'Rescue fish', seconds: 42,
      tip: 'Hook a key, then the marked fish. Rescue both fish.' }
    levels[2] = { ...levels[2], name: 'Surfacing pairs', goal: 'In order', metric: 'task', target: 4, seconds: 45,
      tip: 'Catch the marked fish in order. A missed fish returns.' }
  }
  if (species === 'Meteor Fish') levels[2] = { ...levels[2], name: 'Star relay', goal: 'Two streaks of 3',
    target: 6, tip: 'Catch three in a row twice. Your first set stays safe.' }
  if (species === 'Catfish') levels[2] = { ...levels[2], name: 'Flash catch', goal: 'After lightning',
    metric: 'task', target: 3, tip: 'Catch one fish per flash before the minus signs return.' }
  if (coast.habitat === 'bamboo') levels[2] = { ...levels[2], name: 'Cross the reeds', goal: 'Alternate sides',
    metric: 'task', target: 4, seconds: 50, tip: 'Start on either side. Switch sides after each catch.' }
  if (coast.habitat === 'moon') {
    levels[1] = { ...levels[1], name: 'Moon pairs', goal: 'Pairs', target: 2,
      tip: 'Hook a pearl. Catch two different fish before the light fades.' }
    levels[2] = { ...levels[2], name: 'Moon chase', goal: 'Moonlit fish', metric: 'task',
      tip: 'Follow the crescent. It moves to a new fish every four seconds.' }
  }
  if (coast.habitat === 'crystal') levels[1] = { ...levels[1], name: 'Through the ice', goal: 'Gate catches',
    seconds: 46, tip: 'Open a gate and catch a fish beyond it. Clear both sides.' }
  if (coast.habitat === 'storm') {
    levels[1] = { ...levels[1], name: 'Storm anchor', goal: 'Peak pins', target: 2,
      tip: 'Hook a glowing pin at peak flow, then catch a fish.' }
    levels[2] = { ...levels[2], name: 'Turn the tide', goal: 'Both currents', metric: 'task', target: 4, seconds: 38,
      tip: 'Catch two fish in each current direction.' }
  }
  if (coast.habitat === 'sunset') {
    levels[1] = { ...levels[1], name: 'Wave rider', goal: 'Wave catches', target: 4, seconds: 62,
      tip: 'Hook a sinker per cast. Catch two rising and two falling fish.' }
    levels[3] = { ...levels[3], seconds: 30 }
  }
  if (coast.habitat === 'volcanic') {
    levels[0] = { ...levels[0], target: 6, seconds: 44 }
    levels[1] = { ...levels[1], seconds: 34 }
    levels[2] = { ...levels[2], seconds: 34 }
    levels[3] = { ...levels[3], seconds: 32 }
  }
  if (coast.habitat === 'clockwork') {
    levels[1] = { ...levels[1], seconds: 34 }
    levels[2] = { ...levels[2], seconds: 46 }
    levels[3] = { ...levels[3], seconds: 32 }
  }
  if (coast.habitat === 'mirage') {
    levels[0] = { ...levels[0], target: 7, seconds: 44 }
    levels[1] = { ...levels[1], seconds: 35 }
    levels[2] = { ...levels[2], seconds: 34 }
    levels[3] = { ...levels[3], seconds: 35 }
  }
  if (coast.habitat === 'maelstrom') {
    levels[1] = { ...levels[1], seconds: 34 }
    levels[2] = { ...levels[2], seconds: 45 }
    levels[3] = { ...levels[3], seconds: 38 }
  }
  if (coast.habitat === 'starlight') {
    levels[0] = { ...levels[0], target: 7, seconds: 44 }
    levels[1] = { ...levels[1], seconds: 34 }
    levels[2] = { ...levels[2], seconds: 35 }
    levels[3] = { ...levels[3], seconds: 33 }
  }
  return levels
})
