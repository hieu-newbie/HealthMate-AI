/**
 * Chuẩn hóa thời gian theo múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7 cố định, không DST).
 */
export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function toVnShiftedDate(date: Date | string | number = new Date()): Date {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(d.getTime() + VN_OFFSET_MS);
}

/** Trả về YYYY-MM-DD theo múi giờ Asia/Ho_Chi_Minh */
export function getVnDateKey(date: Date | string | number = new Date()): string {
  const shifted = toVnShiftedDate(date);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Trả về HH:mm theo múi giờ Asia/Ho_Chi_Minh */
export function getVnTimeHHmm(date: Date | string | number = new Date()): string {
  const shifted = toVnShiftedDate(date);
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** Thứ trong tuần (0 = Chủ Nhật ... 6 = Thứ Bảy) theo Asia/Ho_Chi_Minh */
export function getVnDayOfWeek(date: Date | string | number = new Date()): number {
  return toVnShiftedDate(date).getUTCDay();
}

/** Trả về danh sách N ngày gần nhất (từ cũ đến mới) dưới dạng YYYY-MM-DD */
export function getRecentVnDateKeys(days: number, reference: Date = new Date()): string[] {
  const result: string[] = [];
  const baseMs = reference.getTime();
  for (let i = days - 1; i >= 0; i--) {
    result.push(getVnDateKey(new Date(baseMs - i * 86_400_000)));
  }
  return result;
}

/** Định dạng hiển thị DD/MM từ YYYY-MM-DD */
export function formatShortVnDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

/** Định dạng hiển thị ngày giờ tiếng Việt (Asia/Ho_Chi_Minh) */
export function formatVnDateTime(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(d);
}

/** Định dạng ngày đầy đủ tiếng Việt: "Chủ Nhật, 13/12/2026" */
export function formatVnFullDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
}

/** Tính số phút ngủ giữa bedTime (HH:mm) và wakeTime (HH:mm), hỗ trợ qua đêm */
export function calculateSleepDurationMinutes(bedTime: string, wakeTime: string): number {
  const [bh, bm] = bedTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if ([bh, bm, wh, wm].some((n) => Number.isNaN(n))) return 0;
  const bedMinutes = bh * 60 + bm;
  let wakeMinutes = wh * 60 + wm;
  if (wakeMinutes <= bedMinutes) {
    wakeMinutes += 24 * 60;
  }
  return wakeMinutes - bedMinutes;
}

/** Chuyển HH:mm thành tổng số phút trong ngày */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export const DAY_OF_WEEK_LABELS: { value: number; short: string; full: string }[] = [
  { value: 1, short: 'T2', full: 'Thứ 2' },
  { value: 2, short: 'T3', full: 'Thứ 3' },
  { value: 3, short: 'T4', full: 'Thứ 4' },
  { value: 4, short: 'T5', full: 'Thứ 5' },
  { value: 5, short: 'T6', full: 'Thứ 6' },
  { value: 6, short: 'T7', full: 'Thứ 7' },
  { value: 0, short: 'CN', full: 'Chủ Nhật' }
];
