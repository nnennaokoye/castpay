'use client'

import React from 'react'
import { useAccount, useConnect, useDisconnect } from 'wagmi'

export default function WalletButton() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 4)}...${addr.slice(-4)}`
  }

  const handleClick = () => {
    if (isConnected) {
      disconnect()
    } else {
      // Connect with the first available connector (usually MetaMask)
      const connector = connectors[0]
      if (connector) {
        connect({ connector })
      }
    }
  }

  return (
    <button
      onClick={handleClick}
      className="btn-secondary px-3 py-2 text-xs"
    >
      {isConnected && address ? formatAddress(address) : 'Connect'}
    </button>
  )
}
