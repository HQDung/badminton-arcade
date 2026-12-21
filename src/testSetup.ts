import { registerCopy } from './i18n'
import { vi } from './i18n.vi'

// Tests exercise both dictionaries synchronously, while the app registers
// Vietnamese only when the player picks it.
registerCopy('vi', vi)
