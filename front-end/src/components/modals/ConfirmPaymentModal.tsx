import React from 'react'
import Modal from '../../components/Modal'

type Props = {
  open: boolean
  onClose: () => void
  data: { handle: string; amount: number; token: string } | null
  onConfirm: () => void
  loading?: boolean
  status?: string
  toAddress?: string
}

export default function ConfirmPaymentModal({ open, onClose, data, onConfirm, loading, status, toAddress }: Props) {
  if (!data) return null
  return (
    <Modal open={open} onClose={onClose}>
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Confirm Payment</h3>
        <div className="text-slate-300">Send <span className="font-semibold">{data.amount} {data.token}</span> to <span className="font-semibold">{data.handle}</span>?</div>
        {toAddress && (
          <div className="text-xs text-slate-400 break-all">
            Address: {toAddress}
          </div>
        )}
        <div className="text-xs text-slate-400">Gasless – no ETH required</div>
        
        {status && (
          <div className="text-sm text-slate-300 bg-slate-800 p-3 rounded-lg">
            {status}
          </div>
        )}
        
        <div className="flex gap-3">
          <button 
            className="btn-secondary flex-1" 
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button 
            className="btn-primary flex-1" 
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : 'Confirm'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
