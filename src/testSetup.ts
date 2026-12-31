import { vi as vitest } from 'vitest'
import { registerCopy } from './i18n'
import { vi } from './i18n.vi'

// Tests exercise both dictionaries synchronously, while the app registers
// Vietnamese only when the player picks it.
registerCopy('vi', vi)

// `waitFor` gives up after one second unless told otherwise, too soon on a busy machine, where whatever is awaited
// is only late. It still returns as soon as the check passes.
const waitFor = vitest.waitFor
vitest.waitFor = (check, options) => waitFor(check, typeof options === 'number' ? options : { timeout: 10_000, ...options })
