// Typed UI copy for the Badminton Arcade client, one complete dictionary per
// locale. Pure data and small formatters: no Babylon, DOM or React imports, so
// the game rules and Vitest read the same strings the screens render.
//
// A screen renders one locale only: the player picks it in the game menu and
// the choice persists under localeStorageKey, like the other
// badminton-arcade.* settings. English is the default (AGENTS.md).
import type { AnimalId } from './safariKinds'
import type { Mode } from './controls'
import type { NpcId, PhoChoice, QuestStepId } from './cityGame'
import type { SplashStage } from './bootSplash'
import type { CityStop } from './walkmap'
import { catchPopupEn, endlessEn } from './games/sunset-catch/i18n/fishingSharedCopy.en'

export type Locale = 'en' | 'vi'
export type Side = 'left' | 'right'
export type Lane = 'left' | 'right' | 'center'
export type Tier = 0 | 1 | 2
export type Place = 1 | 2 | 3

export const locales: readonly Locale[] = ['en', 'vi']
export const defaultLocale: Locale = 'en'
export const localeStorageKey = 'badminton-arcade.locale'
export const localeNames: Record<Locale, string> = { en: 'English', vi: 'Tiếng Việt' }

// Anything but a stored Vietnamese choice falls back to English, so an old or
// hand-edited value never leaves the UI half translated.
export function readLocale(raw: string | null | undefined): Locale {
  return raw === 'vi' ? 'vi' : defaultLocale
}

// The dictionaries are written as literals for inference; Copy widens the
// literal strings (and formatter results) so the other locale is not pinned to
// the English wording.
type Widen<T> =
  T extends string ? string :
  T extends number ? number :
  T extends boolean ? boolean :
  T extends (...args: infer A) => infer R ? (...args: A) => Widen<R> :
  T extends readonly (infer U)[] ? readonly Widen<U>[] :
  T extends object ? { [K in keyof T]: Widen<T[K]> } :
  T

export type StopCopy = { label: string; pill: string; tagline: string }
export type NpcCopy = { name: string; lines: readonly [string, string]; action?: string; after?: string }
export type PhoCopy = { name: string; gossip: string }

