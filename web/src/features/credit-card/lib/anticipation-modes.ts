/** Options of the card anticipation mode select (create and update card forms). */
export const ANTICIPATION_MODE_ITEMS = [
  { value: 'none', label: 'Não antecipa' },
  { value: 'gap', label: 'Pula meses (ex.: Neon)' },
  { value: 'tail', label: 'Encurta o fim (ex.: Nubank)' },
] as const
