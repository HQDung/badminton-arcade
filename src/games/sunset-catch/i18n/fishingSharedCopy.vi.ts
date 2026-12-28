import type { catchPopupEn, endlessEn, rodGuideEn } from './fishingSharedCopy.en'

type Widen<T> =
  T extends string ? string :
  T extends number ? number :
  T extends boolean ? boolean :
  T extends (...args: infer A) => infer R ? (...args: A) => Widen<R> :
  T extends readonly (infer U)[] ? readonly Widen<U>[] :
  T extends object ? { [K in keyof T]: Widen<T[K]> } :
  T

export const catchPopupVi: Widen<typeof catchPopupEn> = { record: 'Kỷ lục mới', cm: 'cm', kg: 'kg' }

export const rodGuideVi: Widen<typeof rodGuideEn> = {
  carpet: 'Giữ để khóa hướng tối đa 1 giây · Nhả để lao xuống',
  holdRelease: 'Nhả để lao xuống',
}

export const endlessVi: Widen<typeof endlessEn> = {
  title: 'Vực vô tận',
  lockedCta: 'Qua màn 120 để mở',
  lockedHint: 'Hoàn thành màn 120 với ít nhất 1★ để mở Vực vô tận.',
  thisWeek: 'Tuần này',
  weekLabel: (week: string) => `Tuần ${week}`,
  resetAt: (localTime: string) => `Đổi tuần: ${localTime} (giờ máy)`,
  rulesNote: 'Tắt trợ lực · Không tính sao',
  personalBest: 'Kỷ lục cá nhân',
  weeklyBest: 'Kỷ lục tuần',
  noRecord: '—',
  bestLine: (score: number, wave: number) => `${score} · Đ${wave}`,
  rodHeading: 'Chọn cần đã mở (khóa suốt lượt)',
  lockedRod: 'Cần chưa mở',
  start: 'Bắt đầu',
  close: 'Đóng',
  wave: (n: number) => `Đợt ${n}`,
  waveCompact: (n: number) => `Đ${n}`,
  score: (n: number | string) => `Điểm ${n}`,
  scoreAria: (n: number) => `Điểm ${n}`,
  heartsAria: (left: number, max: number) => `Còn ${left}/${max} tim`,
  newRecordBadge: 'KỶ LỤC MỚI!',
  phaseNames: {
    build: 'Tăng áp',
    peak: 'Đỉnh',
    ease: 'Hạ nhịp',
    rest: 'Nghỉ',
  },
  phaseShort: (idx: number, total: number) => `${idx}/${total}`,
  restCountdown: (sec: string) => `Nghỉ · ${sec}s`,
  restNext: (region: string, boss: string) => `Kế tiếp: ${region} · ${boss}`,
  recoverChoice: 'Hồi +1',
  refillChoice: 'Nạp ô',
  fullChoice: 'Đã đầy',
  transitioning: 'Chuyển pha…',
  resumingIn: (sec: number) => `Tiếp tục sau ${sec}s…`,
  liftFinger: 'Nhả tay để thả mới',
  phaseCleared: (pts: number) => `Qua pha +${pts}`,
  phaseFailedHeart: 'Hụt mục tiêu · −1 ♥',
  pause: 'Tạm dừng',
  weekCodeLabel: 'Mã tuần',
  endRun: 'Kết thúc lượt',
  endRunConfirm: 'Xác nhận kết thúc?',
  endRunCancel: 'Chơi tiếp',
  continueBtn: 'Tiếp tục',
  runOver: 'Hết lượt',
  waveReached: 'Đợt đã tới',
  wavesCompleted: 'Đợt đủ 3 pha',
  bossesDefeated: 'Boss đã thắng',
  stopReasonLabel: 'Lý do',
  stopReasons: {
    hearts: 'Hết tim',
    ended: 'Kết thúc lượt',
  },
  rodUsed: 'Cần câu',
  newBadge: 'Mới!',
  notSaved: 'Chưa lưu',
  retrySave: 'Thử lưu lại',
  retry: 'Chơi lại',
  changeRod: 'Đổi cần',
  home: 'Trang chủ',
  weekRolledOver: 'Đã sang tuần mới. Xác nhận lại bảng chuẩn bị cho tuần mới.',
}
