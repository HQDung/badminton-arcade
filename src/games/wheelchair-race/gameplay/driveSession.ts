import type { DrivePreset } from './raceTuning'

export function createDriveSession() {
  let current: DrivePreset = 2
  let modified = false
  return {
    get preset() { return current },
    get modified() { return modified },
    select(id: DrivePreset) {
      current = id
      if (id !== 2) modified = true
    },
  }
}
