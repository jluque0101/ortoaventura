/** Local calendar date as `YYYY-MM-DD`, optionally shifted by whole days. */
export function getCalendarDateString(offsetDays = 0, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + offsetDays);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}
