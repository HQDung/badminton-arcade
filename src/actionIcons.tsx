import type { ReactNode } from 'react'
import type { CityStop } from './walkmap'
import type { RaceItemId } from './games/wheelchair-race/gameplay/raceRules'
import type { RaceMode } from './games/wheelchair-race/modes/raceModes'

// The picture on the round action button: what a press will do, drawn as the
// thing itself. Curves in a few flat colours, no letters (docs/LOOK.md).
export type ActionKind =
  | 'racket' | 'beam' | 'tent' | 'flight' | 'glove'
  | 'shuttle' | 'ball' | 'bread' | 'noodles' | 'basket' | 'board' | 'lighthouse' | 'kite' | 'talk' | 'bus'
  | 'race' | 'heart' | 'bowl' | 'stretch' | 'tea' | 'ticket' | 'rod' | 'grip' | 'juice' | 'music' | 'cancel' | 'candy' | 'door' | 'throw' | 'friends' | 'hand' | 'can' | 'sun' | 'stake' | 'leaf' | 'dice'
  | 'aim' | 'fire' | 'reload' | 'special' | 'transform'

const ink = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** What one fights with, drawn the same in the city and beyond the gate. */
export const blows = {
  racket: <><ellipse cx="17" cy="16" rx="10" ry="12.5" transform="rotate(-38 17 16)" fill="#ffffff33" stroke="#fff" strokeWidth="3" /><path d="M11 10l13 13M9 16l11 11M16 7l10 10M24 9L10 23M27 14L15 26" stroke="#fff" strokeWidth="1.2" /><path d="M25 26l15 16" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d="M34 8q8 6 7 17" fill="none" stroke="#ffe9a8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>,
  beam: <><path d="M20 15h24v18H20z" fill="#5cc8ff" opacity=".55" /><path d="M20 19h24v10H20z" fill="#d8f4ff" /><circle cx="17" cy="24" r="12" fill="#5cc8ff" /><circle cx="17" cy="24" r="7" fill="#fff" /></>,
  shot: <>
    {/* Pistol barrel pointing right with one muzzle flash and one bullet. */}
    <path d="M4.500 10.500h16q3 0 3 3v4.500q0 3-3 3h-4.500l-3.500 12q-.500 2-2.500 2H6.500q-2 0-1.500-2l3.500-12H4.500q-3 0-3-3v-4.500q0-3 3-3Z" fill="#e2e8ef" />
    <path d="M6 15.500h12" {...ink} stroke="#b8c4d3" strokeWidth="1.800" />
    <path d="M13 21v2.800q0 3.400 3.200 2.800" {...ink} stroke="#b8c4d3" strokeWidth="2.200" />
    <rect x="20.500" y="14" width="2.300" height="3.400" rx="1" fill="#273042" />
    <path d="M33.500 15.500L28.800 16.900 31.200 21.200 26.900 18.800 25.500 23.500 24.100 18.800 19.800 21.200 22.200 16.900 17.500 15.500 22.200 14.100 19.800 9.800 24.100 12.200 25.500 7.500 26.900 12.200 31.200 9.800 28.800 14.100Z" fill="#ffd45c" />
    <path d="M29.700 15.500L27.400 16.300 28.500 18.500 26.300 17.400 25.500 19.700 24.700 17.400 22.500 18.500 23.600 16.300 21.300 15.500 23.600 14.700 22.500 12.500 24.700 13.600 25.500 11.300 26.300 13.600 28.500 12.500 27.400 14.700Z" fill="#fff4dc" />
    <path d="M34 11.200h7.500q4.500 1.200 6 3.800-1.500 2.600-6 3.800H34Z" fill="#fff4dc" />
    <path d="M41.500 11.200q4.500 1.200 6 3.800-1.500 2.600-6 3.800Z" fill="#ff8a4c" />
  </>,
  shots: <>
    {/* Three bullets, one for each shot of the burst. */}
    <g fill="#fff4dc">
      <path d="M8 7.500h18q7 1.300 16 3.500-9 2.200-16 3.500H8q-1.800 0-1.800-1.800v-3.400Q6.200 7.500 8 7.500Z" />
      <path d="M8 20.500h18q7 1.300 16 3.500-9 2.200-16 3.500H8q-1.800 0-1.800-1.800v-3.400q0-1.800 1.800-1.800Z" />
      <path d="M8 33.500h18q7 1.300 16 3.500-9 2.200-16 3.500H8q-1.800 0-1.800-1.800v-3.400q0-1.800 1.800-1.800Z" />
    </g>
    <g fill="#ff8a4c">
      <path d="M26 7.500q7 1.300 16 3.500-9 2.200-16 3.500Z" />
      <path d="M26 20.500q7 1.300 16 3.500-9 2.200-16 3.500Z" />
      <path d="M26 33.500q7 1.300 16 3.500-9 2.200-16 3.500Z" />
    </g>
    <path d="M12 8v6.400M12 21v6.400M12 34v6.400" {...ink} stroke="#ffd45c" strokeWidth="2.200" />
  </>,
  transform: <path d="M27 4L10 27h11l-2 17 19-25H26z" fill="#3b2a00" />,
}