const en = {
  catchPopup: catchPopupEn,
  brand: { name: 'BADMINTON', subtitle: 'ARCADE' },

  // --- Deferred screens (lazy chunks) --------------------------------------
  // A screen that cannot download shows this instead of blanking the game. It
  // is deliberately not the WebGL court message: nothing is wrong with the GPU.
  chunk: {
    failed: 'This part of the game did not load. Check your connection, then try again.',
    retry: 'Retry',
    dismiss: 'Back to the game',
  },

  // --- Beyond the door by the bridge ----------------------------------------
  friends: {
    title: 'Book of friends',
    count: (n: number, all: number) => `${n} of ${all} friends`,
    kinds: { plant: 'Plants', animal: 'Animals', ghost: 'Ghosts' },
    filters: { all: 'All', have: 'With you', missing: 'Missing' },
    filterAria: 'Filter the friends',
    none: 'Nobody here yet',
    unknown: 'Not a friend yet',
    way: 'Show the way',
    hearts: (n: number) => `${n} of 3 hearts`,
    homes: { park: 'The park', cemetery: 'The cemetery', savan: 'Grassland', hoa: 'Flower field', samac: 'Desert', dam: 'Swamp', rung: 'Jungle', dem: 'Night forest', tuyet: 'Snow mountain', bien: 'Seashore', lua: 'Volcano' },
    shake: 'Come close and touch it to shake it.',
    water: 'Fetch water at the pump and pour it.',
    wait: 'Finish any game, then come back.',
    please: { duaHau: 'Turn it so both sides get the sun.', ot: 'Ask Bin to fly his kite low and fan it.', sauRieng: 'Stay by it for 5 seconds, smell and all.', chuoi: 'Prop up its heavy bunch.', chomChom: 'Smooth its tangled hair.', sen: 'Scoop the fallen leaves from around it.' },
  },
  park: {
    shake: 'Shake it',
    water: 'Water it',
    pump: 'Fetch water',
    please: { duaHau: 'Turn to the sun', ot: 'Fan it', sauRieng: 'Keep it company', chuoi: 'Prop it up', chomChom: 'Smooth it down', sen: 'Scoop up leaves' },
  },
  door: {
    next: 'Carry on',
    park: 'To the park',
    retry: 'Try again',
    flood: 'Zombies flood into the city',
    skip: 'Skip',
    help: 'Throw fruit at bitten people and animals to make them well again',
    cure: 'Go and help',
    throwAt: 'Throw',
    level: (n: number) => `Level ${n}`,
    locked: 'not open yet',
    stars: (n: number) => n === 1 ? '1 star out of 3' : `${n} stars out of 3`,
    lamps: (n: number) => n === 1 ? '1 lamp still lit' : `${n} lamps still lit`,
    light: (n: number) => `Light: ${n}`,
    seed: (name: string, cost: number) => `Place ${name}, ${cost} light`,
  },
  // Guarding the house in the other world. Read out; hardly any of it is on screen.
  house: {
    acts: { ring: 'Ring the bell', swing: 'Swing', put: 'Put down', lift: 'Pick up', table: 'Pick a level', book: 'Book of friends' },
    actions: 'What you can do here',
    drop: 'Put away',
    start: 'Start',
    friends: 'Friends',
    levels: 'Levels',
    close: 'Close',
    wave: (n: number, of: number) => `Wave ${n} of ${of}`,
    power: (n: number) => `Strength: ${n}`,
    map: 'Map of the house',
    zombie: 'Zombie',
    left: (n: number) => `${n} zombies left`,
    metres: (m: string) => `${m} m`,
    seconds: (s: string) => `${s} s`,
    reach: (m: string) => `Reaches ${m} metres`,
    rest: (s: string) => `Ready again after ${s} seconds`,
    places: { gate: 'Gate', bell: 'Bell', front: 'Front garden', west: 'Bedroom garden', east: 'Dining garden', hall: 'Hall', left: 'Bedroom', right: 'Dining room' },
    taken: (name: string) => `${name}, taken`,
    city: 'City',
    home: 'House',
  },

  // --- Boot splash ----------------------------------------------------------
  // The screen that holds the first paint while the 3D world builds up: a
  // poster slideshow, the label of the step that is running, and one tip.
  splash: {
    loadingLabel: 'LOADING',
    stage: { chunk: 'Downloading the city', warm: 'Setting the court' } as Record<SplashStage, string>,
    slides: {
      plaza: { kicker: 'PLAZA', title: 'Bình Minh at night' },
      pier: { kicker: 'SUNSET CATCH', title: 'Harbor Pier' },
      skyline: { kicker: 'SKYLINE DUEL', title: 'Tower race' },
      court: { kicker: 'SHIP COURT', title: 'Fire Smash' },
    },
    tipLabel: 'TIP',
    hints: [
      'Three perfect hits in a row load the Fire Smash.',
      'Swipe left or right to change lanes.',
      'Tap when the ring lights up.',
      'Walk the streets, meet the neighbours and fill the Stamp Book.',
    ],
  },

  lane: { left: 'left', right: 'right', center: 'center' } as Record<Lane, string>,
  side: { left: 'left', right: 'right' } as Record<Side, string>,

  // --- Shot review (miss replay, shot practice) ----------------------------
  review: {
    reason: {
      position: 'Out of position',
      early: 'Tapped too early',
      late: 'Tapped too late',
      untouched: 'No tap',
    } as Record<'position' | 'early' | 'late' | 'untouched', string>,
    tip: {
      position: 'Swipe left or right to get into the right lane.',
      early: 'Wait for the ring next to your racket to light up.',
      late: 'Tap sooner, as soon as the ring lights up.',
      untouched: 'When the ring lights up, tap on the side you want to aim at.',
    } as Record<'position' | 'early' | 'late' | 'untouched', string>,
    missReplay: 'Miss replay',
    openCornerWinner: 'Open-corner winner',
    replayLine: (rate: number, rally: number, shot: number) => `×${rate} · Rally ${rally}, shot ${shot}`,
    idealTap: 'Ideal tap',
    actualTap: 'Actual tap',
    noTap: 'No tap',
    onTime: 'On time',
    earlyBy: (ms: number) => `Early by ${ms} ms`,
    lateBy: (ms: number) => `Late by ${ms} ms`,
  },

  // --- Match HUD -----------------------------------------------------------
  hud: {
    matchAria: '1v1 match status',
    ping: 'PING',
    opponent: 'OPPONENT',
    online: 'Online',
    disconnected: 'Disconnected',
    points: 'POINTS',
    streak: 'STREAK',
    arenaStreak: 'Streak',
    lives: 'LIVES',
    pointsAria: (points: number) => `Points: ${points}`,
    streakAria: (streak: number) => `Current streak: ${streak}`,
    livesAria: (left: number, max: number) => `Lives remaining: ${left} of ${max}`,
    tierAria: (label: string) => `Difficulty tier ${label}`,
    tierTip: (tier: Tier) => tier === 2 ? 'Tighter timing window at ×10 streak'
      : tier === 1 ? 'Points doubled from ×5 streak' : 'Reach ×5 to double points',
    streakGoal: (progress: number, target: number) => `Streak goal · ${progress}/${target}`,
    challenge: (progress: number, target: number) => `Kiki challenge · ${progress}/${target}`,
    chargeAria: (charge: number) => `Fire Smash charge: ${charge} out of 3`,
    arenaAria: (lobby: boolean) => lobby ? '3D badminton club' : '3D badminton court',
    receive: 'Swipe or use the left and right arrow keys to change lanes. Tap left or right to hit to that corner.',
    receivePvp: 'You move into position automatically. When the ring lights up, tap left or right to aim there.',
    hit: 'Hit',
    hitLeft: 'Hit to the left corner',
    hitRight: 'Hit to the right corner',
    status: {
      runOver: 'Run over!',
      newHighScore: 'New high score!',
      points: (points: number) => `${points} points.`,
      newStreakRecord: 'New streak record!',
      bruno: 'Bruno unlocked.',
    },
  },

  // --- Coach cues on the court ---------------------------------------------
  cue: {
    tap: 'TAP!',
    tapToHit: 'TAP TO HIT!',
    inPosition: 'IN POSITION',
    ring: 'Tap when the ring lights up',
    swipe: 'SWIPE',
    drag: 'DRAG',
    backToCenter: 'BACK TO CENTER',
    left: (verb: string) => `${verb} LEFT`,
    right: (verb: string) => `${verb} RIGHT`,
    aimCorner: (side: Side) => `Aim ${side} · Perfect earns bonus points`,
  },

  // --- Rally notices, run goals and highlights -----------------------------
  rally: {
    drive: (lane: string) => `Fast drive! · ${lane}`,
    drop: (rival: string) => `${rival} plays a drop shot!`,
    cross: (rival: string, lane: string) => `${rival} plays crosscourt · ${lane}`,
    lift: (rival: string) => `${rival} plays deep!`,
    fireSmash: (gain: number) => `FIRE SMASH! +${gain}`,
    clutch: (gain: number) => `Clutch save! +${gain}`,
    openCorner: (gain: number) => `Perfect · Open corner +${gain}`,
    perfect: (gain: number) => `Perfect · +${gain}`,
    shortReturn: (gain: number) => `Good · Short return +${gain}`,
    good: (gain: number) => `Good · +${gain}`,
    livesLeft: (reason: string, lives: number) => `${reason} · ${lives} ${lives === 1 ? 'life' : 'lives'} left`,
    rivalWins: (reason: string, rival: string) => `${reason} · ${rival} wins the run`,
    runOver: (rival: string) => `Run over · ${rival} wins`,
    tier: { 0: 'Warm-up', 1: 'Flow', 2: 'Pressure' } as Record<Tier, string>,
    cornersGoal: 'Land 3 open-corner winners',
    chainGoal: (target: number) => `Build a ×${target} streak`,
    fireGoal: 'Unleash a Fire Smash',
    fireHighlight: (points?: number) => `Fire Smash${points !== undefined ? ` · +${points}` : ''}`,
    fireCountHighlight: (count: number) => `Fire Smash ×${count}`,
    cornerHighlight: (side: Side | undefined, points?: number) =>
      `${side === 'left' ? 'Left' : 'Right'} corner winner${points !== undefined ? ` · +${points}` : ''}`,
    clutchHighlight: 'Last-second save',
  },

  // --- Results -------------------------------------------------------------
  result: {
    win: 'You win!',
    lose: 'You lose!',
    streakLine: (streak: number) => `×${streak} rally streak`,
    disconnect: (won: boolean) => won ? 'Your opponent left or lost connection.' : 'You lost connection.',
    missQuality: (opponent: boolean, quality: string) =>
      `${opponent ? 'Your opponent' : 'You'} ${quality === 'early' ? 'hit too early.'
        : quality === 'late' ? 'hit too late.' : 'missed the shuttle.'}`,
    rematch: 'Rematch',
    waitingOpponent: 'Waiting for your opponent…',
    backToLobby: 'Back to Lobby',
    newHighScore: 'New high score!',
    runOver: 'Run over!',
    points: 'points',
    highScore: (best: number) => `High score ${best}`,
    newBadge: 'New',
    runHighlight: (highlight: string) => `Run highlight · ${highlight}`,
    newStreakRecord: 'New streak record!',
    bestStreak: 'Best streak',
    returns: 'Returns',
    perfect: 'Perfect',
    goalReached: (next: number) => `Goal reached · Next: ×${next} streak`,
    goalShort: (target: number, short: number) => `Streak goal ×${target} · ${short} short`,
    challengeLine: (done: boolean, progress: number, target: number) =>
      `Kiki challenge · ${done ? 'Completed' : 'Not completed'} · ${progress}/${target} streak`,
    runGoals: 'Run goals',
    goalTitle: (label: string, progress: number, target: number) => `${label}: ${progress}/${target}`,
    goalAria: (label: string, done: boolean, progress: number, target: number) =>
      `${label}: ${done ? 'completed' : 'in progress'}, ${progress} of ${target}`,
    brunoUnlocked: 'BRUNO UNLOCKED · pick him in the court menu',
    miss: 'Miss: ',
    retryChallenge: 'Retry Challenge',
    playAgain: 'Play Again',
    backToDeck: 'Back to Deck',
    backToClub: 'Back to Club',
    loadFailed: "The 3D court couldn't load. Check that WebGL is enabled, then reload the page.",
    matchTitle: 'Match result',
    runTitle: 'Run result',
    courtTitle: 'Court',
    close: 'Close result',
    feedback: {
      perfect: 'Perfect!',
      good: 'Good hit!',
    },
  },

  // --- Court menu ----------------------------------------------------------
  menu: {
    aria: 'Choose a game mode',
    title: 'Enter the Court',
    playKiki: 'Play Kiki',
    challenge: (target: number) => `Kiki Challenge · ×${target} streak`,
    playBruno: 'Bruno',
    unlock: (streak: number, score: number) => `×${streak} or ${score} pts`,
    unlockBest: (streak: number, score: number) => `Best ×${streak} · ${score} pts`,
    playPvp: 'Court 1v1',
    back: 'Back',
    enterCourt: 'Enter Court',
    enterShipCourt: 'Enter Ship Court',
    tabs: { play: 'Play', city: 'Map', arcade: 'Arcade', settings: 'Settings' },
    tabsAria: 'Menu sections',
  },

  // --- The circus -----------------------------------------------------------
  circus: {
    name: 'Circus',
    enter: 'Go in',
    acts: { juggling: 'Juggling clown', plates: 'Plates on a unicycle', chairs: 'Tower of chairs', rope: 'Walking the rope', spinning: 'Plates on sticks', hats: 'The magic hats', trapeze: 'The flying trapeze', silks: 'Dancing on silks', seesaw: 'The seesaw', chest: 'The locked cabinet', globe: 'The ball of steel', hoops: 'The rings of light', monkey: 'The monkey and the rings', elephant: 'The fire elephant', lady: 'The floating lady', wheel: 'The balloon wheel', cannon: 'The human cannonball', penguins: 'The jumping penguins', seals: 'The sea lion band', lion: 'The sleeping lion', strong: 'The strongman', doves: 'The doves in the hat', mirror: 'The wilful mirror', ostrich: 'The ostrich riders', gala: 'The grand show' },
    how: {
      juggling: 'Juggling clown. Tap the left or right half as something reaches that hand, or use the left and right arrow keys.',
      plates: 'Plates on a unicycle. Drag left and right, or hold the arrow keys, to ride under each plate.',
      chairs: 'Tower of chairs. Tap or press the space bar to drop the chair when it hangs over the tower.',
      rope: 'Walking the rope. Drag left and right, or use the arrow keys, to tip the pole against the lean. Let go to level it.',
      spinning: 'Plates on sticks. A lamp falls on the plate that wobbles: tap it before its ring closes. Or go to it with the arrow keys and spin it with the space bar.',
      hats: 'The magic hats. Follow the hat with the flower and tap it, or choose with the arrow keys and lift it with the space bar.',
      trapeze: 'The flying trapeze. Hold anywhere, or hold the space bar, to swing higher. Let go when the way to the other bar shines gold.',
      silks: 'Dancing on silks. Draw the artist along the way of light before it goes out behind them, or steer with the arrow keys.',
      seesaw: 'The seesaw. In the air, swipe the way the bright arrow points, or press that arrow key.',
      chest: 'The locked cabinet. Move a finger round the ring, or use the left and right arrow keys, and stay where it shines brightest.',
      globe: 'The ball of steel. Tap or press the space bar to turn round when the track ahead glows red.',
      hoops: 'The rings of light. Watch the order they light up in, then tap them in the same order or use the four arrow keys.',
      monkey: 'The monkey and the rings. Tap or press the space bar when the ring turns to gold, and the monkey jumps through it.',
      elephant: 'The fire elephant. Drag, or use the left and right arrow keys, to keep the water on a torch until it goes out.',
      lady: 'The floating lady. Hold a finger or the space bar down to lift her and let go to lower her, so that she passes through the rings.',
      wheel: 'The balloon wheel. Tap or press the space bar when the lowest place turns to gold to throw the plunger at a balloon.',
      cannon: 'The human cannonball. Tap or press the space bar when the arc of light runs through the ring.',
      penguins: 'The jumping penguins. Drag, or use the left and right arrow keys, to hold the cloth where the next penguin comes down.',
      seals: 'The sea lion band. Listen to the tune, then tap the same sea lions in the same order: left arrow, space bar, right arrow.',
      lion: 'The sleeping lion. Hold, or hold the space bar, to go on tiptoe. Let go when the lion stirs.',
      strong: 'The strongman. Tap, or press the space bar, again and again as fast as you can to lift the weight.',
      doves: 'The doves in the hat. Draw one line through all the white doves without lifting your finger, and keep away from the ravens. The arrow keys draw as well.',
      mirror: 'The wilful mirror. Tap your hat, your face or your coat until you look like the one in the mirror: up arrow, space bar, down arrow.',
      ostrich: 'The ostrich riders. Tap another ostrich, or press the left or right arrow, to leap out of the red light before the pie comes down.',
      gala: 'The grand show. The hardest moment of ten acts, one after the other.',
    },
    closed: 'Opens once the act before it is passed',
    before: 'The rack before',
    after: 'The next rack',
    stars: (count: number) => `${count} of 3 stars`,
    leave: 'Leave the circus',
    toWings: 'Back to the dressing room',
    soundOn: 'Turn sound on',
    soundOff: 'Turn sound off',
    earned: (xu: number) => `You earned ${xu} Xu`,
    goOn: 'Go on',
    again: 'Again',
    failed: 'The circus could not open. Please try again.',
  },

  // --- 1v1 rooms -----------------------------------------------------------
  pvp: {
    title: 'Court 1v1',
    chip: (code: string) => `Room ${code}`,
    chipAria: (code: string) => `Room ${code}. Open room`,
    roomCode: 'Room Code',
    roomCodeAria: '1v1 room code',
    invite: 'Copy Invite Link',
    copied: 'Invite Link Copied',
    waiting: 'Waiting for an opponent…',
    opponentReady: 'Your opponent is ready!',
    bothHere: 'Both players are here. Select Ready to start.',
    ready: 'Ready',
    readyDone: 'Ready',
    leaveRoom: 'Leave Room',
    createRoom: 'Create Room',
    joinRoom: 'Join Room',
    roomLabel: 'Room code',
    roomPlaceholder: 'AB23',
    intro: 'Create a room or enter a code to play with a friend.',
    connecting: 'Connecting to the online server…',
    connectFailed: 'Could not connect to the online server.',
    invalidCode: 'Enter a 4-character room code (no 0, O, 1, or I).',
    joining: (code: string) => `Joining room ${code}…`,
    inviteLink: (url: string) => `Invite link: ${url}`,
    filledIn: (code: string) => `Room code ${code} is filled in. Select Join Room to connect.`,
    start: 'START!',
    serverErrors: {
      rateLimited: 'Too many requests. Try again in a moment.',
      rateLimitedClosed: 'Too many requests. Connection closed.',
      roomNotFound: (code: string) => `Room ${code} was not found.`,
      roomFull: (code: string) => `Room ${code} is full.`,
      notInRoom: 'You are not in a room.',
      alreadyInRoom: 'You are already in this room.',
      notReady: 'The room is not ready.',
      rematchAfterMatch: 'You can request a rematch once the match ends.',
    },
  },

  wallet: {
    aria: (xu: number) => `Wallet ${xu} Xu`,
    title: 'Bình Minh Wallet',
    close: 'Close',
    earn: 'Earn Xu from races, fishing, kites, the daily quest and stamps. Spend it at the shops.',
  },

  // --- Game menu settings --------------------------------------------------
  settings: {
    open: 'Menu',
    title: 'Menu',
    close: 'Close menu',
    onlineNote: 'Online match continues while this menu is open.',
    characterStudio: 'Character Studio',
    gokuCharacter: 'Play as Goku',
    customize: 'Customize',
    movement: 'Movement',
    swipe: 'Swipe',
    drag: 'Drag',
    movementAria: (swipe: boolean) => `Movement: ${swipe ? 'swipe between lanes' : 'free drag'}`,
    sound: 'Sound',
    effects: 'Effects',
    on: 'On',
    off: 'Off',
    reduced: 'Off because your device has reduced motion enabled',
    fullscreen: 'Fullscreen',
    unavailable: 'Unavailable',
    enterFullscreen: 'Enter Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    fullscreenUnavailable: 'Fullscreen unavailable',
    fullscreenUnavailableMessage: 'Fullscreen is not available in this browser.',
    fullscreenBlockedMessage: 'Fullscreen was blocked. Allow it in your browser settings.',
    resume: 'Resume',
    language: 'Language',
    languageAria: (name: string) => `Language: ${name}`,
    resetCamera: 'Reset camera',
    frights: 'Cemetery frights',
    frightsFull: 'Full',
    frightsSoft: 'Gentle',
  },

  goku: {
    title: 'Goku', label: 'Model review', base: 'Base', gold: 'Super Saiyan',
    turn: 'Drag to rotate', quarter: '¾ view', side: 'Side', reset: 'Reset view',
    glb: 'GLB', fallback: 'Fallback · GLB unavailable', approved: 'R1 approved',
    controlsAria: 'Animation controls', transform: 'Transform', transforming: 'Transforming…', play: 'Play', pause: 'Pause',
    replay: 'Replay', resetPose: 'Reset', reduced: 'Reduce motion',
  },

  studio: {
    title: 'Character Studio', close: 'Close Character Studio',
    categoriesAria: 'Character categories',
    categories: { Face: 'Face', Skin: 'Skin', Hair: 'Hair', Top: 'Top', Bottom: 'Bottom', Shoes: 'Shoes', Dresses: 'Dresses', Accessories: 'Accessories', Circus: 'Circus' },
    optionsAria: (category: string) => `${category} options`, previewAria: 'Character preview',
    previewInstructions: '3D character. Drag to rotate or use the arrow keys.',
    loading: 'Loading preview…', unavailable: '3D preview unavailable', original: 'Club original', custom: 'Custom look',
    front: 'Front', back: 'Back', zoomOut: 'Zoom out', zoomIn: 'Zoom in', gender: 'Gender', genderNames: { male: 'Male', female: 'Female' }, build: 'Build', buildNames: { classic: 'Classic', tall: 'Tall & big' },
    eyes: 'Eyes', eyeColor: 'Eye color', mouth: 'Mouth', eyebrows: 'Eyebrows', details: 'Details',
    freckles: 'Freckles', moustache: 'Moustache', beard: 'Beard', skinTone: 'Skin tone', style: 'Style',
    hairColor: 'Hair color', primaryColor: 'Primary color', accentColor: 'Accent color', color: 'Color',
    dressColor: 'Dress color', dressNote: 'A dress temporarily covers your top and bottom selections.',
    eyewear: 'Eyewear', headwear: 'Headwear', hairAccessories: 'Hair accessories', carry: 'Carry', backpack: 'Backpack',
    costume: 'Costume', noCostume: 'None',
    randomize: 'Randomize', reset: 'Reset', cancel: 'Cancel', save: 'Save look',
  },

  // --- Wheelchair Race: Neon Circuit Phase 0 concept review ----------------
  neon: {
    aria: 'Wheelchair Race Neon Circuit concept review',
    kicker: 'Phase 0 · Concept review',
    title: 'Neon Circuit',
    shotsLabel: 'Concept shot',
    shots: {
      chair: 'Chair · rear 3/4',
      night: 'Night circuit',
      boost: 'Boost into the corner',
      abyss: 'Abyss run',
    },
    notes: {
      chair: 'Carbon frame, glowing wheels, race number and guards. Drag to orbit the chair.',
      night: 'Gameplay chase camera on the straight, with rails, turn arrows and coins.',
      boost: 'Boost through the corner beside two rivals and a rock obstacle.',
      abyss: 'Underwater run with light shafts, coral, fish and bubbles.',
    },
    variantLabel: 'Festival Cup variant',
    variants: {
      dawn: 'Dawn',
      lanternNight: 'Lantern night',
      seaBreeze: 'Sea breeze',
    },
    qualityLabel: 'Neon tier',
    qualities: { low: 'Low', medium: 'Medium', high: 'High' },
    tierNote: 'Low keeps wheel neon, boost trails and road bounce; bloom, rail motion, holograms and motes switch off.',
    accentLabel: 'Player accent',
    accentCyan: 'Default cyan',
    accentHint: 'Follows your chosen outfit colour',
    paletteLabel: 'Palette',
    swatches: {
      cyan: { name: 'Electric Cyan', role: 'Player chair' },
      orange: { name: 'Plasma Orange', role: 'Rivals · sharp turn arrows' },
      violet: { name: 'Cyber Violet', role: 'Special energy' },
      gold: { name: 'Solar Gold', role: 'Coins · rewards' },
      red: { name: 'Danger Red', role: 'Hazards · warnings' },
      carbon: { name: 'Carbon Black', role: 'Frame · road surface' },
    },
    motion: 'Reduce motion',
    orbitHint: 'Drag to orbit',
    loading: 'Building the concept stage…',
    unavailable: '3D preview unavailable',
    back: 'Back to the city',
    hideControls: 'Hide controls',
    showControls: 'Show controls',
  },

  // --- Lobby ---------------------------------------------------------------
  lobby: {
    hint: (look: boolean) => look ? 'Mouse steers · WASD walks · Esc releases' : 'Click to look around · WASD walks',
    gripOriginal: 'Use Original Grip',
    gripLilac: 'Use Lilac Grip',
    juice: 'Drink Orange Juice',
    fish: 'Fish',
    fishingSpot: 'Fishing Spot',
    quickPlay: 'Quick Play',
    shipCourt: 'Ship Court',
    goingTo: (place: string) => `On the way to ${place}…`,
    cancelTravel: 'Stop walking there',
    courtPlace: 'the court',
    shipPlace: 'the ship court',
  },

  nursing: {
    aria: 'Bình Minh nursing home',
    kicker: 'Bình Minh district',
    title: 'Bình Minh Nursing Home',
    body: '34 elders live at the end of the street. The garden has stone benches, a flower trellis and an elder sitting in the sun, waving hello.',
    schedule: [
      '6:00 — Morning exercise in the garden',
      '15:00 — Tea and old songs',
      '17:30 — The whole home comes out to watch the sunset',
    ],
    close: 'Goodbye, see you soon',
  },

  race: {
    aria: 'Bình Minh wheelchair race result',
    kicker: 'Bình Minh wheelchair race',
    rank: (place: number) => ['First place', 'Second place', 'Third place', '4th place', '5th place', '6th place'][Math.max(0, Math.min(5, place - 1))],
    desc: (place: number) => [
      'First place! The elders clap and clap.',
      'Second place — the elders say you race well.',
      'Third place — podium finish with the elders!',
      'Fourth place — one clean carve away from the podium.',
      'Fifth place — keep drafting and carving the corners.',
      'Sixth place — great finish, next round is yours!',
    ][Math.max(0, Math.min(5, place - 1))],
    coins: (coins: number) => `${coins} Xu`,
    playAgain: 'Race again',
    nextCupRace: 'Next cup race',
    thanks: 'Thank the elders',
    countdown: 'Ready…',
    pushOffCue: 'Push ↑ on 2!',
    pushOffGo: 'Push-off surge!',
    flyoverTitle: 'Bình Minh Grand Prix',
    flyoverSkip: 'Tap or Space to skip',
    finalStretch: 'Final stretch!',
    podiumTitle: 'Arena Podium',
    trickPrompt: 'Flick ↑ Trick!',
    trickDone: 'Trick boost!',
    overtake: 'Overtake!',
    glideReady: 'Speed ready · Launch!',
    glideLow: 'Too slow · Boost!',
    glideRescue: 'Rescued! Time lost',
    glideFailTitle: 'Missed the jump',
    glideFailDesc: 'Not enough speed to catch lift at the summit.',
    quickRetry: 'Retry now',
    incoming: 'Shuttle incoming!',
    rearView: 'Rear',
    useItem: 'Use item',
    drafting: 'Drafting',
    place: (place: number, total = 6) => `Place ${place}/${total}`,
    lap: (lap: number, laps = 1) => laps > 1 ? `Lap ${lap}/${laps}` : `Lap ${lap}`,
    hudLabel: 'Race standings',
    underwater: 'Underwater',
    rock: 'Hit a rock!',
    edge: 'Rumble edge',
    boost: 'Boost',
    boostReady: 'Carve corners or hit strips to boost',
    time: 'Time',
    prize: (xu: number) => `Prize +${xu} Xu`,
    best: (lap: string, total: string) => `Best lap ${lap} · Total ${total}`,
    newBest: 'New best time!',
    rewardLabel: 'Prize',
    pickedUpLabel: 'Coins picked up',
    personalBest: (time: string) => `Personal best · ${time}`,
    quitAria: 'Pause the race',
    quit: 'Quit',
    hintSteer: '← → hold corner to carve',
    hintBoost: '↑ on 2 / crests · E item',
    hintStartTouch: 'Drag to steer · Tap ↑ on 2 for boost',
    hintStartDesk: 'A/D or ←/→ steer · Space/W/↑ on 2 for boost',
    hintSteerTouch: 'Drag left/right to steer & carve corners',
    hintSteerDesk: 'A/D or ←/→ steer & carve · B/R rear view',
    hintGlideTouch: 'Drag left/right with one hand to glide',
    hintGlideDesk: 'A/D or ←/→ to steer your glide',
    hintItemTouch: 'Tap item button to use',
    hintItemDesk: 'Press E or Shift to use item',
    pauseTitle: 'Race paused',
    paused: 'The race is frozen. Continue when you are ready.',
    resume: 'Keep racing',
    leave: 'Leave the race',
    close: 'Close pause menu',
    entryClose: 'Close race menu',
    entryTitle: 'Wheelchair race',
    startRace: 'Start race',
    tabRace: 'Race',
    tabShop: 'Garage',
    modeLabel: 'Mode',
    modes: {
      quick: 'Quick',
      cup: 'Cup',
      timeTrial: 'Time trial',
    },
    modeHints: {
      quick: '1 lap · 6 racers',
      cup: '3 stages',
      timeTrial: 'Solo ghost',
    },
    cupVariants: {
      dawn: '1 · Dawn',
      lanternNight: '2 · Lantern night',
      seaBreeze: '3 · Sea breeze (2 laps)',
    },
    cupFocus: {
      dawn: 'Focus: Steering & racing line',
      lanternNight: 'Focus: Corner drift boost',
      seaBreeze: 'Focus: 2 laps · wind-lane choice',
    },
    splitLabel: (sector: number) => `S${sector}`,
    cupProgress: (race: number, points: number) => `Race ${race}/3 · ${points} pts`,
    cupChampion: (pace: string) => `Festival Cup Champion (${pace})!`,
    cupStandingsTitle: 'Cup Standings',
    paceLabel: 'Pace',
    paces: {
      stroll: 'Stroll',
      brisk: 'Brisk',
      express: 'Express',
    },
    paceLocked: 'Win Brisk Cup to unlock Express',
    unlockedBanner: (pace: string) => `Unlocked ${pace}!`,
    optionsLabel: 'Options & assists',
    shopNote: 'Cosmetic gear shown on your chair',
    ghostToggle: 'Show best-run ghost',
    classicEdgeToggle: 'Classic stop-dead edge',
    steadyHandsToggle: 'Steady hands assist',
    dailyTitle: 'Daily',
    dailyDone: 'Done',
    dailyReward: (xu: number) => `+${xu} Xu`,
    dailyGoals: {
      finish10Xu: 'Finish a race with 10 Xu',
      pinkCarves3: 'Land 3 max-charge corner drifts in one race',
      podiumBrisk: 'Finish top 3 on Brisk or Express',
      trickClean: 'Land 3 wheelie tricks in one race',
    },
    elders: {
      player: 'You',
      'cu-tu': 'Ông Tư',
      'ba-nam': 'Cụ Năm',
      'ong-sau': 'Bà Sáu',
      'co-bay': 'Chú Bảy',
      'chu-tam': 'Cụ Hùng',
    } as Record<string, string>,
    items: {
      thermos: 'Iced tea thermos',
      thermos3: 'x3 Iced tea thermos',
      shuttlecock: 'Shuttlecock',
      mangoPeel: 'Mango peel',
      kiteTow: 'Kite tow',
      bicycleBell: 'Bicycle bell',
      xuPouch: 'Lucky Xu pouch',
    } as Record<string, string>,
    parts: {
      bellBrass: 'Brass bell',
      cushionLotus: 'Lotus cushion',
      rimGold: 'Gold wheel rims',
      flagBinhMinh: 'Bình Minh flag',
    } as Record<string, string>,
    buyPart: (price: number) => `Buy ${price} Xu`,
    equipPart: 'Equip',
    equippedPart: 'Equipped',
  },

  // --- First-run welcome & coach marks -------------------------------------
  onboard: {
    title: 'Welcome to Bình Minh',
    intro: 'Three quick ways to begin. You can change your mind any time.',
    cards: {
      play: { title: 'Play', body: 'Tap Quick Play to head to the court and start a rally.' },
      city: { title: 'Town', body: 'Walk the streets, meet the neighbours and collect 7 stamps in the Stamp Book.' },
      arcade: { title: 'Arcade', body: 'Open the Menu for Skyline, Five in a Row, gestures and 1v1 rooms.' },
    },
    start: 'Start exploring',
    coachJoystick: 'Drag to walk',
    coachPill: 'Tap to enter the court',
  },

  // --- Arcade hub ----------------------------------------------------------
  arcade: {
    aria: 'Bình Minh Arcade',
    title: 'Bình Minh Arcade',
    actions: 'Gestures',
    soloHeading: 'Solo',
    friendsHeading: 'With friends',
    friendHints: { court: 'Badminton', duel: 'Tower duel', city: '2 players · gestures', club: 'Group · music' },
    friend: 'Friend',
    friendInvite: 'Friend · Invite',
    talk: (name: string) => `Talk · ${name}`,
    pairLine: (code: string, online: number) => `${code} · ${online}/2`,
    matchLine: (code: string, role: string, online: number) => `${code} · ${role} · ${online}/2`,
    acceptDuel: 'Accept duel',
    cancelInvite: 'Cancel invite',
    decline: 'Decline',
    loading: 'Loading…',
    host: 'Host',
    guest: 'Guest',
    sharedCity: 'Shared City',
    inviteDuel: 'Invite to Skyline Duel',
    leaveRoom: 'Leave room',
    hideRudeLabel: 'Hide rude gestures',
    controls: 'Controls',
    pressKey: 'Press key…',
    swap: (a: string, b: string) => `Swap ${a} with ${b}?`,
    restore: 'Restore defaults',
    modes: { City: 'City', Race: 'Race', Badminton: 'Badminton', Skyline: 'Skyline', Board: 'Board' } as Record<Mode, string>,
    bindings: {
      Forward: 'Forward', Back: 'Back', Left: 'Left', Right: 'Right', Interact: 'Interact',
      Jump: 'Jump', Punch: 'Punch', Slap: 'Slap', Dance: 'Dance', Spin: 'Spin',
      'Push-up': 'Push-up', 'Middle finger': 'Middle finger', Arcade: 'Arcade',
      Boost: 'Boost', Drop: 'Drop', Up: 'Up', Down: 'Down', Place: 'Place', Undo: 'Undo',
    } as Record<string, string>,
    gestures: {
      Jump: 'Jump', Punch: 'Punch', Slap: 'Slap', Dance: 'Dance', Spin: 'Spin',
      'Push-up': 'Push-up', 'Middle finger': 'Middle finger',
    } as Record<string, string>,
    stop: 'Stop',
    share: 'Share a four-character code with a friend.',
    chip: (code: string) => `Room ${code}`,
    chipAria: (code: string) => `Room ${code}. Open room`,
    createRoom: 'Create room',
    join: 'Join',
    roomCode: 'Room code',
    connecting: 'Connecting…',
    reconnecting: 'Reconnecting…',
    connectionLost: 'Connection lost. Try again.',
    serverEnd: {
      'Check room code and game type': 'Check room code and game type',
      'Room full or expired': 'Room full or expired',
      'Opponent left · win by forfeit': 'Opponent left · win by forfeit',
      'Opponent disconnected · win by forfeit': 'Opponent disconnected · win by forfeit',
      'Room closed': 'Room closed',
    },
    duel: 'Skyline Duel',
    duelIntro: '20 drops · four seconds each. Center floors to score combos.',
    waitingFriend: 'Waiting for friend…',
    ready: 'Ready',
    leaveForfeit: 'Leave & forfeit',
    close: 'Close',
    back: 'Back',
    reply: ['Whoa!', 'Hey!', 'Ouch!', 'Let’s dance!', 'Dizzy!', 'One, two, three…', 'Not cool.'],
    performed: (who: string, reply: string) => `${who} · ${reply}`,
    games: { solo: 'Skyline Solo', duel: 'Skyline 1v1', board: 'Five in a Row' } as Record<'solo' | 'duel' | 'board', string>,
    five: {
      title: 'Five in a Row',
      intro: 'Black opens. Connect five or more stones in any direction.',
      practice: 'Practice · both sides',
      resume: 'Resume practice',
      vsComputer: 'Vs computer',
      black: 'Black',
      white: 'White',
      levels: { Practice: 'Practice', Easy: 'Easy', Normal: 'Normal', Hard: 'Hard' } as Record<string, string>,
      wins: (side: string) => `${side} wins!`,
      draw: 'Draw',
      thinking: 'Thinking…',
      toPlay: (side: string) => `${side} to play`,
      boardAria: (row: number, column: number) => `Board, row ${row}, column ${column}`,
      stone: (row: number, column: number, state: string) => `${row},${column} ${state}`,
      stones: { empty: 'empty', black: 'black', white: 'white' } as Record<string, string>,
      place: 'Place',
      undo: 'Undo',
      zoom: 'Zoom',
      fit: 'Fit board',
      restart: 'Restart',
      modes: 'Back to modes',
    },
    skyline: {
      you: 'You',
      rival: 'Rival',
      stack: (name: string, score: number) => `${name} · ${score}`,
      stackLine: (last: string, centers: number) => `${last} · ${centers} perfect`,
      ready: 'Ready',
      miss: 'Miss',
      perfect: (points: number) => `Perfect +${points}`,
      built: (points: number) => `Built +${points}`,
      hostWins: 'Host wins',
      guestWins: 'Guest wins',
      draw: 'Draw',
      duelRound: (round: number, total: number) => `Skyline Duel · Round ${round}/${total}`,
      soloLine: (lives: number, floors: number) => `${lives} lives · ${floors} floors`,
      gameOver: (best: number) => `Game over · Best ${best}`,
      waitingReconnect: 'Waiting for reconnect',
      waitingFloor: 'Waiting for next floor',
      readyIn: (seconds: number) => `Ready ${seconds}`,
      bestValue: (best: number) => `Best ${best}`,
      wind: (right: boolean) => `Wind ${right ? '→' : '←'}`,
      dropFloor: 'Drop floor',
      drop: (key: string) => `Drop · ${key}`,
      waiting: 'Waiting…',
      rematch: 'Rematch',
      replay: 'Replay',
    },
  },

  // --- Bình Minh City ------------------------------------------------------
  city: {
    chipTitle: 'Go to the quest stop',
    noPath: 'No path there yet',
    questPill: (name: string, distance: number) => `🎯 ${name} · ${distance} m`,
    shortQuests: {
      bread: 'Buy bánh mì',
      deliver: 'Bring bánh mì to Bà Sáu',
      kite: 'Fly a kite',
      race: 'Race a wheelchair',
    } as Record<QuestStepId, string>,
    map: {
      pinCourt: 'Badminton court',
      pinArcade: 'Bình Minh Arcade',
      pinBoard: 'Notice board',
      whole: 'Whole map', closer: 'Zoom in', further: 'Zoom out',
      metres: (distance: number) => `${distance} m`,
      places: { court: 'Badminton court', ship: 'Ship deck', fish: 'Fishing', gate: 'The Other Gate' },
      // Shorter names for under the pictures, where neighbours are close.
      short: { race: 'Race track', 'khu-dan-cu': 'Homes', pho: 'Pho', nursing: 'Nursing', court: 'Court', ship: 'Ship', safari: 'Safari', 'tuan-tour': 'Tuấn Tour', 'rap-xiec': 'Circus' } as Partial<Record<string, string>>,
    },
    awake: 'Awake',
    xuBalance: (xu: number) => `Xu balance ${xu}`,
    price: (price: number) => `${price} Xu`,
    notEnough: 'Not enough Xu',
    talk: 'Talk',
    board: 'Notice board',
    wish: 'Make a wish (1 Xu)',
    wishCost: 'Need 1 Xu to drop a wish into the pond.',
    arcadeAria: 'Arcade games',
    arcadeTitle: 'Arcade games',
    dialogue: (name: string) => `Talk to ${name}`,
    giveBread: 'Give Bà Sáu the bánh mì',
    eat: 'Eat',
    next: 'Next',
    close: 'Close',
    toast: {
      garden: 'The sea breeze feels lovely!',
      kite: 'The kite flies high!',
      busWait: 'Waiting for the bus…',
      busArrived: 'The bus rolls past… and stops. Get on!',
      thanks: 'Bà Sáu says thanks for the bánh mì',
    },
    stamps: {
      entry: 'Stamp Book',
      title: 'Bình Minh Stamp Book',
      count: (have: number, total: number) => `${have}/${total} stamps`,
      hint: 'Try every corner of town to fill the book.',
      reward: (xu: number) => `Fill all 7 stamps for ${xu} Xu.`,
      rewarded: (xu: number) => `Reward received: ${xu} Xu`,
      names: { shop: 'Shop', eat: 'Eat', visit: 'Visit', race: 'Race', kite: 'Kite', fish: 'Fish', wish: 'Wish' } as Record<string, string>,
      found: (name: string) => `New stamp: ${name}`,
      full: (xu: number) => `Stamp Book complete! +${xu} Xu`,
      slotAria: (name: string, got: boolean) => `${name}: ${got ? 'stamped' : 'not yet'}`,
    },
    questCompleteToast: (xu: number) => `A day in Bình Minh complete · +${xu} Xu`,
    questDone: 'A day in Bình Minh complete',
    questIdle: 'A day in Bình Minh',
    // Spoken names only: nothing in the cemetery is written on screen.
    pokeGhost: 'Poke the ghost',
    safari: {
      desk: 'Ticket desk',
      close: 'Close',
      rides: 'Your ride, bought once',
      goods: 'For the trip',
      speed: 'Speed',
      safety: 'Safety',
      owned: 'Yours',
      free: 'Free',
      more: (name: string) => `One more: ${name}`,
      less: (name: string) => `One less: ${name}`,
      enter: (xu: number) => xu ? `Go in, ${xu} Xu` : 'Go in',
      using: 'In use', keepOn: 'Keep it and go in', swap: (name: string) => `Switch to ${name}, free`, pay: (xu: number) => `Pay ${xu} Xu and go in`,
      short: (xu: number) => `${xu} Xu more needed`,
      ride: {
        foot: { name: 'On foot', note: 'Hide in the parked jeeps' },
        jeep: { name: 'Old jeep', note: 'Open sides, good views' },
        buggy: { name: 'Dune buggy', note: 'Lasts well, rhinos bounce off it' },
        volt: { name: 'Volt', note: 'Toughest of all, with a tickle shock' },
      },
      good: {
        fruit: { name: 'Fruit, 5', note: 'Tames plant eaters' },
        fish: { name: 'Fish, 3', note: 'Leads predators away' },
        air: { name: 'Air horn, 3', note: 'Startles them when you walk' },
        zebra: { name: 'Blow-up zebra', note: 'They play with it, not you' },
        shoes: { name: 'Running shoes', note: 'Faster on foot' },
      },
      actions: 'Safari', bag: 'Bag',
      swapCar: 'Swap car?', swapAsk: (name: string) => `Swap to this car: ${name}`, stay: 'Stay in this car',
      getIn: 'Get in the car', getOut: 'Get out of the car', halt: 'Stop the car', drive: 'Let the car drive', horn: 'Honk',
      fruit: 'Throw fruit', fish: 'Throw fish', zebra: 'Set down the blow-up zebra', shock: 'Tickle shock', pet: 'Pet the animal', shoes: 'Running shoes',
      map: 'Island map', album: 'Animals met', unknown: 'Not met yet',
      found: (met: number, all: number) => `${met} of ${all} kinds of animals met`,
      animal: {
        voi: 'Elephant', huou: 'Giraffe', vang: 'Zebra', dadieu: 'Ostrich', sutu: 'Lion', tegiac: 'Rhino', hama: 'Hippo', honghac: 'Flamingo', casau: 'Crocodile', khi: 'Monkey', ho: 'Tiger', heovoi: 'Tapir', gautruc: 'Panda', nai: 'Deer', canhcut: 'Penguin', gautrang: 'Polar bear', denui: 'Mountain goat', gaunau: 'Brown bear', lacda: 'Camel', cay: 'Meerkat', trau: 'Buffalo', cuu: 'Sheep',
        saola: 'Saola', vooc: 'Red-shanked douc', tete: 'Pangolin', gaudo: 'Red panda', hotrang: 'White tiger', cong: 'Peacock', chuottui: 'Kangaroo', ruabien: 'Sea turtle', haicau: 'Seal', rongdat: 'Komodo dragon', ruadat: 'Giant tortoise', okapi: 'Okapi', baotuyet: 'Snow leopard',
      } as Record<AnimalId, string>,
      condition: (left: number) => `Car condition ${left}/5`,
      repair: 'Stop by a hut, or let an elephant wash the car',
      broken: 'The car is badly damaged. Follow the arrow to swap it for another one',
    },
    ghostBook: {
      title: 'Ghosts met',
      close: 'Close',
      unknown: 'Not met yet',
      how: 'No need to call: stroll between the gate and the ancestral house and it soon finds you. Tap it to set off its trick.',
      // Where each quiet spirit comes out.
      places: {
        do: 'The ferry landing, right of the yard behind the ancestral house. Come near and he poles in.',
        chuong: 'The bell tower, far left of the back yard. Come near and the bell swings by itself.',
        giay: 'The pavilion in the middle of the back yard. It creeps up while you look away.',
        non: 'The bamboo grove, right of the back yard. Step in and the lamps go out.',
        gieng: 'The well, left of the back yard. Come near and it climbs out.',
        domdom: 'The fireflies by the left wall of the back yard. Come near and they gather into a person.',
        trang: 'The lotus pond just past the gate. Stroll round it.',
        bong: 'The stone lamp among the graves left of the pond.',
        em: 'The headstone on the left near the gate, where a child in red peeps out.',
        nhang: 'The incense urn before the ancestral house.',
        thay: 'The banyan with the red cloth, right of the ancestral house.',
        ruoc: 'The walk to the right of the lotus pond.',
      },
      ghosts: {
        phong: { name: 'Stretch', trick: 'Shoots up tall and gulps your head.' },
        dinh: { name: 'Clingy', trick: 'Hops on your head and covers your eyes.' },
        nhai: { name: 'Copycat', trick: 'Copies your steps. Look back and it is a gravestone.' },
        luoi: { name: 'Licker', trick: 'One long, wet lick.' },
        chui: { name: 'Digger', trick: 'Burrows after you, then lifts you up.' },
        den: { name: 'Lantern', trick: 'Poses as a lamp, goes dark, then shows its face.' },
        do: { name: 'Ferryman', trick: 'Poles along the shore beside you, then bows.' },
        chuong: { name: 'Bell keeper', trick: 'Trudges after you, swinging the log.' },
        giay: { name: 'Paper one', trick: 'Slides up when you turn away, then stands right in front.' },
        non: { name: 'Tall hat', trick: 'Grows and grows, then stoops to look at you.' },
        gieng: { name: 'Well crawler', trick: 'Chases on all fours, then springs.' },
        domdom: { name: 'Firefly one', trick: 'Flies along, then bursts into a swarm.' },
        trang: { name: 'White dress', trick: 'Glides beside you, then is suddenly in front.' },
        bong: { name: 'Your shadow', trick: 'Lies at your feet, then gets up by itself.' },
        em: { name: 'Hiding child', trick: 'Runs rings round you with a pinwheel.' },
        nhang: { name: 'Incense seller', trick: 'Walks with you and offers a stick of incense.' },
        thay: { name: 'Old scholar', trick: 'Floats after you, desk and all, writing on the air.' },
        ruoc: { name: 'Lantern walk', trick: 'The whole file circles you with its lanterns.' },
      },
    },
    stops: {
      nursing: { label: 'Nursing home', pill: 'Visit the elders', tagline: 'Visit the home' },
      race: { label: 'Wheelchair race track', pill: 'Race with the elders', tagline: 'Start a race at the arena' },
      grocery: { label: 'Grocery', pill: 'Buy goods', tagline: 'Shopping' },
      pho: { label: 'Cô Ba’s pho shop', pill: 'Order pho', tagline: 'Eat pho' },
      square: { label: 'Square', pill: 'Notice board', tagline: 'A day in Bình Minh' },
      garden: { label: 'Lighthouse', pill: 'Look out to sea', tagline: 'The light above the beach' },
      park: { label: 'Park', pill: 'Fly a kite', tagline: 'Play in the park' },
      'ba-sau': { label: 'Bà Sáu', pill: 'Talk', tagline: '' },
      'ong-tu': { label: 'Ông Tư', pill: 'Talk', tagline: '' },
      bin: { label: 'Bin', pill: 'Talk', tagline: '' },
      'chi-che': { label: 'Chị bán chè', pill: 'Talk', tagline: '' },
      bus: { label: 'Bus stop', pill: 'Wait for the bus', tagline: 'Bình Minh bus' },
      'nghia-trang': { label: 'Cemetery', pill: 'Cemetery', tagline: 'A burial island lost in fog across the bridge' },
      safari: { label: 'Safari Island', pill: 'Ticket desk', tagline: 'Fifteen wild habitats across the bridge' },
      'khu-dan-cu': { label: 'Neighbourhood', pill: 'Walk the street', tagline: 'Bình Minh houses' },
      'co-lan': { label: 'Cô Lan', pill: 'Talk', tagline: '' },
      'chu-bay': { label: 'Chú Bảy', pill: 'Talk', tagline: '' },
      'cu-an': { label: 'Dining table', pill: 'Pull up a chair', tagline: 'Lunch at the home' },
      'cu-tap': { label: 'Tai chi corner', pill: 'Join the stretches', tagline: 'Morning exercise' },
      'cu-che': { label: 'Tea corner', pill: 'Hear the gossip', tagline: 'Tea and news' },
      'tuan-tour': { label: 'Tuấn Tour', pill: 'Watch the show', tagline: 'Concert stage on Lot 14' },
      'rap-xiec': { label: 'Circus', pill: 'Go in', tagline: 'Tonight the artist is you' },
    } as Record<CityStop, StopCopy>,
    items: {
      'nuoc-cam': 'Orange juice',
      'banh-mi': 'Bánh mì',
      grip: 'Badminton grip',
      'keo-ba': 'Sweets for grandma',
    } as Record<string, string>,
    pho: {
      bo: { name: 'Beef pho', gossip: 'Cô Ba: the beef is fresh today.' },
      ga: { name: 'Chicken pho', gossip: 'Cô Ba: free-range chicken, you know.' },
      'dac-biet': { name: 'Special pho', gossip: 'Cô Ba: the special bowl really fills you up.' },
    } as Record<PhoChoice, PhoCopy>,
    npc: {
      'anh-ti': { name: 'Anh Tí', lines: ['Buy anything you like, as long as you have Xu.', 'The bánh mì is fresh out of the oven.'] },
      'co-ba': { name: 'Cô Ba', lines: ['The pho is piping hot, eat it while it is.', 'Everyone praised the broth today.'] },
      may: { name: 'Mây', lines: ['Sit here and watch the street, it is lovely.', 'Iced milk coffee, just how you like it?'] },
      'ba-sau': { name: 'Bà Sáu', lines: ['The bánh mì smells lovely, thank you dear.', 'I used to be good at badminton too.'] },
      'cu-hung': { name: 'Cụ Hùng', lines: ['Sitting in the sun is all the fun I need.', 'Have you heard the story about Ông Tư?'] },
      'ong-tu': { name: 'Ông Tư', lines: ['Check! ... Ah, you got away.', 'Play a round of chess with me?'] },
      bin: { name: 'Bin', lines: ['Help me kick the ball!', 'I am the fastest runner in the neighbourhood.'] },
      'chi-che': { name: 'Chị bán chè', lines: ['Lotus chè is refreshing, come and have some.', 'My cart goes slowly, keep up.'] },
      'co-lan': { name: 'Cô Lan', lines: ['This neighbourhood is lively every afternoon.', 'Come by my house for tea.'] },
      'chu-bay': { name: 'Chú Bảy', lines: ['I just fixed the roof again.', 'My cat has run off again.'] },
      'cu-an': {
        name: 'Cụ Bảy',
        lines: ['Slurp! Seven bowls in and I am still hungry.', 'Somebody sneaked the last dumpling. I saw nothing.'],
        action: 'Slurp along',
        after: 'Bảy slurps in perfect rhythm and the whole table joins in.',
      },
      'cu-tap': {
        name: 'Cụ Chín',
        lines: ['Breathe in... now push the air, very slowly.', 'My knees are still holding. Tai chi works miracles.'],
        action: 'Copy the pose',
        after: 'You push the air slowly. Chín nods: not bad for a beginner.',
      },
      'cu-che': {
        name: 'Cụ Năm',
        lines: ['Did you hear about Ông Tư and his chess piece?', 'Pull up a stool: the tea is hot and the news is hotter.'],
        action: 'Lean in for the scoop',
        after: 'Năm lowers her voice: and then he... no, not yet.',
      },
    } as Record<NpcId, NpcCopy>,
    quests: {
      bread: 'Buy a bánh mì at the grocery',
      deliver: 'Bring the bánh mì to Bà Sáu',
      kite: 'Fly a kite in the park',
      race: 'Race a wheelchair with the elders',
    } as Record<QuestStepId, string>,
    greeting: {
      anhTi: ['You again! What are you buying today?', 'Spend your Bình Minh Xu, or save them up.', 'Cô Ba just cooked pho, it smells wonderful.'],
    },
    wishes: [
      'I wish tomorrow were as lovely as today.',
      'I wish Cô Ba would talk a little less... no, keep talking.',
      'I wish Sóng the cat would sit still.',
      'I wish the Xu in my pocket would multiply.',
    ],
  },

  // --- Club rooms ----------------------------------------------------------
  club: {
    room: 'Club Room',
    open: 'Club Room',
    copyAria: (code: string, count: number, max: number) => `Room ${code} · ${count}/${max}. Copy invite link`,
    reconnecting: 'Reconnecting…',
    chip: (code: string) => `Room ${code}`,
    chipAria: (code: string, count: number, max: number) => `Room ${code} · ${count}/${max}. Open room`,
    inviteCopied: 'Invite link copied',
    copyPrompt: 'Copy this invite link',
    leave: 'Leave',
    close: 'Close',
    join: 'Join',
    create: 'Create',
    displayName: 'Display name',
    nameHint: '2–16 characters',
    roomCode: 'Room code',
    codeHint: '4–6 characters',
    joinRoom: 'Join room',
    createRoom: 'Create room',
    connecting: 'Connecting…',
    connectFailed: 'Cannot connect to the club. Try again.',
    errors: {
      INVALID_NAME: 'Enter a display name with 2 to 16 characters.',
      INVALID_CODE: 'Enter a 4 to 6 character room code (no I, O, 0 or 1).',
      NAME_TAKEN: 'That name is taken. Try another.',
      ROOM_FULL: 'This room is full (8/8).',
      ROOM_NOT_FOUND: 'Room not found. Check the code or create a room.',
      RATE_LIMITED: 'Too many requests. Try again shortly.',
    },
  },

  music: {
    action: 'Play music',
    muteOthers: 'Mute others',
    unmuteOthers: 'Unmute others',
    title: 'Play music',
    close: 'Close',
    link: 'YouTube link',
    placeholder: 'Paste link or video ID',
    fetch: 'Fetch',
    loading: 'Loading…',
    start: 'Start',
    end: 'End',
    timeHint: 'mm:ss',
    loop: (duration: string) => `Loop · ${duration}`,
    invalidTrim: 'Choose at least 2 seconds within the song, using mm:ss.',
    volume: 'Volume',
    muted: 'Sound is off. Turn it on in the game settings to listen.',
    deviceVolume: 'On iOS, use the device volume. Distant DJs are muted.',
    play: 'Play',
    stop: 'Stop',
    invalidLink: 'Enter a YouTube link or an 11-character video ID.',
    fetchFailed: 'Could not load this video. Check your connection or try another YouTube link.',
    remoteFailed: 'A room track could not be played.',
    unlock: 'Tap to unmute room music',
  },

  // --- Endless Abyss -------------------------------------------------------
  endless: endlessEn,

  // --- GTA V shell HUD, map, wheel, and stingers ---------------------------
  gta: {
    mapTag: 'MAP',
    trackTag: 'TRACK',
    northShort: 'N',
    interactKey: 'E',
    radarAria: 'Open full Bình Minh City map',
    radarExpandAria: 'Expand city radar',
    radarShrinkAria: 'Collapse city radar',
    trackRadarAria: 'Grand Prix track radar',
    boughtFeed: (item: string, price: number) => `Bought ${item} · -${price} Xu`,
    waypointCta: 'Waypoint',
    tapBlipHint: 'Tap a blip to set a waypoint',
    resumeHint: 'ESC · Resume',
    pauseHeading: 'Bình Minh City',
    mapAria: 'Interactive Bình Minh City 2D map',
    playerMarkerAria: 'Your position',
    wheelButton: 'Wheel',
    wheelAria: 'Open quick activity wheel',
    menuButton: 'Menu',
    starsAria: (earned: number, total: number) => `City rank: ${earned} of ${total} stamps`,
    wheelTitle: 'Activity Wheel',
    wheelHint: 'Tap a slice to go · ESC to close',
    wheelCloseAria: 'Close activity wheel',
    slices: {
      quickPlay: { label: 'Quick Play', kicker: 'COURT', ready: 'Ship Court · Instant' },
      race: { label: 'Race', kicker: 'GRAND PRIX', ready: 'Start line' },
      fishing: { label: 'Fishing', kicker: 'SUNSET CATCH', ready: 'Harbor Pier' },
      map: { label: 'City Map', kicker: 'GPS', ready: '24 stops' },
      studio: { label: 'Studio', kicker: 'AVATAR', ready: 'Outfit & gear' },
      stamps: { label: 'Stamps', kicker: 'CITY RANK', ready: 'View stamp book' },
    },
    wheelQuestCount: (step: number, total: number) => `${step}/${total} quest`,
    wheelQuestDone: 'Quest complete',
    missionPassed: 'Mission Passed',
    stampEarned: 'Stamp Earned',
    questComplete: 'Quest Complete',
    matchWon: 'Match Won',
    matchOut: 'Out',
    newRecord: 'New Record',
    tapToSkip: 'Tap anywhere to skip',
    districts: {
      ship: { name: 'Ship Court', sub: 'Harbor Deck' },
      club: { name: 'Badminton Club', sub: 'Indoor Arena' },
      plaza: { name: 'Club Plaza', sub: 'Waterfront' },
      street: { name: 'Bình Minh Street', sub: 'Coastal District' },
      square: { name: 'Bình Minh Square', sub: 'Town Center' },
      arena: { name: 'Grand Prix Arena', sub: 'Circuit Bowl' },
      west: { name: 'West Quarter', sub: 'Homes & circus' },
    },
    pauseShort: 'Pause',
    sfxShort: 'SFX',
    mutedShort: 'Mute',
    rearShort: 'Rear',
    boostLabel: 'BOOST',
    boostReady: 'READY',
    boostActive: 'ACTIVE',
    rankOf: (place: number, total: number) => {
      const ord = place === 1 ? '1ST' : place === 2 ? '2ND' : place === 3 ? '3RD' : `${place}TH`
      return `${ord} / ${total}`
    },
    rankOrdinal: (place: number) => (place === 1 ? '1ST' : place === 2 ? '2ND' : place === 3 ? '3RD' : `${place}TH`),
    lapLabel: (lap: number, total: number) => `LAP ${lap}/${total}`,
  },
}

