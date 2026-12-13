export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function toVnShiftedDate(date: Date): Date {
  return new Date(date.getTime() + VN_OFFSET_MS);
}

export function getVnNowParts(now: Date = new Date()): {
  dateKey: string;
  timeHHmm: string;
  dayOfWeek: number;
  minutesOfDay: number;
} {
  const shifted = toVnShiftedDate(now);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  return {
    dateKey: `${year}-${month}-${day}`,
    timeHHmm: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    dayOfWeek: shifted.getUTCDay(),
    minutesOfDay: hours * 60 + minutes
  };
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function isWithinQuietHours(
  currentMinutes: number,
  quietStart?: string,
  quietEnd?: string
): boolean {
  if (!quietStart || !quietEnd) return false;
  const start = hhmmToMinutes(quietStart);
  const end = hhmmToMinutes(quietEnd);
  if (start < 0 || end < 0 || start === end) return false;
  if (start < end) {
    return currentMinutes >= start && currentMinutes < end;
  }
  // Khung giờ yên lặng qua đêm (VD: 23:30 -> 06:30)
  return currentMinutes >= start || currentMinutes < end;
}
