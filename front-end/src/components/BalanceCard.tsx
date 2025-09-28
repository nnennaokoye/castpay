import React from 'react'

type Props = {
  balance: number
  symbol?: string
}

export default function BalanceCard({ balance, symbol = 'USDC' }: Props) {
  return (
    <div className="glass-card bg-gradient-to-br from-slate-800 to-slate-900">
      <div className="text-sm text-slate-300">Current balance</div>
      <div className="mt-2 text-3xl font-semibold tracking-tight">{balance.toLocaleString()} {symbol}</div>
      <div className="mt-6 flex items-center justify-between">
        <div className="text-xs text-slate-400">CastPay • Gasless</div>
        <div className="px-3 py-1 rounded-full bg-black/30 text-xs text-slate-300 border border-slate-700">Arbitrum</div>
      </div>
    </div>
  )
}