const art: Record<ActionKind, ReactNode> = {
  transform: blows.transform,
  aim: <>
    <circle cx="24" cy="24" r="13" {...ink} stroke="#fff" strokeWidth="3.200" />
    <circle cx="24" cy="24" r="3.600" fill="#ffd45c" />
    <path d="M24 5v8M24 35v8M5 24h8M35 24h8" {...ink} stroke="#fff" strokeWidth="3.200" />
  </>,
  fire: blows.shot,
  reload: <>
    <path d="M12 24a12 12 0 0 1 19-9.400" {...ink} stroke="#fff" strokeWidth="3.400" />
    <path d="M36 24a12 12 0 0 1-19 9.400" {...ink} stroke="#fff" strokeWidth="3.400" />
    <path d="M30 8l4 6.600-8 1.400M18 40l-4-6.600 8-1.400" {...ink} stroke="#ffd45c" strokeWidth="3.400" />
  </>,
  special: blows.shots,
  friends: <><path d="M24 11Q15 5 5 8v31q10-2 19 4 9-6 19-4V8q-10-3-19 3Z" fill="#fff4dc" /><path d="M24 11v31" {...ink} stroke="#d9b98a" strokeWidth="2.400" /><path d="M14 30q-7-5-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2q0 4-7 9Z" fill="#ff6b8a" /><path d="M29 18l9-1M29 25l9-1M29 32l6-1" {...ink} stroke="#8fc07a" strokeWidth="3" /></>,
  hand: <><path d="M14 27V13a3 3 0 0 1 6 0v9-13a3 3 0 0 1 6 0v13-11a3 3 0 0 1 6 0v12-7a3 3 0 0 1 6 0v14q0 15-13 15-9 0-13-8l-6-11q-1-4 3-4 2 0 5 5Z" fill="#ffd9b8" /><path d="M20 22v6M26 22v6M32 23v5" {...ink} stroke="#e0a884" strokeWidth="1.800" /></>,
  can: <><path d="M12 19q0-13 12-13t13 12" {...ink} stroke="#e0584d" strokeWidth="3.600" /><path d="M31 27L43 15" {...ink} stroke="#2f7a72" strokeWidth="5" /><path d="M10 19h22l3 23H7Z" fill="#3f9a90" /><path d="M10 25h23" {...ink} stroke="#7fd0c6" strokeWidth="2.600" /><path d="M39 11l8 7" {...ink} stroke="#ffd45c" strokeWidth="5" /></>,
  sun: <><circle cx="24" cy="24" r="10" fill="#ffd45c" /><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4" {...ink} stroke="#ffb53c" strokeWidth="4" /></>,
  stake: <><path d="M24 45V20L13 6M24 20L35 6" {...ink} stroke="#a9704a" strokeWidth="5.600" /><path d="M14 17q10 7 20 0" {...ink} stroke="#ffd45c" strokeWidth="8" /></>,
  leaf: <><path d="M6 40Q4 12 42 7 44 38 14 38Z" fill="#d6893f" /><path d="M7 43Q18 24 34 15M18 29l-1-9M25 23l9 2" {...ink} stroke="#9c5a24" strokeWidth="2.600" /></>,
  throw: <>
    <path d="M5 40q4-16 16-22" {...ink} stroke="#ffd45c" strokeWidth="4" strokeDasharray="1 8" /><circle cx="31" cy="18" r="13" fill="#3f8f46" />
    <path d="M25 7.500q-4 10 0 21M31 5v26M37 7.500q4 10 0 21" {...ink} stroke="#1f5a34" strokeWidth="2.400" /><path d="M31 6q0-4 4-4" {...ink} stroke="#8a6a3a" strokeWidth="2.600" />
  </>,
  door: <>
    <path d="M10 45V18a14 14 0 0 1 28 0v27Z" fill="#ff6b8a" /><path d="M15 45V19a9 9 0 0 1 18 0v26Z" fill="#5f9aa0" />
    <path d="M15 45V34q9-5 18 0v11Z" fill="#3a6a58" /><path d="M15 45V19a9 9 0 0 1 3-6.700L9 16.500V48Z" fill="#ff8a66" /><circle cx="12.500" cy="31" r="1.600" fill="#ffd45c" />
  </>,
  shuttle: <>
    <path d="M15 29L7 9Q24 2 41 9L33 29Z" fill="#fff" />
    <path d="M18.500 28L15 7.500M24 28V5.500M29.500 28L33 7.500M10.500 18q13.500-5 27 0" {...ink} stroke="#a9bfd6" strokeWidth="1.800" />
    <path d="M14.500 28.500h19Q34.500 43 24 43 13.500 43 14.500 28.500Z" fill="#ffc53d" />
    <path d="M14.500 31.500h19" stroke="#2f8f6b" strokeWidth="3" />
  </>,
  ball: <><circle cx="24" cy="24" r="17" fill="#fff" /><path d="M10 18q14 6 28 0M10 31q14-6 28 0" {...ink} stroke="#a9bfd6" strokeWidth="2.400" /></>,
  bread: <g transform="rotate(-24 24 24)">
    <path d="M3 25Q3 15 12 14.400H36Q45 15 45 25 45 28 42 28H6Q3 28 3 25Z" fill="#eda247" />
    <path d="M6 21Q8 17 13 16.600H35" {...ink} stroke="#ffd793" strokeWidth="2.400" />
    <path d="M14 15l3 6M22 14.600l3 6M30 14.600l3 6" {...ink} stroke="#b8651f" strokeWidth="2.200" />
    <path d="M4 27q3.400 5 6.600 1.400t6.600 1.200 6.600-.6 6.600.8 6.600-.8 7-2V26H4Z" fill="#58b85b" />
    <path d="M8 29.400h32" {...ink} stroke="#fff0d2" strokeWidth="3" />
    <path d="M4 30.500H44Q44 37 36 37H12Q4 37 4 30.500Z" fill="#d6812a" />
  </g>,
  flight: <>
    <path d="M24 34v12" {...ink} stroke="#1b6b3a" strokeWidth="5" /><circle cx="24" cy="19" r="15" {...ink} stroke="#2f9a5a" strokeWidth="5" />
    <path d="M16 21q-7-3-9 2 4 5 10 2ZM32 21q7-3 9 2-4 5-10 2Z" fill="#d99a1c" /><circle cx="24" cy="21" r="9" fill="#ffc53d" />
    <circle cx="20.500" cy="17.500" r="3" fill="#fff" /><circle cx="27.500" cy="17.500" r="3" fill="#fff" /><circle cx="21" cy="17.800" r="1.200" fill="#2b2620" /><circle cx="27" cy="17.800" r="1.200" fill="#2b2620" /><path d="M21 22h6l-3 4.500Z" fill="#e2512f" />
  </>,
  tent: <>
    <path d="M24 9V3.500" {...ink} stroke="#e7b04e" strokeWidth="2.400" /><path d="M24.800 3.200Q31 3 34 6.200 30 8.600 24.800 8.400Z" fill="#ffc53d" />
    <path d="M8 24H40V41Q40 43 38 43H10Q8 43 8 41Z" fill="#fff4dc" /><path d="M8 24h6.500v19H10q-2 0-2-2ZM33.500 24H40v17q0 2-2 2h-4.500Z" fill="#a3263c" />
    <path d="M18.500 43Q18.500 29 24 26.500 29.500 29 29.500 43Z" fill="#4b2a44" />
    <path d="M24 8.500Q20 18 4.500 24 4 27 7 27.500H41Q44 27 43.500 24 28 18 24 8.500Z" fill="#fff4dc" />
    <path d="M24 8.500Q21.500 18 11.500 27.500H7Q4 27 4.500 24 20 18 24 8.500ZM24 8.500Q23 18 19.500 27.500h9Q25 18 24 8.500ZM24 8.500Q26.500 18 36.500 27.500H41q3-.5 2.500-3.500Q28 18 24 8.500Z" fill="#a3263c" />
    <path d="M6 28q3 3.600 6 0t6 0 6 0 6 0 6 0 6 0" {...ink} stroke="#e7b04e" strokeWidth="2.200" />
  </>,
  glove: <>
    <path d="M15 35h17v6q0 3-3 3H18q-3 0-3-3Z" fill="#fff4dc" />
    <path d="M13 24q0-14 13-14 11 0 11 11 0 9-5 13H15q-2-4-2-10Z" fill="#d93b3b" />
    <path d="M13 24q-5 0-5 5t5 5h4" fill="#b82c2c" />
    <path d="M20 15q6-2 11 2" {...ink} stroke="#ff8a7a" strokeWidth="3" />
    <path d="M18 39h11" {...ink} stroke="#d93b3b" strokeWidth="2.400" />
  </>,
  noodles: <>
    <path d="M28 18L38 4M33 19L43 7" {...ink} stroke="#8a4f2b" strokeWidth="2.600" />
    <ellipse cx="24" cy="23" rx="19" ry="6" fill="#f3b55a" />
    <path d="M11 23q3.300-3.600 6.600 0t6.600 0 6.600 0" {...ink} stroke="#fff3c4" strokeWidth="2.200" />
    <path d="M31 21.500q2.600-2.200 5 0" {...ink} stroke="#3aa35a" strokeWidth="2.600" />
    <path d="M5 23.500Q24 33 43 23.500 42.500 35 32 40H16Q5.500 35 5 23.500Z" fill="#fff" />
    <path d="M7 29.500Q24 38 41 29.500" {...ink} stroke="#3d7fd9" strokeWidth="2.200" />
  </>,
  basket: <>
    <circle cx="17" cy="18" r="7" fill="#ff8a4c" /><circle cx="30" cy="17" r="7.500" fill="#9bd65a" />
    <path d="M12 22Q13 5 24 5T36 22" {...ink} stroke="#8a4f2b" strokeWidth="3" />
    <path d="M6 21h36l-4 18q-.6 3-3.600 3H13.600q-3 0-3.600-3Z" fill="#e0a552" />
    <path d="M8 28h32M10 35h28M18 22l2 19M30 22l-2 19" {...ink} stroke="#b8763a" strokeWidth="2" />
    <rect x="4" y="19" width="40" height="5.500" rx="2.750" fill="#f3c67d" />
  </>,
  board: <>
    <path d="M13 34v9M35 34v9" {...ink} stroke="#8a4f2b" strokeWidth="4" />
    <rect x="5" y="7" width="38" height="28" rx="5" fill="#c98a4b" /><rect x="8.500" y="10.500" width="31" height="21" rx="2.500" fill="#f0c98e" />
    <rect x="12" y="14" width="11" height="14" rx="1.500" fill="#fff" /><rect x="26" y="13" width="10.500" height="8.500" rx="1.500" fill="#ffe27a" />
    <path d="M14.500 18h6M14.500 21.500h6M14.500 25h3.500" {...ink} stroke="#8ea0c4" strokeWidth="1.600" /><circle cx="31" cy="26" r="2.600" fill="#3aa35a" />
  </>,
  lighthouse: <>
    <path d="M27 14L46 7v15Z" fill="#ffe27a" />
    <path d="M17 18h14l3 24H14Z" fill="#fff" /><path d="M16.300 24h15.400l.8 6.500H15.500ZM14.700 36.500h18.600L34 42H14Z" fill="#f0553f" />
    <rect x="17.500" y="10" width="13" height="8.500" rx="1.500" fill="#ffc53d" /><path d="M15 10.500Q24 .5 33 10.500Z" fill="#f0553f" />
    <path d="M13.500 18.500h21" {...ink} stroke="#2b3566" strokeWidth="3" />
  </>,
  kite: <>
    <path d="M19 31Q10 33 12 38.500T6 45" {...ink} stroke="#fff" strokeWidth="2.400" />
    <path d="M39 5Q42 4 41.500 7.500L38 24Q29 30 19 31 19.500 20.500 23.500 11Z" fill="#fff" />
    <path d="M40.500 5L23.500 11Q19.500 20.500 19 31Z" fill="#ffc53d" />
    <path d="M40 6L19 31M23.500 11Q32 16 38 24" {...ink} stroke="#2b3566" strokeWidth="1.600" />
    <path d="M13 34.500l-4.500-1M13 34.500l2.500 4" {...ink} stroke="#9bd65a" strokeWidth="3" />
  </>,
  talk: <>
    <path d="M24 6C12.500 6 4 12.600 4 21.500 4 26.600 6.800 31 11.200 33.800L9 42.500l9.600-6q2.600.5 5.400.5C35.500 37 44 30.400 44 21.500S35.500 6 24 6Z" fill="#fff" />
    <circle cx="15" cy="21.500" r="3" fill="#2b3566" /><circle cx="24" cy="21.500" r="3" fill="#2b3566" /><circle cx="33" cy="21.500" r="3" fill="#2b3566" />
  </>,
  bus: <>
    <rect x="4" y="10" width="40" height="26" rx="6" fill="#ffc53d" /><path d="M4 28h40v3q0 5-5 5H9q-5 0-5-5Z" fill="#fff" />
    <rect x="8" y="14.500" width="9" height="9.500" rx="2" fill="#2b3566" /><rect x="19.500" y="14.500" width="9" height="9.500" rx="2" fill="#2b3566" /><rect x="31" y="14.500" width="9.500" height="9.500" rx="2" fill="#2b3566" />
    <circle cx="14" cy="36" r="5" fill="#2b3566" /><circle cx="14" cy="36" r="2" fill="#fff" /><circle cx="34" cy="36" r="5" fill="#2b3566" /><circle cx="34" cy="36" r="2" fill="#fff" />
  </>,
  race: <>
    <path d="M12 6v37" {...ink} stroke="#fff" strokeWidth="4" />
    <path d="M13 8q8-4 15 0t14 0v19q-7 4-14 0t-15 0Z" fill="#fff" />
    <path d="M13 8q4-2 7.300-1.900v6.400Q17 12.600 13 14.400ZM27.700 7.900Q31 9.600 34.700 9.900v6.300q-3.700-.2-7-1.900ZM20.300 12.500q4 0 7.400 1.800v6.400q-3.500-1.800-7.400-1.800ZM34.700 16.200q3.500.2 7.300-1.900v6.300q-3.800 2.100-7.300 1.900ZM13 20.700q4-1.900 7.300-1.800v6.300Q17 25.200 13 27ZM27.700 20.700q3.300 1.700 7 1.800v6.300q-3.700-.1-7-1.800Z" fill="#2b3566" />
  </>,
  heart: <>
    <path d="M24 41C12 32.500 5 26 5 18 5 11.500 9.500 8 14.500 8 18.700 8 22.300 10.300 24 14 25.700 10.300 29.300 8 33.500 8 38.500 8 43 11.500 43 18 43 26 36 32.500 24 41Z" fill="#fff" />
    <path d="M11 18.500q0-5 4.500-5.700" {...ink} stroke="#ffb3a6" strokeWidth="3" />
  </>,
  bowl: <>
    <path d="M16 14q-3-3 0-6t0-6M25 14q-3-3 0-6t0-6" {...ink} stroke="#fff" strokeWidth="2.600" />
    <path d="M8 24Q10 15 24 15T40 24Z" fill="#fff" /><path d="M5 23.500h38Q43 35 32 40H16Q5 35 5 23.500Z" fill="#3d7fd9" />
    <path d="M9 29q15 6 30 0" {...ink} stroke="#cfe3ff" strokeWidth="2.200" />
  </>,
  stretch: <>
    <circle cx="24" cy="8" r="5" fill="#fff" />
    <path d="M24 15v12M24 18q-8 4-17-1M24 18q8-6 16-5M24 27l-9 15M24 27q8 2 9 15" {...ink} stroke="#fff" strokeWidth="5.500" />
  </>,
  tea: <>
    <path d="M36 21q9-1 8 6t-10 7" {...ink} stroke="#fff" strokeWidth="3.500" />
    <path d="M7 18h30q0 20-9 23H16Q7 38 7 18Z" fill="#fff" /><ellipse cx="22" cy="18.500" rx="15" ry="4" fill="#9bb24a" />
    <path d="M17 11q-3-3 0-6M26 11q-3-3 0-6" {...ink} stroke="#fff" strokeWidth="2.600" />
  </>,
  ticket: <g transform="rotate(-14 24 24)">
    <path d="M7 13h34q3 0 3 3v4.500a3.600 3.600 0 0 0 0 7V32q0 3-3 3H7q-3 0-3-3v-4.500a3.600 3.600 0 0 0 0-7V16q0-3 3-3Z" fill="#ffd45c" />
    <path d="M32 15v18" stroke="#c98a2a" strokeWidth="2" strokeDasharray="2.500 3" />
    <ellipse cx="18" cy="27.500" rx="5" ry="4" fill="#8a4f2b" /><circle cx="11.500" cy="22.500" r="2.200" fill="#8a4f2b" /><circle cx="16" cy="19.500" r="2.300" fill="#8a4f2b" /><circle cx="20.800" cy="19.500" r="2.300" fill="#8a4f2b" /><circle cx="25" cy="22.800" r="2.200" fill="#8a4f2b" />
  </g>,
  rod: <>
    <path d="M6 42Q22 24 38 5" {...ink} stroke="#ffd45c" strokeWidth="3.600" /><path d="M38 5q5 12 2 21" {...ink} stroke="#fff" strokeWidth="1.800" />
    <path d="M29 33q7-8 14-1l4-3.500v10L43 35q-7 7-14-2Z" fill="#fff" transform="rotate(-62 38 33)" /><circle cx="14" cy="33" r="4" fill="#fff" />
  </>,
  grip: <g transform="rotate(40 24 24)">
    <ellipse cx="24" cy="13" rx="9.500" ry="11.500" {...ink} stroke="#fff" strokeWidth="3" /><path d="M19 5v16M24 3v20M29 5v16M16 9h16M15.500 15h17" stroke="#ffffffb0" strokeWidth="1.300" />
    <path d="M24 25v6" stroke="#fff" strokeWidth="3" /><rect x="20.500" y="30" width="7" height="17" rx="3" fill="#c79bff" /><path d="M20.500 36l7-3M20.500 41l7-3" stroke="#8a5ed6" strokeWidth="1.800" />
  </g>,
  juice: <>
    <path d="M27 14L33 3" {...ink} stroke="#fff" strokeWidth="3" /><path d="M10 13h28l-4 27q-.5 3-3.500 3h-13q-3 0-3.500-3Z" fill="#ffffffd0" />
    <path d="M11.600 21h24.800l-2.600 18q-.4 2.500-3 2.500H17.200q-2.600 0-3-2.500Z" fill="#ffab2e" /><circle cx="36" cy="14" r="7" fill="#ffd45c" /><path d="M36 9v10M31 14h10" stroke="#ffab2e" strokeWidth="1.600" />
  </>,
  music: <><path d="M18 35V11l22-5v24" {...ink} stroke="#fff" strokeWidth="4" /><ellipse cx="13" cy="36" rx="6" ry="5" fill="#fff" /><ellipse cx="35" cy="31" rx="6" ry="5" fill="#fff" /></>,
  candy: <g transform="rotate(-24 24 24)">
    <path d="M14 24L3 15q3 9 0 18ZM34 24l11-9q-3 9 0 18Z" fill="#ff9db0" /><rect x="11" y="13" width="26" height="22" rx="10" fill="#f0a24a" />
    <path d="M19 13.500q-4 10 0 21M29 13.500q4 10 0 21" {...ink} stroke="#fff0d2" strokeWidth="2.600" />
  </g>,
  racket: blows.racket,
  beam: blows.beam,
  cancel: <path d="M13 13l22 22M35 13L13 35" {...ink} stroke="#fff" strokeWidth="6" />,
  // Casilô's die: a red rounded cube with five cream pips.
  dice: <g transform="rotate(-14 24 24)">
    <rect x="7" y="7" width="34" height="34" rx="8" fill="#c62f46" />
    <rect x="9.500" y="9.500" width="29" height="29" rx="6" {...ink} stroke="#ffd66b" strokeWidth="2" />
    <circle cx="16.500" cy="16.500" r="3.200" fill="#fff3d6" /><circle cx="31.500" cy="16.500" r="3.200" fill="#fff3d6" />
    <circle cx="24" cy="24" r="3.200" fill="#fff3d6" />
    <circle cx="16.500" cy="31.500" r="3.200" fill="#fff3d6" /><circle cx="31.500" cy="31.500" r="3.200" fill="#fff3d6" />
  </g>,
}

