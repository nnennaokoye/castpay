import React from 'react'
import Modal from '../../components/Modal'

type Props = {
  open: boolean
  onClose: () => void
  message?: string
  onShare?: () => void
}

export default function SuccessModal({ open, onClose, message = 'Payment sent!', onShare }: Props) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center space-y-5">
        <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br from-brand-dark to-brand-card grid place-items-center border border-brand-border">
          <div className="h-7 w-7 rounded-full bg-accent-yellow" />
        </div>
        <h3 className="text-2xl font-semibold">Transfer success!!</h3>
        <div className="text-sm text-slate-300">{message}</div>
        <div className="flex gap-3">
          {onShare && <button className="btn-secondary flex-1" onClick={onShare}>Share as cast</button>}
          <button className="btn-primary flex-1" onClick={onClose}>Done</button>
        </div>
      </div>
    </Modal>
  )
}
