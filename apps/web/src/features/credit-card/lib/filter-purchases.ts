// Shape mínimo de uma compra pesquisável - desacoplado do schema da API.
export type SearchablePurchase = {
  description: string
  category: string | null
  members: { name: string }[]
}

// Normaliza para comparação: minúsculas + remove acentos (case- e diacrítico-insensível).
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

// Uma compra casa se o termo for substring da descrição, da categoria ou do nome
// de qualquer membro associado (tudo normalizado). Termo vazio/em branco → casa.
export function purchaseMatchesSearch(purchase: SearchablePurchase, term: string): boolean {
  const needle = normalizeText(term).trim()
  if (needle === '') return true

  const haystacks = [
    purchase.description,
    purchase.category ?? '',
    ...purchase.members.map(m => m.name),
  ]

  return haystacks.some(field => normalizeText(field).includes(needle))
}

// Filtra a lista pela busca textual. Termo vazio → retorna todos.
export function filterPurchasesBySearch<T extends SearchablePurchase>(
  purchases: T[],
  term: string,
): T[] {
  if (normalizeText(term).trim() === '') return purchases
  return purchases.filter(purchase => purchaseMatchesSearch(purchase, term))
}
