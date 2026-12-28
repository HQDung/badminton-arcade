import type { Locale } from './fishingI18n'

export function replayCopy(locale: Locale) {
  return locale === 'vi' ? {
    daily: 'Thử thách đàn cá · 30 giây', rod: 'Cần tre chuẩn', best: 'Kỷ lục của bạn', target: 'Điểm bạn bè để so vui',
    fallback: 'Mã thử thách đã cũ hoặc không hợp lệ. Đang mở đàn cá hôm nay.',
    preview: 'Xem thẻ thách đấu', download: 'Tải ảnh PNG', copy: 'Sao chép lời thách và liên kết',
    copied: 'Đã sao chép.', manual: 'Hãy chọn và sao chép lời thách bên dưới.',
    downloadError: 'Trình duyệt không tạo được ảnh.', invite: 'Bạn câu được mấy con trong 30 giây?',
    cardInvite: ['Bạn câu được mấy con', 'trong 30 giây?'] as const, zoom: 'Phóng to thẻ', unzoom: 'Thu nhỏ thẻ',
    ownScore: (score: string) => `Bạn: ${score} · 30 giây`,
    pin: 'Ghim kỷ lục vào Sổ tay', pinned: 'Cá kỷ lục đã ghim', previous: 'Kỷ lục trước',
    saveError: 'Trình duyệt chưa lưu được.', close: 'Đóng',
    frame: 'Khung ảnh tuần', weekly: 'Số ngày đã chơi trong tuần',
  } : {
    daily: 'Daily school challenge · 30 seconds', rod: 'Standard bamboo rod', best: 'Your best', target: 'Friend’s score for fun',
    fallback: 'This challenge code is outdated or invalid. Today’s school is ready to play.',
    preview: 'Preview challenge card', download: 'Download PNG', copy: 'Copy invitation and link',
    copied: 'Copied.', manual: 'Select and copy the invitation below.',
    downloadError: 'This browser could not create the image.', invite: 'How many fish can you catch in 30 seconds?',
    cardInvite: ['How many fish can you', 'catch in 30 seconds?'] as const, zoom: 'Enlarge card', unzoom: 'Shrink card',
    ownScore: (score: string) => `You: ${score} · 30 s`,
    pin: 'Pin record to Journal', pinned: 'Pinned record fish', previous: 'Previous record',
    saveError: 'This browser could not save.', close: 'Close',
    frame: 'Weekly photo frame', weekly: 'Days played this week',
  }
}
