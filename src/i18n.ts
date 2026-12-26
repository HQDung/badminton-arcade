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

  // --- Boot splash ----------------------------------------------------------
  // The screen that holds the first paint while the 3D world builds up: a
  // poster slideshow, the label of the step that is running, and one tip.
  splash: {
    loadingLabel: 'LOADING',
    stage: { chunk: 'Downloading the city', warm: 'Setting the court' } as Record<SplashStage, string>,
    slides: {
      plaza: { kicker: 'PLAZA', title: 'Bình Minh at dusk' },
      pier: { kicker: 'SUNSET CATCH', title: 'Harbor Pier' },
      court: { kicker: 'SHIP COURT', title: 'First serve' },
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
    intro: 'Choose how you want to play.',
    playKiki: 'Quick Play · Kiki',
    challenge: (target: number) => `Kiki Challenge · ×${target} streak`,
    playBruno: 'Play Bruno',
    playBrunoLocked: 'Play Bruno · Locked',
    unlock: (streak: number, score: number) => `Reach a ×${streak} streak or ${score} points in one run to unlock Bruno.`,
    unlockBest: (streak: number, score: number) => `Best ×${streak} · ${score} pts`,
    playPvp: 'Court 1v1',
    back: 'Back',
    enterCourt: 'Enter Court',
    enterShipCourt: 'Enter Ship Court',
    tabs: { play: 'Play', city: 'Map', arcade: 'Arcade', settings: 'Settings' },
    tabsAria: 'Menu sections',
  },

  // --- 1v1 rooms -----------------------------------------------------------
  pvp: {
    title: 'Court 1v1',
    chip: (code: string) => `Room ${code}`,
    chipAria: (code: string) => `Room ${code}. Open room`,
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
      'Filling all 7 stamps in the Bình Minh Stamp Book pays 50 Xu.',
      'Spend Xu at the grocery, the pho shop and the cafe.',
    ],
  },

  // --- Game menu settings --------------------------------------------------
  settings: {
    open: 'Menu',
    title: 'Menu',
    close: 'Close menu',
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
    resetCamera: 'Reset camera',
    frights: 'Cemetery frights',
    frightsFull: 'Full',
    frightsSoft: 'Gentle',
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
  // --- Casilô: model viewer & floor directory (model-only phase) -----------
  casilo: {
    title: 'Casilô', kicker: 'Bình Minh City · 3D venue & floor directory',
    menuTitle: 'Casilô · 3D model', openHint: 'Four floors · Eleven games',
    open: 'Open Casilô 3D model and floor directory', close: 'Close Casilô',
    previewAria: 'Casilô 3D model preview', directoryAria: 'Casilô floor directory',
    viewsAria: 'Choose the exterior or a floor', cameraAria: 'Model camera controls',
    previewInstructions: '3D model of Casilô. Drag to rotate, scroll or pinch to zoom, or use the arrow keys, plus and minus.',
    loading: 'Loading 3D model…', ready: 'Forma 3D model',
    fallback: 'Simplified fallback — 3D model file unavailable',
    unavailable: '3D preview unavailable on this device',
    rotateLeft: 'Rotate left', rotateRight: 'Rotate right', tiltUp: 'Tilt up', tiltDown: 'Tilt down',
    zoomOut: 'Zoom out', zoomIn: 'Zoom in', resetView: 'Reset view',
    exterior: 'Exterior',
    floorTabs: { lobby: 'Lobby', 'floor-1': 'Floor 1', 'floor-2': 'Floor 2', 'floor-3': 'Floor 3' },
    floorNames: { lobby: 'Lobby — Sảnh Mơ', 'floor-1': 'Floor 1 — Tầng Bạn', 'floor-2': 'Floor 2 — Tầng Thẩm', 'floor-3': 'Floor 3 — Tầng Động' },
    clearHeight: (metres: number) => `${metres.toFixed(1)} m ceiling`,
    floorGamesAria: (floor: string) => `${floor} game rooms`,
    gameRow: (game: string, soon: string) => `${game} — ${soon}`,
    comingSoon: 'Coming soon',
    games: {
      'xi-dach': 'Xì dách', holdem: "Heads-up Hold'em", 'tien-len': 'Tiến lên', chess: 'Chess', xiangqi: 'Cờ tướng',
      bowling: 'Compact ten-pin bowling', pool: '8-ball pool', darts: 'Darts 501', dominoes: 'Dominoes', carrom: 'Carrom', 'air-hockey': 'Air hockey',
    },
    gameIcons: {
      'xi-dach': '♠', holdem: '♣', 'tien-len': '♦', chess: '♚', xiangqi: '帥',
      bowling: '🎳', pool: '8', darts: '◎', dominoes: '▦', carrom: '●', 'air-hockey': '◉',
    },
    bowlingNote: 'Compact arcade lane · non-regulation',
    roomOnFloor: (floor: number) => `Floor ${floor}`, lobbyNote: 'Reception, bar lounge, atrium and east gallery. No games on this floor.',
    modelOnlyNote: 'Model preview — Xì dách, Hold’em and Tiến lên on Floor 1 and Bowling on Floor 2 are playable; the other seven games are coming soon.',
    playable: 'Playable',
    playGames: { 'xi-dach': 'Play Xì dách', holdem: "Play Hold'em", 'tien-len': 'Play Tiến lên', bowling: 'Play Bowling' } as Record<string, string>,
    xiDach: {
      title: 'Xì dách', kicker: 'Casilô · Floor 1 table', close: 'Close Xì dách',
      intro: 'Play the dealer bot offline, or open a room and share the code for a 1v1 hand.',
      modesAria: 'Xì dách table modes',
      playBot: 'Play vs bot', playOnline: '1v1 with a friend', back: 'Back', leave: 'Leave table',
      offlineHint: 'Offline table — play chips reset every match.',
      onlineHint: '1v1 room — the server deals and keeps each hand private.',
      createRoom: 'Create room', joinRoom: 'Join room', joinCode: 'Room code', joinPlaceholder: '4 characters',
      roomCode: 'Room code', copyCode: 'Copy code', copied: 'Code copied',
      connecting: 'Connecting to the table…', reconnecting: 'Connection lost — reconnecting…',
      waitingFriend: 'Waiting for a friend to join with this code…',
      opponentAway: 'Opponent reconnecting…', opponentLeft: 'Opponent left the table.',
      tableAria: 'Xì dách table', seatAria: (seat: string) => `${seat} hand`,
      you: 'You', player: 'Player', dealer: 'Dealer',
      hiddenCards: (count: number) => `${count} hidden cards`,
      handTotal: (total: number) => `Total ${total}`,
      chips: (amount: number) => `${amount} chips`,
      handLabel: (hand: number) => `Hand ${hand}`,
      stakeLabel: (stake: number) => `Stake ${stake}`,
      placeBet: 'Place your stake',
      stakeButton: (stake: number) => `Bet ${stake} chips`,
      draw: 'Draw a card', stand: 'Stand', nextHand: 'Next hand', rematch: 'Rematch',
      rematchWaiting: 'Waiting for the opponent to accept a rematch…',
      playAgain: 'Play again',
      yourTurn: 'Your turn', dealerThinking: 'The dealer is deciding…',
      waitBet: 'Waiting for the player to place a stake…',
      waitTurn: (seat: string) => `Waiting for ${seat}…`,
      waitNextHand: 'Waiting for the player to start the next hand…',
      outcomes: { player: 'Player wins the hand', dealer: 'Dealer wins the hand', push: 'Push — stake returned' },
      reasons: {
        playerBust: 'The player went over 21.', dealerBust: 'The dealer went over 21.',
        hand: 'The stronger special hand wins.', total: 'The higher total wins.', tie: 'Equal hands.',
      },
      matchOver: 'Match over', youWinMatch: 'You win the match!', youLoseMatch: 'You lose the match.',
      matchWinners: { player: 'Player wins the match', dealer: 'Dealer wins the match' },
      matchReasons: { chips: 'The other seat ran out of play chips.', forfeit: 'The other seat left or ran out of time.' },
      rules: 'How to play Xì dách',
      ruleGoal: 'Get as close to 21 as you can without going over. An ace counts as 1 or 11; 10, J, Q and K count 10.',
      ruleDraw: 'The player acts first: draw another card or stand. Over 21 is a bust and loses at once.',
      ruleDealer: (below: number) => `The dealer must draw below ${below} and may draw or stand from ${below} up.`,
      ruleRanking: {
        standard: 'Special hands: xì bàng (two aces) beats xì dách (ace + 10/J/Q/K), which beats ngũ linh (five cards, 21 or less); all beat ordinary totals.',
        nguLinhSecond: 'Special hands: xì bàng (two aces) beats ngũ linh (five cards, 21 or less), which beats xì dách (ace + 10/J/Q/K); all beat ordinary totals.',
        noNguLinh: 'Special hands: xì bàng (two aces) beats xì dách (ace + 10/J/Q/K); a five-card hand counts by its total like any other.',
      },
      ruleTies: {
        push: 'Equal hands push: the stake goes back to the player.',
        dealerWins: 'Equal hands go to the dealer.',
        playerWins: 'Equal hands go to the player.',
      },
      kindNames: { xiBang: 'Xì bàng', xiDach: 'Xì dách', nguLinh: 'Ngũ linh', bust: 'Bust', normal: 'Regular hand' },
      ruleChips: 'Both seats start with 100 play chips. Each hand the player stakes 5, 10 or 20; the winner takes the stake. A seat that cannot cover 5 chips loses the match. Play chips never leave the match and Xu never changes.',
      errors: {
        room_not_found: 'Room not found. Check the code or create a room.',
        room_full: 'This table is full (2/2).',
        invalid_code: 'Enter a 4-character room code.',
        room_expired: 'This table has closed.',
        rate_limited: 'Too many requests. Slow down for a moment.',
        server_busy: 'No free tables right now. Try again shortly.',
        connectionLost: 'Connection lost. Check the network and try again.',
      },
      cardSuits: ['spades', 'hearts', 'diamonds', 'clubs'],
      cardAria: (label: string, suit: string) => `${label} of ${suit}`,
    },
    holdem: {
      title: "Heads-up Hold'em", kicker: 'Casilô · Floor 1 table', close: "Close Heads-up Hold'em",
      intro: 'Play the bot offline, or open a room and share the code for a 1v1 heads-up match.',
      modesAria: 'Hold’em table modes',
      playBot: 'Play vs bot', playOnline: '1v1 with a friend', back: 'Back', leave: 'Leave table',
      offlineHint: 'Offline table — play chips reset every match.',
      onlineHint: '1v1 room — the server deals and keeps hole cards private.',
      createRoom: 'Create room', joinRoom: 'Join room', joinCode: 'Room code', joinPlaceholder: '4 characters',
      roomCode: 'Room code', copyCode: 'Copy code', copied: 'Code copied',
      connecting: 'Connecting to the table…', reconnecting: 'Connection lost — reconnecting…',
      waitingFriend: 'Waiting for a friend to join with this code…',
      opponentAway: 'Opponent reconnecting…', opponentLeft: 'Opponent left the table.',
      tableAria: 'Hold’em table', seatAria: (seat: string) => `${seat} seat`,
      you: 'You', opponent: 'Opponent',
      positions: { button: 'Button · Small blind', bigBlind: 'Big blind' },
      chips: (amount: number) => `${amount} chips`,
      handLabel: (hand: number) => `Hand ${hand}`,
      potLabel: (pot: number) => `Pot ${pot}`,
      hiddenHole: (count: number) => `${count} hidden cards`,
      yourHole: 'Your hole cards',
      bestHand: (name: string) => `Best hand: ${name}`,
      handNames: {
        highCard: 'High card', pair: 'Pair', twoPair: 'Two pair', trips: 'Three of a kind', straight: 'Straight',
        flush: 'Flush', fullHouse: 'Full house', quads: 'Four of a kind', straightFlush: 'Straight flush',
      },
      yourTurn: 'Your turn', waitingFor: (seat: string) => `Waiting for ${seat}…`,
      foldLabel: 'Fold', checkLabel: 'Check', callLabel: (amount: number) => `Call ${amount}`,
      betLabel: (to: number) => `Bet ${to}`, raiseLabel: (to: number) => `Raise to ${to}`, allInLabel: 'All-in',
      amountLabel: 'Bet amount', amountAria: (min: number, max: number) => `Bet amount from ${min} to ${max} chips`,
      nextHand: 'Next hand', playAgain: 'Play again', rematch: 'Rematch',
      rematchWaiting: 'Waiting for the opponent to accept a rematch…',
      youWinHand: 'You win the pot', opponentWinsHand: 'Opponent wins the pot', splitPot: 'Split pot — the pot is shared',
      foldedBy: (seat: string) => `${seat} folded.`,
      showdownNote: 'Both hands are shown at the showdown.',
      matchOver: 'Match over', youWinMatch: 'You win the match!', youLoseMatch: 'You lose the match.',
      matchReasons: { chips: 'The other seat ran out of play chips.', forfeit: 'The other seat left or ran out of time.' },
      rules: 'How to play Heads-up Hold’em',
      ruleGoal: 'Each seat gets two private hole cards and shares five community cards. Make the best five-card hand from any combination of the seven.',
      ruleOrder: (small: number, big: number) => `The button posts the ${small}-chip small blind and acts first before the flop; the other seat posts the ${big}-chip big blind and acts first after the flop.`,
      ruleBetting: 'Check, call, bet or raise up to your whole stack (all-in). A raise must reach at least the previous raise size.',
      ruleShowdown: 'After the river the stronger five-card hand wins the pot, and equal hands split it. Folding ends the hand without showing cards.',
      ruleChips: (chips: number) => `Both seats start with ${chips} play chips. The button moves every hand, and a seat that runs out of chips loses the match. Play chips never leave the match and Xu never changes.`,
      errors: {
        room_not_found: 'Room not found. Check the code or create a room.',
        room_full: 'This table is full (2/2).',
        invalid_code: 'Enter a 4-character room code.',
        wrong_game: 'That room code belongs to another game.',
        room_expired: 'This table has closed.',
        rate_limited: 'Too many requests. Slow down for a moment.',
        server_busy: 'No free tables right now. Try again shortly.',
        illegal_action: 'That action is not legal right now.',
        bad_amount: 'That bet amount is not allowed.',
        wrong_turn: 'It is not your turn.',
        wrong_phase: 'That action is not available right now.',
        match_mismatch: 'That hand has already ended.',
        stale_sequence: 'That action was already sent.',
        connectionLost: 'Connection lost. Check the network and try again.',
      },
      cardSuits: ['spades', 'hearts', 'diamonds', 'clubs'],
      cardAria: (label: string, suit: string) => `${label} of ${suit}`,
    },
    tienLen: {
      title: 'Tiến lên', kicker: 'Casilô · Floor 1 table', close: 'Close Tiến lên',
      intro: 'Play the bot offline, or open a room and share the code for a 1v1 match.',
      modesAria: 'Tiến lên table modes', playBot: 'Play vs bot', playOnline: '1v1 with a friend',
      back: 'Back', leave: 'Leave table',
      offlineHint: 'Offline table — play chips reset every match.',
      onlineHint: '1v1 room — the server deals and keeps hands private.',
      createRoom: 'Create room', joinRoom: 'Join room', joinCode: 'Room code', joinPlaceholder: '4 characters',
      roomCode: 'Room code', copyCode: 'Copy code', copied: 'Code copied',
      connecting: 'Connecting to the table…', reconnecting: 'Connection lost — reconnecting…',
      waitingFriend: 'Waiting for a friend to join with this code…',
      opponentAway: 'Opponent reconnecting…', opponentLeft: 'Opponent left the table.',
      tableAria: 'Tiến lên table', seatAria: (seat: string) => `${seat} seat`,
      you: 'You', opponent: 'Opponent',
      handLabel: (hand: number) => `Hand ${hand}`,
      chips: (amount: number) => `${amount} chips`,
      stakeLabel: (stake: number) => `Stake ${stake}`,
      cardsLeft: (count: number) => `${count} cards left`,
      hiddenCards: (count: number) => `${count} hidden cards`,
      yourHand: 'Your hand',
      trickLabel: 'On the table',
      newTrick: 'Lead a new trick',
      trickFrom: (seat: string) => `${seat} played`,
      openingHint: 'The opening play must include the 3♠.',
      openingBadge: '3♠ opens',
      yourTurn: 'Your turn', waitingFor: (seat: string) => `Waiting for ${seat}…`,
      playLabel: 'Play', passLabel: 'Pass', hintLabel: 'Hint', clearLabel: 'Clear',
      illegalSelection: 'That selection is not a legal play.',
      nextHand: 'Next hand', playAgain: 'Play again', rematch: 'Rematch',
      rematchWaiting: 'Waiting for the opponent to accept a rematch…',
      handWon: 'You win the hand', handLost: 'Opponent wins the hand',
      handWonNote: (stake: number) => `You took ${stake} play chips.`,
      handLostNote: (stake: number) => `Opponent took ${stake} play chips.`,
      handWinner: (seat: string) => `${seat} wins the hand`,
      revealNote: 'Remaining cards are shown when the hand ends.',
      matchOver: 'Match over', youWinMatch: 'You win the match!', youLoseMatch: 'You lose the match.',
      matchReasons: { chips: 'The other seat ran out of play chips.', forfeit: 'The other seat left or ran out of time.' },
      kinds: { single: 'Single', pair: 'Pair', triple: 'Triple', quad: 'Four of a kind', sequence: 'Sequence' },
      rules: 'How to play Tiến lên',
      ruleGoal: 'Each seat gets 13 cards. Be first to play your last card.',
      ruleOrder: 'Order is 3 < 4 < … < K < A < 2, and ♠ < ♣ < ♦ < ♥ within a rank.',
      ruleCombos: 'Play a single, a pair, a triple, a four of a kind, or a sequence of 3 or more consecutive cards from 3 to A (no 2, no wrap).',
      ruleBeating: 'A play must match the type and length and be higher; only a four of a kind beats a single 2 or a pair of 2s (or a lower four of a kind).',
      rulePass: 'You may pass when facing a play. A pass lets the last player lead a new trick; the leader cannot pass.',
      ruleOpening: 'In the opening play of the match, the 3♠ holder leads with a combo that includes the 3♠.',
      ruleChips: (stake: number, chips: number) => `Both seats start with ${chips} play chips. Each hand the winner takes ${stake} chips from the loser; a seat that cannot cover the stake loses the match. Play chips never leave the match and Xu never changes.`,
      cardSuits: ['spades', 'hearts', 'diamonds', 'clubs'],
      cardAria: (label: string, suit: string) => `${label} of ${suit}`,
      errors: {
        room_not_found: 'Room not found. Check the code or create a room.',
        room_full: 'This table is full (2/2).',
        invalid_code: 'Enter a 4-character room code.',
        wrong_game: 'That room code belongs to another game.',
        room_expired: 'This table has closed.',
        rate_limited: 'Too many requests. Slow down for a moment.',
        server_busy: 'No free tables right now. Try again shortly.',
        illegal_action: 'That action is not legal right now.',
        wrong_turn: 'It is not your turn.',
        wrong_phase: 'That action is not available right now.',
        match_mismatch: 'That hand has already ended.',
        stale_sequence: 'That action was already sent.',
        bad_deck: 'The deal was not a full deck.',
        connectionLost: 'Connection lost. Check the network and try again.',
      },
    },
    bowling: {
      title: 'Bowling', kicker: 'Casilô · Floor 2 table', close: 'Close Bowling',
      intro: 'Play the bot offline, or open a room and share the code for a 1v1 match.',
      modesAria: 'Bowling table modes', playBot: 'Play vs bot', playOnline: '1v1 with a friend',
      back: 'Back', leave: 'Leave table',
      offlineHint: 'Offline table — play chips reset every match.',
      onlineHint: '1v1 room — the server decides the pins and keeps both scorecards.',
      createRoom: 'Create room', joinRoom: 'Join room', joinCode: 'Room code', joinPlaceholder: '4 characters',
      roomCode: 'Room code', copyCode: 'Copy code', copied: 'Code copied',
      connecting: 'Connecting to the table…', reconnecting: 'Connection lost — reconnecting…',
      waitingFriend: 'Waiting for a friend to join with this code…',
      opponentAway: 'Opponent reconnecting…', opponentLeft: 'Opponent left the table.',
      tableAria: 'Bowling table', seatAria: (seat: string) => `${seat} seat`,
      you: 'You', opponent: 'Opponent',
      gameLabel: (game: number) => `Game ${game}`,
      frameLabel: (frame: number) => `Frame ${frame}`,
      chips: (amount: number) => `${amount} chips`,
      stakeLabel: (stake: number) => `Stake ${stake}`,
      standingPins: (count: number) => `${count} pins standing`,
      frameScoreAria: (frame: number, rolls: string, score: string) => `Frame ${frame}: ${rolls}, ${score}`,
      scorecardAria: 'Scorecard, ten frames',
      totalNone: 'Total —', totalLabel: (total: number) => `Total ${total}`,
      yourTurn: 'Your turn', waitingFor: (seat: string) => `Waiting for ${seat}…`,
      deliveryLabel: 'Choose your delivery', deliveries: { straight: 'Straight', hook: 'Hook', power: 'Power' },
      deliveriesAria: 'Bowling deliveries',
      deliveryStrike: (percent: number) => `${percent}% strike`,
      deliverySpare: (percent: number) => `${percent}% spare`,
      rollStrike: 'Strike!', rollSpare: 'Spare', rollGutter: 'Gutter', rollPins: (pins: number) => `${pins} pin${pins === 1 ? '' : 's'} down`,
      rollLine: (seat: string, frame: number, roll: number, summary: string) => `${seat} · frame ${frame}, roll ${roll}: ${summary}`,
      gameWon: 'You win the game', gameLost: 'Opponent wins the game', gamePush: 'Tie game — a push',
      gameWonNote: (stake: number) => `You took ${stake} play chips.`,
      gameLostNote: (stake: number) => `Opponent took ${stake} play chips.`,
      gamePushNote: 'No chips change hands.',
      nextGame: 'Next game', playAgain: 'Play again', rematch: 'Rematch',
      rematchWaiting: 'Waiting for the opponent to accept a rematch…',
      matchOver: 'Match over', youWinMatch: 'You win the match!', youLoseMatch: 'You lose the match.',
      matchReasons: { chips: 'The other seat ran out of play chips.', forfeit: 'The other seat left or ran out of time.' },
      rules: 'How to play ten-pin bowling',
      ruleGoal: 'Each seat bowls a ten-frame game; the higher total wins the game.',
      ruleFrames: 'Ten pins per rack. Frames 1–9 allow two rolls; the tenth frame resets the rack after a strike or a spare and allows a third roll.',
      ruleScoring: 'Strike = 10 plus the next two rolls. Spare = 10 plus the next roll. An open frame counts the pins knocked.',
      ruleDeliveries: (sStrike: number, sSpare: number, hStrike: number, hSpare: number, pStrike: number, pSpare: number) => `Every roll choose a delivery: Straight — ${sStrike}% strike on a full rack, ${sSpare}% spare on a leave; Hook — ${hStrike}% / ${hSpare}%; Power — ${pStrike}% / ${pSpare}%.`,
      ruleChips: (stake: number, chips: number) => `Both seats start with ${chips} play chips. Each game the higher total takes ${stake} chips from the other, and equal totals push; a seat that cannot cover the stake loses the match. Play chips never leave the match and Xu never changes.`,
      errors: {
        room_not_found: 'Room not found. Check the code or create a room.',
        room_full: 'This table is full (2/2).',
        invalid_code: 'Enter a 4-character room code.',
        wrong_game: 'That room code belongs to another game.',
        room_expired: 'This table has closed.',
        rate_limited: 'Too many requests. Slow down for a moment.',
        server_busy: 'No free tables right now. Try again shortly.',
        illegal_action: 'That action is not legal right now.',
        wrong_turn: 'It is not your turn.',
        wrong_phase: 'That action is not available right now.',
        match_mismatch: 'That game has already ended.',
        stale_sequence: 'That action was already sent.',
        bad_deck: 'The roll stream was not a full match.',
        connectionLost: 'Connection lost. Check the network and try again.',
      },
    },
  },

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
    rank: (place: number) => ['🥇 First place', '🥈 Second place', '🥉 Third place', '4th place', '5th place', '6th place'][Math.max(0, Math.min(5, place - 1))],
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
    incoming: 'Shuttle incoming!',
    rearView: 'Rear',
    useItem: 'Use item',
    drafting: 'Drafting',
    place: (place: number, total = 6) => `Place ${place}/${total}`,
    lap: (lap: number, laps = 1) => laps > 1 ? `Lap ${lap}/${laps}` : `Lap ${lap}`,
    hudLabel: 'Race standings',
    underwater: '🌊 Underwater',
    rock: '🪨 Hit a rock!',
    edge: '⚠ Rumble edge',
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
    pauseTitle: 'Race paused',
    paused: 'The race is frozen. Continue when you are ready.',
    resume: 'Keep racing',
    leave: 'Leave the race',
    close: 'Close pause menu',
    entryClose: 'Close race menu',
    entryTitle: 'Wheelchair Grand Prix',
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
      places: { court: 'Badminton court', ship: 'Ship deck', fish: 'Fishing' },
      // Shorter names for under the pictures, where neighbours are close.
      short: { race: 'Race track', 'khu-dan-cu': 'Homes', pho: 'Pho', nursing: 'Nursing', court: 'Court', ship: 'Ship', safari: 'Safari', 'tuan-tour': 'Tuấn Tour', casilo: 'Casilô' } as Partial<Record<string, string>>,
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
        buggy: { name: 'Dune buggy', note: 'Outruns every predator' },
        truck: { name: 'Zebra truck', note: 'Lasts for ages, rhinos bounce' },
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
      casilo: { label: 'Casilô', pill: 'Step inside', tagline: 'Games house on the mainland' },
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
      west: { name: 'West Quarter', sub: 'Homes & park lake' },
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
