"use client";
import React, { useState } from "react";
import { useAccount } from "wagmi";

export default function ReceivePage() {
  const { address, isConnected } = useAccount();
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000); // Reset after 2 seconds
  }

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      <header className="flex items-center justify-between">
        <div className="text-sm text-slate-300">Receive</div>
        <a href="/" className="text-sm text-slate-400 hover:text-slate-200">Close</a>
      </header>

      <div className="glass-card p-6 text-center space-y-4">
        {!isConnected ? (
          <div className="text-sm text-slate-400">Please connect your wallet to receive payments</div>
        ) : (
          <>
            <div className="text-sm text-slate-400">Your wallet address</div>
            <div className="px-3 py-2 rounded-[12px] bg-slate-800 border border-slate-700 text-sm break-all select-all">
              {address}
            </div>
            <div className="flex gap-3">
              <button className="btn-primary flex-1 py-3" onClick={copy}>
                {copied ? "Copied!" : "Copy address"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
