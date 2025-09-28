import React from 'react'

type Action = { label: string; onClick: () => void; icon?: React.ReactNode }

export default function ActionGrid({ actions }: { actions: Action[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {actions.map((a) => (
        <button key={a.label} onClick={a.onClick} className="glass-card py-4 px-3 text-center hover:bg-slate-800/60">
          <div className="mx-auto mb-2 h-9 w-9 rounded-full bg-black/30 grid place-items-center border border-slate-700">
            {a.icon ?? <span className="text-yellow-400">•</span>}
          </div>
          <div className="text-sm">{a.label}</div>
        </button>
      ))}
    </div>
  )
}
