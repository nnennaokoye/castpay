import React, { useState } from 'react'
import Modal from '../../components/Modal'

type Props = {
  open: boolean
  onClose: () => void
  onSubmit: (data: { handle: string; amount: number; token: string }) => void
  loading?: boolean
  errorMessage?: string
}

export default function SendPaymentModal({ open, onClose, onSubmit, loading, errorMessage }: Props) {
  const [handle, setHandle] = useState('')
  const [amount, setAmount] = useState('')
  const [token, setToken] = useState('USDC')

  const canSubmit = handle.trim().length > 1 && Number(amount) > 0

  return (
    <Modal open={open} onClose={onClose}>
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Send Payment</h3>
        <div className="space-y-3">
          <input 
            className="input" 
            placeholder="@username" 
            value={handle} 
            onChange={(e) => setHandle(e.target.value)}
            disabled={loading}
          />
          <div className="flex gap-3">
            <input 
              className="input" 
              placeholder="Amount" 
              value={amount} 
              onChange={(e) => setAmount(e.target.value)}
              disabled={loading}
            />
            <select 
              className="input max-w-[140px]" 
              value={token} 
              onChange={(e) => setToken(e.target.value)}
              disabled={loading}
            >
              <option>USDC</option>
            </select>
          </div>
        </div>
        
        {errorMessage && (
          <div className="text-sm text-red-400 bg-red-500/10 p-3 rounded-lg">
            {errorMessage}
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
            disabled={!canSubmit || loading} 
            onClick={() => onSubmit({ handle, amount: Number(amount), token })} 
            className={`flex-1 btn-primary ${(!canSubmit || loading) ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {loading ? 'Resolving...' : 'Continue'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
