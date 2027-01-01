import type { Locale } from './fishingI18n'

export function replayCopy(locale: Locale) {
  return locale === 'vi' ? {
    pin: 'Ghim kỷ lục vào Sổ tay', pinned: 'Cá kỷ lục đã ghim', previous: 'Kỷ lục trước',
    saveError: 'Trình duyệt chưa lưu được.',
  } : {
    pin: 'Pin record to Journal', pinned: 'Pinned record fish', previous: 'Previous record',
    saveError: 'This browser could not save.',
  }
}
