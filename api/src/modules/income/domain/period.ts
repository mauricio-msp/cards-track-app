function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Calendar date (YYYY-MM-DD) in the server's local timezone. */
export function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
