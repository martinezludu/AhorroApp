'use client'

import * as React from 'react'
import type { Currency } from '@/lib/finance/rates'
import { CURRENCIES, formatMoney } from '@/lib/finance/rates'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface CurrencyCtx {
  display: Currency
  setDisplay: (c: Currency) => void
  fmt: (amount: number) => string
}

const Ctx = React.createContext<CurrencyCtx | null>(null)

export function CurrencyProvider({
  base,
  children,
}: {
  base: Currency
  children: React.ReactNode
}) {
  const [display, setDisplay] = React.useState<Currency>(base)
  const fmt = React.useCallback((amount: number) => formatMoney(amount, display), [display])
  return <Ctx.Provider value={{ display, setDisplay, fmt }}>{children}</Ctx.Provider>
}

export function useCurrency() {
  const ctx = React.useContext(Ctx)
  if (!ctx) throw new Error('useCurrency debe usarse dentro de <CurrencyProvider>')
  return ctx
}

/** Selector de moneda principal para consolidar los totales. */
export function CurrencyToggle() {
  const { display, setDisplay } = useCurrency()
  return (
    <Select value={display} onValueChange={(v) => setDisplay(v as Currency)}>
      <SelectTrigger className="w-[110px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CURRENCIES.map((c) => (
          <SelectItem key={c} value={c}>
            {c}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
