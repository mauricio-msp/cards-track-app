/**
 * Navigation range for dropdown calendars. Without it react-day-picker caps the year dropdown at
 * the end of the current year, so dates in next year (planned vacation, January bills) could not
 * be picked.
 */
export function calendarNavRange(
  today: Date = new Date(),
  yearsBack = 10,
  yearsAhead = 10,
): { startMonth: Date; endMonth: Date } {
  return {
    startMonth: new Date(today.getFullYear() - yearsBack, 0, 1),
    endMonth: new Date(today.getFullYear() + yearsAhead, 11, 1),
  }
}
