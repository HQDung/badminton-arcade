// Typed UI copy for the Badminton Arcade client, one complete dictionary per
// locale. Pure data and small formatters: no Babylon, DOM or React imports, so
// the game rules and Vitest read the same strings the screens render.
//
// A screen renders one locale only: the player picks it in the game menu and
// the choice persists under localeStorageKey, like the other
// badminton-arcade.* settings. English is the default (AGENTS.md).
import type { Mode } from './controls'
import type { NpcId, PhoChoice, QuestStepId } from './cityGame'
import type { CityStop } from './walkmap'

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
export type NpcCopy = { name: string; lines: readonly [string, string] }
export type PhoCopy = { name: string; gossip: string }

const en = {
  brand: { name: 'BADMINTON', subtitle: 'ARCADE' },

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
    inPosition: 'IN POSITION ✓',
    ring: 'Tap when the ring lights up',
    swipe: 'SWIPE',
    drag: 'DRAG',
    backToCenter: 'BACK TO CENTER',
    left: (verb: string) => `⬅ ${verb} LEFT`,
    right: (verb: string) => `${verb} RIGHT ➔`,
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
    preparing: 'Preparing the court…',
    loading: 'Loading the court…',
    feedback: {
      perfect: 'Perfect!',
      good: 'Good hit!',
    },
  },

  // --- Court menu ----------------------------------------------------------
  menu: {
    aria: 'Choose a game mode',
    title: 'Enter the Court',
    intro: 'Choose how you want to play.',
    playKiki: 'Play Kiki',
    challenge: (target: number) => `Kiki Challenge · ×${target} streak`,
    playBruno: 'Play Bruno',
    playBrunoLocked: 'Play Bruno · Locked',
    unlock: (streak: number, score: number) => `Reach a ×${streak} streak or ${score} points in one run to unlock Bruno.`,
    unlockBest: (streak: number, score: number) => `Best ×${streak} · ${score} pts`,
    playPvp: 'Play 1v1',
    back: 'Back',
    enterCourt: 'Enter Court',
    enterShipCourt: 'Enter Ship Court',
  },

  // --- 1v1 rooms -----------------------------------------------------------
  pvp: {
    title: 'Play 1v1',
    roomCode: 'Room Code',
    roomCodeAria: '1v1 room code',
    invite: 'Copy Invite Link',
    copied: 'Invite Link Copied ✓',
    waiting: 'Waiting for an opponent…',
    opponentReady: 'Your opponent is ready!',
    bothHere: 'Both players are here. Select Ready to start.',
    ready: 'Ready',
    readyDone: 'Ready ✓',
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
    earn: [
      'Racing a wheelchair, fishing and flying kites earn Xu.',
      'Finishing “A day in Bình Minh” pays 50 Xu.',
      'Spend Xu at the grocery, the pho shop and the cafe.',
    ],
  },

  // --- Game menu settings --------------------------------------------------
  settings: {
    open: 'Game menu',
    title: 'Game Menu',
    close: 'Close game menu',
    onlineNote: 'Online match continues while this menu is open.',
    characterStudio: 'Character Studio',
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
  },

  studio: {
    title: 'Character Studio', close: 'Close Character Studio',
    categoriesAria: 'Character categories',
    categories: { Face: 'Face', Skin: 'Skin', Hair: 'Hair', Top: 'Top', Bottom: 'Bottom', Shoes: 'Shoes', Dresses: 'Dresses', Accessories: 'Accessories' },
    optionsAria: (category: string) => `${category} options`, previewAria: 'Character preview',
    previewInstructions: '3D character. Drag to rotate or use the arrow keys.',
    loading: 'Loading preview…', unavailable: '3D preview unavailable', original: 'Club original', custom: 'Custom look',
    front: 'Front', back: 'Back', zoomOut: 'Zoom out', zoomIn: 'Zoom in', gender: 'Gender', genderNames: { male: 'Male', female: 'Female' },
    eyes: 'Eyes', eyeColor: 'Eye color', mouth: 'Mouth', eyebrows: 'Eyebrows', details: 'Details',
    freckles: 'Freckles', moustache: 'Moustache', beard: 'Beard', skinTone: 'Skin tone', style: 'Style',
    hairColor: 'Hair color', primaryColor: 'Primary color', accentColor: 'Accent color', color: 'Color',
    dressColor: 'Dress color', dressNote: 'A dress temporarily covers your top and bottom selections.',
    eyewear: 'Eyewear', headwear: 'Headwear', hairAccessories: 'Hair accessories', carry: 'Carry', backpack: 'Backpack',
    randomize: 'Randomize', reset: 'Reset', cancel: 'Cancel', save: 'Save look',
  },

  // --- Lobby ---------------------------------------------------------------
  lobby: {
    hint: (look: boolean) => look ? 'Mouse steers · WASD walks · Esc releases' : 'Click to look around · WASD walks',
    zoom: 'Camera zoom',
    recenter: 'Recentre the camera',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    gripOriginal: 'Use Original Grip',
    gripLilac: 'Use Lilac Grip',
    juice: 'Drink Orange Juice',
    nursing: 'Visit the nursing home',
    activities: 'Choose an activity',
    onTheWay: 'On the way…',
    quick: 'Quick Play',
    quickDetail: 'Solo vs Kiki',
    dock: 'Ship Court',
    dockDetail: 'Solo or online',
    fish: 'Fish',
    fishingSpot: 'Fishing Spot',
    playNow: 'Play now',
    fishDetail: 'Sunset Catch',
    race: 'Wheelchair Race',
    raceDetail: 'Grand Prix · Bình Minh',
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
    rank: (place: Place) => ['🥇 First place', '🥈 Second place', '🥉 Third place'][place - 1],
    desc: (place: Place) => [
      'First place! The elders clap and clap.',
      'Second place — the elders say you race well.',
      'Third place, next time you will take the win!',
    ][place - 1],
    coins: (coins: number) => `${coins} Xu`,
    playAgain: 'Play again',
    thanks: 'Thank the elders',
    countdown: 'Ready…',
    hud: (place: number, lap: number) => `🏁 Place ${place}/3 · Lap ${lap}/1`,
    underwater: ' · 🌊 Underwater',
    rock: ' · 🪨 Hit a rock!',
    edge: ' · ⚠ Edge!',
    quitAria: 'Leave the race',
    quit: '✕ Quit',
  },

  // --- Arcade hub ----------------------------------------------------------
  arcade: {
    aria: 'Bình Minh Arcade',
    title: 'Bình Minh Arcade',
    launch: 'Arcade',
    actions: 'Actions',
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
    sharedCity: 'Shared city',
    inviteDuel: 'Invite to Skyline Duel',
    leaveRoom: 'Leave room',
    keyboard: 'Keyboard settings',
    hideRude: (on: boolean) => `Hide rude gestures: ${on ? 'On' : 'Off'}`,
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
    games: { solo: 'Skyline · Solo', duel: 'Skyline · 1v1', board: 'Five in a Row' } as Record<'solo' | 'duel' | 'board', string>,
  },

  // --- Bình Minh City ------------------------------------------------------
  city: {
    chipTitle: 'Go to the quest stop',
    noPath: 'No path there yet',
    awake: 'Awake',
    sessionSport: 'Sports area',
    sessionStage: 'Bình Minh Stage',
    xuBalance: (xu: number) => `Xu balance ${xu}`,
    price: (price: number) => `${price} Xu`,
    notEnough: 'Not enough Xu',
    talk: 'Talk',
    board: 'Notice board',
    wish: 'Make a wish (1 Xu)',
    wishCost: 'Need 1 Xu to drop a wish into the pond.',
    arcadeAria: 'Arcade games',
    arcadeTitle: 'Arcade games',
    smashTitle: 'Smash practice',
    smashHint: 'Tap when the ring enters the green zone',
    smashGo: 'Smash!',
    stageTitle: 'Bình Minh Stage',
    stageHint: (beat: number, total: number) => `Beat ${beat}/${total} · tap inside the green zone`,
    stageGo: 'On the beat',
    dialogue: (name: string) => `Talk to ${name}`,
    giveBread: 'Give Bà Sáu the bánh mì',
    eat: 'Eat',
    next: 'Next',
    close: 'Close',
    toast: {
      garden: 'Cheer loudly for the elders!',
      kite: 'The kite flies high!',
      busWait: 'Waiting for the bus…',
      busArrived: 'The bus rolls past… and stops. Get on!',
      cooldown: 'Wait a moment',
      harvest: (xu: number) => `Harvested vegetables +${xu} Xu`,
      stage: (hits: number, total: number, xu: number) => `Stage: ${hits}/${total} beats · +${xu} Xu`,
      thanks: 'Bà Sáu says thanks for the bánh mì',
    },
    questDone: 'A day in Bình Minh complete',
    questIdle: 'A day in Bình Minh',
    beats: (hits: number, total: number) => `${hits}/${total} beats`,
    stops: {
      nursing: { label: 'Nursing home', pill: 'Visit the elders', tagline: 'Visit the home' },
      race: { label: 'Wheelchair race track', pill: 'Race with the elders', tagline: 'Start a race at the arena' },
      grocery: { label: 'Grocery', pill: 'Buy goods', tagline: 'Shopping' },
      pho: { label: 'Cô Ba’s pho shop', pill: 'Order pho', tagline: 'Eat pho' },
      square: { label: 'Square', pill: 'Notice board', tagline: 'A day in Bình Minh' },
      garden: { label: 'Little square', pill: 'Cheer the race', tagline: 'A spot to watch the sky race' },
      park: { label: 'Park', pill: 'Fly a kite', tagline: 'Play in the park' },
      'ba-sau': { label: 'Bà Sáu', pill: 'Talk', tagline: '' },
      'ong-tu': { label: 'Ông Tư', pill: 'Talk', tagline: '' },
      bin: { label: 'Bin', pill: 'Talk', tagline: '' },
      'chi-che': { label: 'Chị bán chè', pill: 'Talk', tagline: '' },
      bus: { label: 'Bus stop', pill: 'Wait for the bus', tagline: 'Bình Minh bus' },
      cho: { label: 'Bình Minh market', pill: 'Buy goods', tagline: 'Market at the top of the street' },
      'am-thuc': { label: 'Food street', pill: 'Buy food', tagline: 'Hot food' },
      'the-thao': { label: 'Sports area', pill: 'Practise smashes', tagline: 'Outdoor practice court' },
      'vuon-rau': { label: 'Vegetable garden', pill: 'Harvest vegetables', tagline: 'Garden behind the home' },
      'khu-dan-cu': { label: 'Neighbourhood', pill: 'Walk the street', tagline: 'Bình Minh houses' },
      'san-khau': { label: 'Stage', pill: 'Go on stage', tagline: 'Music and dancing' },
      'co-lan': { label: 'Cô Lan', pill: 'Talk', tagline: '' },
      'chu-bay': { label: 'Chú Bảy', pill: 'Talk', tagline: '' },
    } as Record<CityStop, StopCopy>,
    items: {
      'nuoc-cam': 'Orange juice',
      'banh-mi': 'Bánh mì',
      grip: 'Badminton grip',
      'keo-ba': 'Sweets for grandma',
      'cam-sanh': 'Sành oranges',
      'xoai': 'Mangoes',
      'hoa-cuc': 'Chrysanthemums',
      'keo-dua': 'Coconut candy',
      'banh-mi-stall': 'Bánh mì',
      che: 'Chè',
      'nuoc-mia': 'Sugarcane juice',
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
      keeper: { name: 'Anh Tuấn', lines: ['Time the smash right and it flies far.', 'Join me for table tennis when you are free.'] },
      'co-lan': { name: 'Cô Lan', lines: ['This neighbourhood is lively every afternoon.', 'Come by my house for tea.'] },
      'chu-bay': { name: 'Chú Bảy', lines: ['I just fixed the roof again.', 'My cat has run off again.'] },
    } as Record<NpcId, NpcCopy>,
    quests: {
      bread: 'Buy a bánh mì on the food street',
      deliver: 'Bring the bánh mì to Bà Sáu',
      kite: 'Fly a kite in the park',
      harvest: 'Harvest vegetables in the garden',
      stage: 'Keep the beat on stage',
      market: 'Shop at Bình Minh market',
      sport: 'Smash the shuttle in the sports area',
      race: 'Race a wheelchair with the elders',
    } as Record<QuestStepId, string>,
    greeting: {
      anhTi: ['You again! What are you buying today?', 'Spend your Bình Minh Xu, or save them up.', 'Cô Ba just cooked pho, it smells wonderful.'],
      market: ['The morning market is so lively!', 'The sành oranges were just picked.'],
      food: ['Have you eaten yet, dear?', 'Sugarcane juice is so cooling, drink up.'],
    },
    wishes: [
      'I wish tomorrow were as lovely as today.',
      'I wish Cô Ba would talk a little less... no, keep talking.',
      'I wish Sóng the cat would sit still.',
      'I wish the Xu in my pocket would multiply.',
    ],
    smash: ['Sweet smash!', 'What a powerful smash!', 'Right on the drop point!'],
    smashMiss: 'Missed, try again!',
    crowd: ['The crowd claps!', 'Wonderful!', 'Keep going!'],
    beatMiss: 'Off the beat!',
  },

  // --- Club rooms ----------------------------------------------------------
  club: {
    room: 'Club room',
    open: 'Club room',
    copyAria: (code: string, count: number, max: number) => `Room ${code} · ${count}/${max}. Copy invite link`,
    reconnecting: 'Reconnecting…',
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
}

