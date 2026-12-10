/**
 * Các hàm tiện ích xử lý ngày và giờ dùng chung cho Lịch ngày & Lịch tuần
 */

export function formatDateToISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeToHHMM(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return '';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getMondayOfDate(dateStr) {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return formatDateToISO(monday);
}

export function addDaysToIsoStr(dateStr, days) {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return d.toISOString().split('T')[0];
}

export const TODAY_STR = formatDateToISO(new Date());

export function formatVietnameseDate(isoString) {
  const parts = isoString.split('-');
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayOfWeek = days[dateObj.getDay()];
  const isToday = isoString === TODAY_STR;
  return `${isToday ? 'Hôm nay, ' : ''}${dayOfWeek}, ngày ${parts[2]} tháng ${parts[1]} năm ${parts[0]}`;
}
