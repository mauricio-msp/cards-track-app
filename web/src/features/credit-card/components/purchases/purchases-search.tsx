import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { usePurchasesFilter } from '@/hooks/use-purchases-filter'

export function PurchasesSearch({ className }: { className?: string }) {
  const { search, setSearch } = usePurchasesFilter()
  const [value, setValue] = useState(search)
  const debounced = useDebouncedValue(value, 300)

  // Ref keeps the effect free of setSearch's unstable identity (recreated each render).
  const setSearchRef = useRef(setSearch)
  setSearchRef.current = setSearch

  // Push the debounced term into the shared filter state (URL).
  useEffect(() => {
    setSearchRef.current(debounced)
  }, [debounced])

  // Reflect external resets (e.g. "Limpar filtros") back into the input.
  useEffect(() => {
    if (search === '') setValue('')
  }, [search])

  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      {/* type="text" + role="searchbox": keeps search semantics without the browser's
          native clear button (type="search"), so only the custom "Limpar busca" shows. */}
      <InputGroupInput
        type="text"
        role="searchbox"
        enterKeyHint="search"
        value={value}
        onChange={event => setValue(event.target.value)}
        placeholder="Buscar compras…"
        aria-label="Buscar compras"
      />
      {value !== '' && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" onClick={() => setValue('')} aria-label="Limpar busca">
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
