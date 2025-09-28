import React from 'react'
import type { Tx } from '../types'

export default function Transactions({ items }: { items: Tx[] }) {
  return (
    <div className="glass-card">
      <div className="p-4 flex items-center justify-between border-b border-slate-700">
        <div className="font-medium">Recent</div>
        <button className="text-xs text-slate-400 hover:text-slate-200">View all</button>
      </div>
      <ul className="divide-y divide-slate-700">
        {items.length === 0 && (
          <li className="p-4 text-sm text-slate-400">No transactions yet</li>
        )}
        {items.map((tx) => (
          <li key={tx.id} className="p-4 flex items-center justify-between">
            <div>
              <div className="text-sm">To <span className="text-slate-300">{tx.to}</span></div>
              <div className="text-xs text-slate-400">{new Date(tx.timestamp).toLocaleString()}</div>
            </div>
            <div className="text-right">
              <div className="font-medium">{tx.amount} {tx.token}</div>
              <div className="text-xs capitalize text-slate-400">{tx.status}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
