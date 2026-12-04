// Date-only sources stay date-only; timestamps are displayed in Vietnam time.
export function assertReleaseDate(value, id = '') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)
    || !Number.isFinite(Date.parse(value)) || new Date(value.slice(0, 10)).toISOString().slice(0, 10) !== value.slice(0, 10)) {
    throw new Error(`Thiếu hoặc sai ngày ra mắt: ${id}`);
  }
  return value;
}
export function formatReleaseDate(value) {
  assertReleaseDate(value);
  const date = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date(value));
  const time = value.length > 10 ? new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value)) : '';
  return `Ra mắt: ${date}${time ? ` · ${time}` : ''}`;
}
export function releaseTime(value) {
  const time = document.createElement('time');
  time.className = 'release-date';
  time.dateTime = value;
  time.textContent = formatReleaseDate(value);
  return time;
}