export type Copy = Widen<typeof en>

const vi: Copy = {
  brand: { name: 'BADMINTON', subtitle: 'ARCADE' },

  lane: { left: 'trái', right: 'phải', center: 'giữa' },
  side: { left: 'trái', right: 'phải' },

  review: {
    reason: {
      position: 'Sai vị trí',
      early: 'Chạm quá sớm',
      late: 'Chạm quá muộn',
      untouched: 'Không chạm',
    },
    tip: {
      position: 'Vuốt trái hoặc phải để vào đúng làn.',
      early: 'Chờ vòng cạnh vợt sáng lên đã.',
      late: 'Chạm sớm hơn, ngay khi vòng sáng.',
      untouched: 'Khi vòng sáng lên, chạm về phía bạn muốn nhắm.',
    },
    missReplay: 'Xem lại pha lỗi',
    openCornerWinner: 'Điểm góc mở',
    replayLine: (rate: number, rally: number, shot: number) => `×${rate} · Pha ${rally}, cú ${shot}`,
    idealTap: 'Chạm chuẩn',
    actualTap: 'Chạm thực tế',
    noTap: 'Không chạm',
    onTime: 'Đúng lúc',
    earlyBy: (ms: number) => `Sớm ${ms} ms`,
    lateBy: (ms: number) => `Muộn ${ms} ms`,
  },

  hud: {
    matchAria: 'Trạng thái trận 1v1',
    ping: 'PING',
    opponent: 'ĐỐI THỦ',
    online: 'Trực tuyến',
    disconnected: 'Mất kết nối',
    points: 'ĐIỂM',
    streak: 'CHUỖI',
    arenaStreak: 'Chuỗi',
    lives: 'MẠNG',
    pointsAria: (points: number) => `Số điểm: ${points}`,
    streakAria: (streak: number) => `Chuỗi hiện tại: ${streak}`,
    livesAria: (left: number, max: number) => `Số mạng còn lại: ${left} trên ${max}`,
    tierAria: (label: string) => `Cấp độ khó ${label}`,
    tierTip: (tier: Tier) => tier === 2 ? 'Cửa thời gian hẹp hơn từ chuỗi ×10'
      : tier === 1 ? 'Điểm nhân đôi từ chuỗi ×5' : 'Đạt ×5 để nhân đôi điểm',
    streakGoal: (progress: number, target: number) => `Mục tiêu chuỗi · ${progress}/${target}`,
    challenge: (progress: number, target: number) => `Thử thách Kiki · ${progress}/${target}`,
    chargeAria: (charge: number) => `Nạp Fire Smash: ${charge} trên 3`,
    arenaAria: (lobby: boolean) => lobby ? 'Câu lạc bộ cầu lông 3D' : 'Sân cầu lông 3D',
    receive: 'Vuốt hoặc dùng phím mũi tên trái phải để đổi làn. Chạm trái hoặc phải để đánh về góc đó.',
    receivePvp: 'Bạn tự vào vị trí. Khi vòng sáng lên, chạm trái hoặc phải để nhắm tới đó.',
    hit: 'Đánh',
    hitLeft: 'Đánh về góc trái',
    hitRight: 'Đánh về góc phải',
    status: {
      runOver: 'Hết lượt!',
      newHighScore: 'Điểm cao mới!',
      points: (points: number) => `${points} điểm.`,
      newStreakRecord: 'Kỷ lục chuỗi mới!',
      bruno: 'Đã mở khoá Bruno.',
    },
  },

  cue: {
    tap: 'CHẠM!',
    tapToHit: 'CHẠM ĐỂ ĐÁNH!',
    inPosition: 'ĐÚNG VỊ TRÍ ✓',
    ring: 'Chạm khi vòng sáng lên',
    swipe: 'VUỐT',
    drag: 'KÉO',
    backToCenter: 'VỀ GIỮA SÂN',
    left: (verb: string) => `⬅ ${verb} SANG TRÁI`,
    right: (verb: string) => `${verb} SANG PHẢI ➔`,
    aimCorner: (side: Side) => side === 'left'
      ? 'Nhắm biên trái · Cú hoàn hảo được thêm điểm'
      : 'Nhắm biên phải · Cú hoàn hảo được thêm điểm',
  },

  rally: {
    drive: (lane: string) => `Đường cầu nhanh! · ${lane}`,
    drop: (rival: string) => `${rival} bỏ nhỏ!`,
    cross: (rival: string, lane: string) => `${rival} đánh chéo sân · ${lane}`,
    lift: (rival: string) => `${rival} đẩy sâu!`,
    fireSmash: (gain: number) => `FIRE SMASH! +${gain}`,
    clutch: (gain: number) => `Cứu phút chót! +${gain}`,
    openCorner: (gain: number) => `Hoàn hảo · Mở góc +${gain}`,
    perfect: (gain: number) => `Hoàn hảo · +${gain}`,
    shortReturn: (gain: number) => `Tốt · Trả ngắn +${gain}`,
    good: (gain: number) => `Tốt · +${gain}`,
    livesLeft: (reason: string, lives: number) => `${reason} · còn ${lives} mạng`,
    rivalWins: (reason: string, rival: string) => `${reason} · ${rival} thắng lượt này`,
    runOver: (rival: string) => `Hết lượt · ${rival} thắng`,
    tier: { 0: 'Khởi động', 1: 'Vào guồng', 2: 'Áp lực' },
    cornersGoal: 'Ăn 3 điểm góc mở',
    chainGoal: (target: number) => `Giữ chuỗi ×${target}`,
    fireGoal: 'Tung một cú Fire Smash',
    fireHighlight: (points?: number) => `Fire Smash${points !== undefined ? ` · +${points}` : ''}`,
    fireCountHighlight: (count: number) => `Fire Smash ×${count}`,
    cornerHighlight: (side: Side | undefined, points?: number) =>
      `Điểm góc ${side === 'left' ? 'trái' : 'phải'}${points !== undefined ? ` · +${points}` : ''}`,
    clutchHighlight: 'Cứu phút chót',
  },

  result: {
    win: 'Bạn thắng!',
    lose: 'Bạn thua!',
    streakLine: (streak: number) => `Chuỗi ${streak} pha cầu`,
    disconnect: (won: boolean) => won ? 'Đối thủ đã rời phòng hoặc mất kết nối.' : 'Bạn đã mất kết nối.',
    missQuality: (opponent: boolean, quality: string) =>
      `${opponent ? 'Đối thủ' : 'Bạn'} ${quality === 'early' ? 'chạm quá sớm.'
        : quality === 'late' ? 'chạm quá muộn.' : 'đã bỏ lỡ quả cầu.'}`,
    rematch: 'Đấu lại',
    waitingOpponent: 'Đang chờ đối thủ…',
    backToLobby: 'Về sảnh',
    newHighScore: 'Điểm cao mới!',
    runOver: 'Hết lượt!',
    points: 'điểm',
    highScore: (best: number) => `Điểm cao ${best}`,
    newBadge: 'Mới',
    runHighlight: (highlight: string) => `Điểm nhấn lượt chơi · ${highlight}`,
    newStreakRecord: 'Kỷ lục chuỗi mới!',
    bestStreak: 'Chuỗi hay nhất',
    returns: 'Pha trả',
    perfect: 'Hoàn hảo',
    goalReached: (next: number) => `Đạt mục tiêu · Tiếp: chuỗi ×${next}`,
    goalShort: (target: number, short: number) => `Mục tiêu chuỗi ×${target} · còn thiếu ${short}`,
    challengeLine: (done: boolean, progress: number, target: number) =>
      `Thử thách Kiki · ${done ? 'Hoàn thành' : 'Chưa xong'} · chuỗi ${progress}/${target}`,
    runGoals: 'Mục tiêu lượt chơi',
    goalTitle: (label: string, progress: number, target: number) => `${label}: ${progress}/${target}`,
    goalAria: (label: string, done: boolean, progress: number, target: number) =>
      `${label}: ${done ? 'đã xong' : 'đang làm'}, ${progress} trên ${target}`,
    brunoUnlocked: 'ĐÃ MỞ KHOÁ BRUNO · chọn anh ấy trong menu sân',
    miss: 'Lỗi: ',
    retryChallenge: 'Thử lại thách đấu',
    playAgain: 'Chơi lại',
    backToDeck: 'Về sân trên tàu',
    backToClub: 'Về câu lạc bộ',
    loadFailed: 'Không tải được sân 3D. Hãy kiểm tra WebGL rồi tải lại trang.',
    preparing: 'Đang chuẩn bị sân…',
    loading: 'Đang tải sân…',
    feedback: {
      perfect: 'Hoàn hảo!',
      good: 'Đánh tốt!',
    },
  },

  menu: {
    aria: 'Chọn chế độ chơi',
    title: 'Vào sân',
    intro: 'Chọn cách bạn muốn chơi.',
    playKiki: 'Đấu với Kiki',
    challenge: (target: number) => `Thử thách Kiki · chuỗi ×${target}`,
    playBruno: 'Đấu với Bruno',
    playBrunoLocked: 'Đấu với Bruno · Đang khoá',
    unlock: (streak: number, score: number) => `Đạt chuỗi ×${streak} hoặc ${score} điểm trong một lượt để mở khoá Bruno.`,
    unlockBest: (streak: number, score: number) => `Hay nhất ×${streak} · ${score} điểm`,
    playPvp: 'Đấu 1v1',
    back: 'Quay lại',
    enterCourt: 'Vào sân',
    enterShipCourt: 'Vào sân trên tàu',
  },

  pvp: {
    title: 'Đấu 1v1',
    roomCode: 'Mã phòng',
    roomCodeAria: 'Mã phòng 1v1',
    invite: 'Sao chép lời mời',
    copied: 'Đã sao chép lời mời ✓',
    waiting: 'Đang chờ đối thủ…',
    opponentReady: 'Đối thủ đã sẵn sàng!',
    bothHere: 'Cả hai đã vào phòng. Chọn Sẵn sàng để bắt đầu.',
    ready: 'Sẵn sàng',
    readyDone: 'Sẵn sàng ✓',
    leaveRoom: 'Rời phòng',
    createRoom: 'Tạo phòng',
    joinRoom: 'Vào phòng',
    roomLabel: 'Mã phòng',
    roomPlaceholder: 'AB23',
    intro: 'Tạo phòng hoặc nhập mã để chơi cùng bạn bè.',
    connecting: 'Đang kết nối tới máy chủ…',
    connectFailed: 'Không kết nối được tới máy chủ.',
    invalidCode: 'Nhập mã phòng 4 ký tự (không dùng 0, O, 1 hay I).',
    joining: (code: string) => `Đang vào phòng ${code}…`,
    inviteLink: (url: string) => `Lời mời: ${url}`,
    filledIn: (code: string) => `Đã điền mã phòng ${code}. Chọn Vào phòng để kết nối.`,
    start: 'BẮT ĐẦU!',
    serverErrors: {
      rateLimited: 'Quá nhiều yêu cầu. Thử lại sau giây lát.',
      rateLimitedClosed: 'Quá nhiều yêu cầu. Đã ngắt kết nối.',
      roomNotFound: (code: string) => `Không tìm thấy phòng ${code}.`,
      roomFull: (code: string) => `Phòng ${code} đã đầy.`,
      notInRoom: 'Bạn chưa ở trong phòng nào.',
      alreadyInRoom: 'Bạn đã ở trong phòng này.',
      notReady: 'Phòng chưa sẵn sàng.',
      rematchAfterMatch: 'Bạn có thể xin đấu lại sau khi trận đấu kết thúc.',
    },
  },

  wallet: {
    aria: (xu: number) => `Ví ${xu} Xu`,
    title: 'Ví Bình Minh',
    close: 'Đóng',
    earn: [
      'Đua xe lăn, câu cá và thả diều có thưởng Xu.',
      'Hoàn thành “Một ngày ở Bình Minh” được 50 Xu.',
      'Tiêu Xu ở tạp hoá, quán phở và cà phê.',
    ],
  },

  settings: {
    open: 'Menu trò chơi',
    title: 'Menu trò chơi',
    close: 'Đóng menu trò chơi',
    onlineNote: 'Trận trực tuyến vẫn tiếp tục khi menu này đang mở.',
    characterStudio: 'Studio nhân vật',
    customize: 'Tùy chỉnh',
    movement: 'Điều khiển',
    swipe: 'Vuốt',
    drag: 'Kéo',
    movementAria: (swipe: boolean) => `Điều khiển: ${swipe ? 'vuốt giữa các làn' : 'kéo tự do'}`,
    sound: 'Âm thanh',
    effects: 'Hiệu ứng',
    on: 'Bật',
    off: 'Tắt',
    reduced: 'Tắt vì thiết bị của bạn đang bật giảm chuyển động',
    fullscreen: 'Toàn màn hình',
    unavailable: 'Không khả dụng',
    enterFullscreen: 'Bật toàn màn hình',
    exitFullscreen: 'Thoát toàn màn hình',
    fullscreenUnavailable: 'Không hỗ trợ toàn màn hình',
    fullscreenUnavailableMessage: 'Trình duyệt này không hỗ trợ toàn màn hình.',
    fullscreenBlockedMessage: 'Toàn màn hình bị chặn. Hãy cho phép trong cài đặt trình duyệt.',
    resume: 'Tiếp tục',
    language: 'Ngôn ngữ',
    languageAria: (name: string) => `Ngôn ngữ: ${name}`,
  },

  studio: {
    title: 'Studio nhân vật', close: 'Đóng Studio nhân vật',
    categoriesAria: 'Danh mục nhân vật',
    categories: { Face: 'Khuôn mặt', Skin: 'Da', Hair: 'Tóc', Top: 'Áo', Bottom: 'Quần', Shoes: 'Giày', Dresses: 'Váy', Accessories: 'Phụ kiện' },
    optionsAria: (category: string) => `Tùy chọn ${category.toLowerCase()}`, previewAria: 'Xem trước nhân vật',
    previewInstructions: 'Nhân vật 3D. Kéo để xoay hoặc dùng phím mũi tên.',
    loading: 'Đang tải bản xem trước…', unavailable: 'Không thể xem trước 3D', original: 'Nhân vật câu lạc bộ', custom: 'Ngoại hình tùy chỉnh',
    front: 'Trước', back: 'Sau', zoomOut: 'Thu nhỏ', zoomIn: 'Phóng to', gender: 'Giới tính', genderNames: { male: 'Nam', female: 'Nữ' },
    eyes: 'Mắt', eyeColor: 'Màu mắt', mouth: 'Miệng', eyebrows: 'Lông mày', details: 'Chi tiết',
    freckles: 'Tàn nhang', moustache: 'Ria mép', beard: 'Râu', skinTone: 'Tông da', style: 'Kiểu',
    hairColor: 'Màu tóc', primaryColor: 'Màu chính', accentColor: 'Màu nhấn', color: 'Màu sắc',
    dressColor: 'Màu váy', dressNote: 'Váy sẽ tạm che áo và quần đã chọn.',
    eyewear: 'Kính', headwear: 'Đồ đội đầu', hairAccessories: 'Phụ kiện tóc', carry: 'Mang theo', backpack: 'Ba lô',
    randomize: 'Ngẫu nhiên', reset: 'Đặt lại', cancel: 'Hủy', save: 'Lưu ngoại hình',
  },

  lobby: {
    hint: (look: boolean) => look ? 'Chuột để xoay · WASD để đi · Esc để thả' : 'Bấm để nhìn quanh · WASD để đi',
    zoom: 'Thu phóng camera',
    recenter: 'Căn lại camera',
    zoomOut: 'Thu nhỏ',
    zoomIn: 'Phóng to',
    gripOriginal: 'Dùng cán cầu gốc',
    gripLilac: 'Dùng cán cầu Lilac',
    juice: 'Uống nước cam',
    nursing: 'Thăm viện dưỡng lão',
    activities: 'Chọn hoạt động',
    onTheWay: 'Đang tới…',
    quick: 'Chơi nhanh',
    quickDetail: 'Một mình với Kiki',
    dock: 'Sân trên tàu',
    dockDetail: 'Một mình hoặc trực tuyến',
    fish: 'Câu cá',
    fishingSpot: 'Điểm câu cá',
    playNow: 'Chơi ngay',
    fishDetail: 'Sunset Catch',
    race: 'Đua xe lăn',
    raceDetail: 'Grand Prix · Bình Minh',
  },

  nursing: {
    aria: 'Viện dưỡng lão Bình Minh',
    kicker: 'Khu phố Bình Minh',
    title: 'Viện dưỡng lão Bình Minh',
    body: '34 cụ đang an cư nơi cuối phố. Sân vườn có ghế đá, giàn hoa và một cụ đang ngồi hóng nắng, vẫy tay chào bạn.',
    schedule: [
      '6:00 — Lớp dưỡng sinh ngoài vườn',
      '15:00 — Tiệc trà, nghe nhạc xưa',
      '17:30 — Cả viện ra sân ngắm hoàng hôn',
    ],
    close: 'Chào các cụ, hẹn gặp lại',
  },

  race: {
    aria: 'Kết quả đường đua xe lăn Bình Minh',
    kicker: 'Đường đua xe lăn Bình Minh',
    rank: (place: Place) => ['🥇 Hạng nhất', '🥈 Hạng nhì', '🥉 Hạng ba'][place - 1],
    desc: (place: Place) => [
      'Nhất luôn! Các cụ vỗ tay rần rần.',
      'Về nhì — các cụ khen đua giỏi lắm.',
      'Về ba, lần sau mình nhất định nhất!',
    ][place - 1],
    coins: (coins: number) => `${coins} xu`,
    playAgain: 'Chơi lại',
    thanks: 'Cảm ơn các cụ',
    countdown: 'Sẵn sàng...',
    hud: (place: number, lap: number) => `🏁 Hạng ${place}/3 · Vòng ${lap}/1`,
    underwater: ' · 🌊 Dưới biển',
    rock: ' · 🪨 Đụng đá!',
    edge: ' · ⚠ Chạm mép!',
    quitAria: 'Thoát khỏi đường đua',
    quit: '✕ Thoát',
  },

  arcade: {
    aria: 'Bình Minh Arcade',
    title: 'Bình Minh Arcade',
    launch: 'Arcade',
    actions: 'Hành động',
    friend: 'Bạn',
    friendInvite: 'Bạn · Mời',
    talk: (name: string) => `Nói chuyện · ${name}`,
    pairLine: (code: string, online: number) => `${code} · ${online}/2`,
    matchLine: (code: string, role: string, online: number) => `${code} · ${role} · ${online}/2`,
    acceptDuel: 'Nhận lời đấu',
    cancelInvite: 'Huỷ lời mời',
    decline: 'Từ chối',
    loading: 'Đang tải…',
    host: 'Chủ phòng',
    guest: 'Khách',
    sharedCity: 'Thành phố chung',
    inviteDuel: 'Mời đấu Skyline',
    leaveRoom: 'Rời phòng',
    keyboard: 'Cài đặt bàn phím',
    hideRude: (on: boolean) => `Ẩn động tác thô: ${on ? 'Bật' : 'Tắt'}`,
    controls: 'Phím điều khiển',
    pressKey: 'Bấm phím…',
    swap: (a: string, b: string) => `Đổi ${a} với ${b}?`,
    restore: 'Khôi phục mặc định',
    modes: { City: 'Thành phố', Race: 'Đua xe', Badminton: 'Cầu lông', Skyline: 'Skyline', Board: 'Cờ' },
    bindings: {
      Forward: 'Tiến', Back: 'Lùi', Left: 'Trái', Right: 'Phải', Interact: 'Tương tác',
      Jump: 'Nhảy', Punch: 'Đấm', Slap: 'Tát', Dance: 'Khiêu vũ', Spin: 'Xoay',
      'Push-up': 'Chống đẩy', 'Middle finger': 'Ngón giữa', Arcade: 'Arcade',
      Boost: 'Tăng tốc', Drop: 'Thả', Up: 'Lên', Down: 'Xuống', Place: 'Đặt', Undo: 'Hoàn tác',
    },
    gestures: {
      Jump: 'Nhảy', Punch: 'Đấm', Slap: 'Tát', Dance: 'Khiêu vũ', Spin: 'Xoay',
      'Push-up': 'Chống đẩy', 'Middle finger': 'Ngón giữa',
    },
    stop: 'Dừng',
    share: 'Chia sẻ mã bốn ký tự với bạn bè.',
    createRoom: 'Tạo phòng',
    join: 'Vào',
    roomCode: 'Mã phòng',
    connecting: 'Đang kết nối…',
    reconnecting: 'Đang kết nối lại…',
    connectionLost: 'Mất kết nối. Thử lại nhé.',
    serverEnd: {
      'Check room code and game type': 'Hãy kiểm tra mã phòng và loại trò chơi',
      'Room full or expired': 'Phòng đã đầy hoặc đã hết hạn',
      'Opponent left · win by forfeit': 'Đối thủ đã rời phòng · bạn thắng do bỏ cuộc',
      'Opponent disconnected · win by forfeit': 'Đối thủ mất kết nối · bạn thắng do bỏ cuộc',
      'Room closed': 'Phòng đã đóng',
    },
    duel: 'Skyline Duel',
    duelIntro: '20 lượt thả · mỗi lượt bốn giây. Xếp giữa sàn để ăn chuỗi.',
    waitingFriend: 'Đang chờ bạn…',
    ready: 'Sẵn sàng',
    leaveForfeit: 'Rời phòng & xử thua',
    close: 'Đóng',
    back: 'Quay lại',
    reply: ['Ối!', 'Này!', 'Ái!', 'Nhảy nào!', 'Chóng mặt!', 'Một, hai, ba…', 'Không hay đâu.'],
    performed: (who: string, reply: string) => `${who} · ${reply}`,
    // The mini-games keep their own names: their screens are English today.
    games: { solo: 'Skyline · Solo', duel: 'Skyline · 1v1', board: 'Five in a Row' },
  },

  city: {
    chipTitle: 'Đi tới nơi làm nhiệm vụ',
    noPath: 'Chưa có đường tới đó',
    awake: 'Tỉnh táo',
    sessionSport: 'Khu thể thao',
    sessionStage: 'Sân khấu Bình Minh',
    xuBalance: (xu: number) => `Số Xu ${xu}`,
    price: (price: number) => `${price} Xu`,
    notEnough: 'Thiếu Xu',
    talk: 'Nói chuyện',
    board: 'Bảng tin',
    wish: 'Ước nguyện (1 Xu)',
    wishCost: 'Cần 1 Xu để thả xuống hồ.',
    arcadeAria: 'Trò chơi arcade',
    arcadeTitle: 'Trò chơi arcade',
    smashTitle: 'Tập đập cầu',
    smashHint: 'Bấm khi vòng vào vùng xanh',
    smashGo: 'Đập!',
    stageTitle: 'Sân khấu Bình Minh',
    stageHint: (beat: number, total: number) => `Nhịp ${beat}/${total} · bấm đúng vùng xanh`,
    stageGo: 'Theo nhịp',
    dialogue: (name: string) => `Nói chuyện với ${name}`,
    giveBread: 'Đưa bánh mì cho bà',
    eat: 'Ăn',
    next: 'Tiếp',
    close: 'Đóng',
    toast: {
      garden: 'Cổ vũ thật nhiệt cho các cụ!',
      kite: 'Diều bay cao!',
      busWait: 'Chờ xe...',
      busArrived: 'Xe buýt chạy ngang... rồi dừng. Lên thôi!',
      cooldown: 'Chờ chút nhé',
      harvest: (xu: number) => `Hái được rau +${xu} Xu`,
      stage: (hits: number, total: number, xu: number) => `Sân khấu: ${hits}/${total} nhịp · +${xu} Xu`,
      thanks: 'Bà Sáu cảm ơn bánh mì của cháu',
    },
    questDone: 'Đã xong Một ngày ở Bình Minh',
    questIdle: 'Một ngày ở Bình Minh',
    beats: (hits: number, total: number) => `${hits}/${total} nhịp`,
    stops: {
      nursing: { label: 'Viện dưỡng lão', pill: 'Thăm các cụ', tagline: 'Thăm viện' },
      race: { label: 'Sân đua xe lăn', pill: 'Đua xe cùng các cụ', tagline: 'Vào đấu trường là hiện nút đua' },
      grocery: { label: 'Tạp hoá', pill: 'Mua đồ', tagline: 'Mua sắm' },
      pho: { label: 'Quán phở Cô Ba', pill: 'Gọi phở', tagline: 'Ăn phở' },
      square: { label: 'Quảng trường', pill: 'Bảng tin', tagline: 'Một ngày ở Bình Minh' },
      garden: { label: 'Quảng trường nhỏ', pill: 'Ngắm cổ vũ', tagline: 'Chỗ đứng xem đua trên trời' },
      park: { label: 'Công viên', pill: 'Thả diều', tagline: 'Chơi ở công viên' },
      'ba-sau': { label: 'Bà Sáu', pill: 'Nói chuyện', tagline: '' },
      'ong-tu': { label: 'Ông Tư', pill: 'Nói chuyện', tagline: '' },
      bin: { label: 'Bin', pill: 'Nói chuyện', tagline: '' },
      'chi-che': { label: 'Chị bán chè', pill: 'Nói chuyện', tagline: '' },
      bus: { label: 'Bến xe buýt', pill: 'Đợi xe', tagline: 'Xe buýt Bình Minh' },
      cho: { label: 'Chợ Bình Minh', pill: 'Mua đồ', tagline: 'Chợ đầu phố' },
      'am-thuc': { label: 'Phố ẩm thực', pill: 'Mua ăn', tagline: 'Đồ ăn nóng' },
      'the-thao': { label: 'Khu thể thao', pill: 'Tập đập cầu', tagline: 'Sân tập ngoài trời' },
      'vuon-rau': { label: 'Vườn rau', pill: 'Hái rau', tagline: 'Vườn sau viện' },
      'khu-dan-cu': { label: 'Khu dân cư', pill: 'Dạo phố', tagline: 'Nhà dân Bình Minh' },
      'san-khau': { label: 'Sân khấu', pill: 'Lên sân khấu', tagline: 'Nhạc và khiêu vũ' },
      'co-lan': { label: 'Cô Lan', pill: 'Nói chuyện', tagline: '' },
      'chu-bay': { label: 'Chú Bảy', pill: 'Nói chuyện', tagline: '' },
    },
    items: {
      'nuoc-cam': 'Nước cam',
      'banh-mi': 'Bánh mì',
      grip: 'Grip cầu lông',
      'keo-ba': 'Kẹo cho bà',
      'cam-sanh': 'Cam sành',
      xoai: 'Xoài',
      'hoa-cuc': 'Hoa cúc',
      'keo-dua': 'Kẹo dừa',
      'banh-mi-stall': 'Bánh mì',
      che: 'Chè',
      'nuoc-mia': 'Nước mía',
    },
    pho: {
      bo: { name: 'Phở bò', gossip: 'Cô Ba: bò hôm nay tươi lắm nghe.' },
      ga: { name: 'Phở gà', gossip: 'Cô Ba: gà thả vườn đó nha.' },
      'dac-biet': { name: 'Phở đặc biệt', gossip: 'Cô Ba: ăn đặc biệt là chắc bụng.' },
    },
    npc: {
      'anh-ti': { name: 'Anh Tí', lines: ['Mua gì cũng được, miễn có Xu.', 'Bánh mì mới ra lò đó nha.'] },
      'co-ba': { name: 'Cô Ba', lines: ['Phở nóng hổi, ăn liền đi.', 'Hôm nay ai cũng khen nước dùng.'] },
      may: { name: 'Mây', lines: ['Ngồi đây ngắm phố cho vui.', 'Cà phê sữa đá đúng gu chưa?'] },
      'ba-sau': { name: 'Bà Sáu', lines: ['Bánh mì thơm quá, cảm ơn cháu.', 'Ngày xưa bà cũng đánh cầu giỏi.'] },
      'cu-hung': { name: 'Cụ Hùng', lines: ['Ngồi đây hóng nắng là đủ vui.', 'Cháu có nghe chuyện ông Tư chưa?'] },
      'ong-tu': { name: 'Ông Tư', lines: ['Chiếu tướng! ... À, cháu né được.', 'Đánh cờ với ông một ván nhé?'] },
      bin: { name: 'Bin', lines: ['Đá quả bóng giúp em với!', 'Em chạy nhanh nhất xóm đó.'] },
      'chi-che': { name: 'Chị bán chè', lines: ['Chè sen mát lắm, ghé ăn nhé.', 'Xe chị đi chậm thôi, theo kịp mà.'] },
      keeper: { name: 'Anh Tuấn', lines: ['Đập cầu đúng lúc là bay xa lắm.', 'Rảnh thì đấu ping-pong với anh.'] },
      'co-lan': { name: 'Cô Lan', lines: ['Xóm này chiều nào cũng rộn ràng.', 'Ghé nhà cô uống trà nhé.'] },
      'chu-bay': { name: 'Chú Bảy', lines: ['Chú mới sửa lại mái nhà.', 'Con mèo nhà chú lại trốn mất rồi.'] },
    },
    quests: {
      bread: 'Mua bánh mì ở phố ẩm thực',
      deliver: 'Mang bánh cho bà Sáu',
      kite: 'Thả diều ở công viên',
      harvest: 'Hái rau ở vườn rau',
      stage: 'Đánh nhịp trên sân khấu',
      market: 'Mua sắm ở chợ Bình Minh',
      sport: 'Đập cầu ở khu thể thao',
      race: 'Đua xe lăn cùng các cụ',
    },
    greeting: {
      anhTi: ['Lại là bạn! Hôm nay mua gì?', 'Xu Bình Minh tiêu không hết thì để dành nhé.', 'Cô Ba mới nấu phở, thơm lắm đó.'],
      market: ['Chợ sớm đông vui ghê!', 'Cam sành mới hái đó nha.'],
      food: ['Ăn gì chưa cháu?', 'Nước mía mát lắm, uống đi.'],
    },
    wishes: [
      'Ước gì mai trời lại đẹp như hôm nay.',
      'Ước gì cô Ba bớt nói một chút... thôi, cứ nói.',
      'Ước gì mèo Sóng chịu ngồi yên.',
      'Ước gì Xu trong túi tự sinh ra.',
    ],
    smash: ['Đập cầu ngon!', 'Cú đập uy lực!', 'Đúng điểm rơi!'],
    smashMiss: 'Hụt rồi, thử lại!',
    crowd: ['Khán giả vỗ tay!', 'Hay quá!', 'Tiếp đi!'],
    beatMiss: 'Lệch nhịp rồi!',
  },

  club: {
    room: 'Phòng câu lạc bộ',
    open: 'Phòng câu lạc bộ',
    copyAria: (code: string, count: number, max: number) => `Phòng ${code} · ${count}/${max}. Sao chép lời mời`,
    reconnecting: 'Đang kết nối lại…',
    inviteCopied: 'Đã sao chép lời mời',
    copyPrompt: 'Sao chép lời mời này',
    leave: 'Rời phòng',
    close: 'Đóng',
    join: 'Vào phòng',
    create: 'Tạo phòng',
    displayName: 'Tên hiển thị',
    nameHint: '2–16 ký tự',
    roomCode: 'Mã phòng',
    codeHint: '4–6 ký tự',
    joinRoom: 'Vào phòng',
    createRoom: 'Tạo phòng',
    connecting: 'Đang kết nối…',
    connectFailed: 'Không kết nối được phòng câu lạc bộ. Thử lại nhé.',
    errors: {
      INVALID_NAME: 'Nhập tên hiển thị từ 2 đến 16 ký tự.',
      INVALID_CODE: 'Nhập mã phòng từ 4 đến 6 ký tự (không dùng I, O, 0 hay 1).',
      NAME_TAKEN: 'Tên này đã có người dùng. Thử tên khác nhé.',
      ROOM_FULL: 'Phòng đã đủ người (8/8).',
      ROOM_NOT_FOUND: 'Không tìm thấy phòng. Kiểm tra mã hoặc tạo phòng mới.',
      RATE_LIMITED: 'Quá nhiều yêu cầu. Thử lại sau ít phút.',
    },
  },
}

export const copyFor: Record<Locale, Copy> = { en, vi }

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