export function ActionIcon({ kind }: { kind: ActionKind }) {
  return <svg className="act-icon" viewBox="0 0 48 48" aria-hidden="true">{art[kind]}</svg>
}

export const stopAction: Partial<Record<CityStop, ActionKind>> = {
  grocery: 'basket', pho: 'noodles', square: 'board', garden: 'lighthouse', park: 'kite', bus: 'bus',
  nursing: 'heart', race: 'race', safari: 'ticket', casilo: 'dice',
}


const milkTea = <>
  <path d="M27 13L32 3" {...ink} stroke="#fff" strokeWidth="3" /><path d="M12 14h24l-3 28q-.4 3-3 3H18q-2.600 0-3-3Z" fill="#dba364" />
  <rect x="10" y="10" width="28" height="6" rx="3" fill="#fff" />
  <circle cx="19" cy="40" r="2.300" fill="#3b2416" /><circle cx="25" cy="41" r="2.300" fill="#3b2416" /><circle cx="30" cy="39" r="2.300" fill="#3b2416" /><circle cx="22" cy="35" r="2.300" fill="#3b2416" /><circle cx="28" cy="34" r="2.300" fill="#3b2416" />
</>
const raceArt: Record<RaceItemId, ReactNode> = {
  thermos: milkTea,
  thermos3: milkTea,
  shuttlecock: art.shuttle,
  mangoPeel: <>
    <path d="M8 34Q4 18 18 9 26 4 38 8 31 11 29 19 27 29 40 37 30 43 21 41 12 40 8 34Z" fill="#ffc53d" />
    <path d="M12 32Q10 20 20 13" {...ink} stroke="#fff0b0" strokeWidth="3" /><path d="M38 8l4-3" {...ink} stroke="#5c8f3a" strokeWidth="3.500" />
  </>,
  kiteTow: art.kite,
  bicycleBell: <>
    <path d="M24 8a16 16 0 0 1 16 16v5H8v-5A16 16 0 0 1 24 8Z" fill="#ffd45c" /><path d="M14 22q1-7 8-8.500" {...ink} stroke="#fff6d0" strokeWidth="3" />
    <rect x="5" y="28" width="38" height="6" rx="3" fill="#e8982a" /><circle cx="24" cy="39" r="4.500" fill="#fff" /><circle cx="24" cy="7" r="3.500" fill="#fff" />
  </>,
  xuPouch: <>
    <path d="M17 14Q6 23 6 33q0 11 18 11t18-11q0-10-11-19Z" fill="#c9793e" /><path d="M15 14h18M17 13l-4-8 6 2.500L24 4l5 3.500L35 5l-4 8" {...ink} stroke="#ffd45c" strokeWidth="3.400" />
    <circle cx="24" cy="30" r="8" fill="#ffd45c" /><circle cx="24" cy="30" r="4" {...ink} stroke="#e8982a" strokeWidth="2" />
  </>,
}

