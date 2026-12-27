const key = 'badminton-arcade.park-online.v2'
export type ParkChoice = { online: boolean; meet: boolean }

export function readParkChoice(storage?: Pick<Storage, 'getItem'>): ParkChoice {
  try {
    const value = JSON.parse((storage ?? localStorage).getItem(key) ?? 'null')
    return { online: value?.online === true, meet: value?.meet === true }
  } catch { return { online: false, meet: false } }
}

export function saveParkChoice(choice: ParkChoice) {
  try { localStorage.setItem(key, JSON.stringify(choice)) } catch { /* Optional device preference. */ }
}