export type Copy = Widen<typeof en>

// English ships in the entry chunk; Vietnamese lives in i18n.vi.ts and is
// registered only when the player picks it, so English-only visitors never
// download the other dictionary.
let vietnamese: Copy | undefined
export const copyFor: Record<Locale, Copy> = { en, vi: en }

export function localeLoaded(locale: Locale): boolean {
  return locale === defaultLocale || vietnamese !== undefined
}

export function registerCopy(locale: Locale, copy: Copy) {
  if (locale !== 'vi') return
  vietnamese = copy
  copyFor.vi = copy
}

export async function loadCopy(locale: Locale): Promise<Copy> {
  if (locale === defaultLocale) return en
  if (!vietnamese) {
    const { vi } = await import('./i18n.vi')
    registerCopy('vi', vi)
  }
  return vietnamese!
}

export type PvpServerError = {
  code: string
  message: string
  reason?: string
}

// Server errors are stored by code and rendered in the active locale. Unknown
// codes and free-form parser text keep the server's English sentence.
export function pvpServerErrorText(error: PvpServerError, text: Copy = copyFor[defaultLocale]): string {
  const copy = text.pvp.serverErrors
  switch (error.code) {
    case 'rate_limited': {
      const closed = error.reason !== undefined
        ? error.reason === 'closed'
        : error.message === en.pvp.serverErrors.rateLimitedClosed
      return closed ? copy.rateLimitedClosed : copy.rateLimited
    }
    case 'room_not_found':
    case 'room_full': {
      const roomCode = /^Room ([A-Z0-9]{1,8}) (?:was not found|is full)\.$/.exec(error.message)?.[1]
      if (!roomCode) return error.message
      return error.code === 'room_not_found' ? copy.roomNotFound(roomCode) : copy.roomFull(roomCode)
    }
    case 'not_in_room':
      return copy.notInRoom
    case 'already_in_room':
      return copy.alreadyInRoom
    case 'invalid_state': {
      const rematch = error.reason !== undefined
        ? error.reason === 'rematch'
        : error.message === en.pvp.serverErrors.rematchAfterMatch
      return rematch ? copy.rematchAfterMatch : copy.notReady
    }
    default:
      return error.message
  }
}

export function arcadeEndText(end: string, text: Copy = copyFor[defaultLocale]): string {
  const copy = text.arcade.serverEnd as Record<string, string>
  return Object.hasOwn(copy, end) ? copy[end] : end
}

export type ArcadeStatus =
  | ''
  | { kind: 'connecting' | 'reconnecting' | 'connectionLost' }
  | { kind: 'end'; text: string }
  | { kind: 'error'; code: string; message: string; reason?: string }

export function arcadeStatusText(status: ArcadeStatus, text: Copy = copyFor[defaultLocale]): string {
  if (!status) return ''
  if (status.kind === 'end') return arcadeEndText(status.text, text)
  if (status.kind === 'error') return pvpServerErrorText(status, text)
  return text.arcade[status.kind]
}

export function clubErrorText(code: string, fallback: string, text: Copy = copyFor[defaultLocale]): string {
  const copy = text.club.errors as Record<string, string>
  return Object.hasOwn(copy, code) ? copy[code] : fallback
}
