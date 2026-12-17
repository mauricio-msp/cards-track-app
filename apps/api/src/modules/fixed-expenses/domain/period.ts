function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Calendar date (YYYY-MM-DD) in the server's local timezone. */
export function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** First and last day of a 0-based month, as YYYY-MM-DD. */
export function monthRange(year: number, month: number): { from: string; to: string } {
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return {
    from: `${year}-${pad(month + 1)}-01`,
    to: `${year}-${pad(month + 1)}-${pad(lastDay)}`,
  }
}

/** Last day of the month `monthsAhead` months after `now`: how far recurring bills are generated. */
export function recurringHorizon(now: Date, monthsAhead = 12): string {
  const index = now.getFullYear() * 12 + now.getMonth() + monthsAhead
  return monthRange(Math.floor(index / 12), index % 12).to
}