/** What waits in the race item button; a lantern while there is none. */
export function RaceItemIcon({ item }: { item: RaceItemId | null }) {
  return (
    <svg className="act-icon" viewBox="0 0 48 48" aria-hidden="true">
      {item ? raceArt[item] : <>
        <path d="M24 3v6M24 37v8" {...ink} stroke="#ffd45c" strokeWidth="2.600" /><ellipse cx="24" cy="23" rx="16" ry="13" fill="#f0553f" />
        <path d="M24 10v26M16 12q-6 11 0 22M32 12q6 11 0 22" {...ink} stroke="#ffb19f" strokeWidth="1.800" /><path d="M17 10h14M17 36h14" {...ink} stroke="#ffd45c" strokeWidth="3.600" />
      </>}
    </svg>
  )
}

const modeArt: Record<RaceMode, ReactNode> = {
  quick: art.race,
  cup: <>
    <path d="M13 11H5q0 12 10 13M35 11h8q0 12-10 13" {...ink} stroke="#f0a92e" strokeWidth="3.500" />
    <path d="M12 6h24v11q0 12-12 12T12 17Z" fill="#ffd45c" /><path d="M17 10v7q0 5 3 7" {...ink} stroke="#fff6d0" strokeWidth="3" />
    <path d="M24 29v7" stroke="#f0a92e" strokeWidth="5" /><rect x="14" y="35" width="20" height="7" rx="3" fill="#f0a92e" />
  </>,
  timeTrial: <>
    <path d="M20 4h8M24 5v6M37 12l3-3" {...ink} stroke="#ffd45c" strokeWidth="4" /><circle cx="24" cy="27" r="17" fill="#ffd45c" /><circle cx="24" cy="27" r="12.500" fill="#fff" />
    <path d="M24 27V18.500M24 27l6 3.500" {...ink} stroke="#ee5338" strokeWidth="3" />
  </>,
}

export function RaceModeIcon({ mode }: { mode: RaceMode }) {
  return <svg viewBox="0 0 48 48" aria-hidden="true">{modeArt[mode]}</svg>
}
