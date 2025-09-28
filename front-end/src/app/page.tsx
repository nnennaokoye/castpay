"use client";
import React, { useState, useEffect } from "react";
import BalanceCard from "../components/BalanceCard";
import ActionGrid from "../components/ActionGrid";
import Transactions from "../components/Transactions";
import SendPaymentModal from "../components/modals/SendPaymentModal";
import ConfirmPaymentModal from "../components/modals/ConfirmPaymentModal";
import SuccessModal from "../components/modals/SuccessModal";
import WalletButton from "../components/WalletButton";
import ApiTest from "../components/ApiTest";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { useWalletSigner } from "../hooks/useWalletSigner";
import { castPayAPI } from "../lib/api";
import type { Tx } from "../types";

export default function Home() {
  const [balance, setBalance] = useState(0);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(false);
  const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null);
  const [paymasterStatus, setPaymasterStatus] = useState<any>(null);
  const { address, isConnected } = useAccount();
  const { signMessage } = useWalletSigner();

  const [sendOpen, setSendOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [pending, setPending] = useState<{ handle: string; amount: number; token: string } | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<string>('');
  const [sendError, setSendError] = useState<string>('');
  const router = useRouter();

  // Initialize app and check backend health
  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('[CastPay] Testing backend connectivity...');
        const health = await castPayAPI.getHealth();
        console.log('[CastPay] Backend health check successful:', health);
        setBackendHealthy(true);
        
        // Check paymaster status
        try {
          const pmStatus = await castPayAPI.getPaymasterStatus();
          console.log('[CastPay] Paymaster status:', pmStatus);
          setPaymasterStatus(pmStatus);
        } catch (error) {
          console.warn('[CastPay] Could not fetch paymaster status:', error);
        }
      } catch (error) {
        console.error('[CastPay] Backend health check failed:', error);
        setBackendHealthy(false);
      }
    };
    
    initializeApp();
  }, []);

  // Fetch balance and transactions when wallet connects
  useEffect(() => {
    if (isConnected && address) {
      fetchBalance();
      fetchTransactions();
    }
  }, [isConnected, address]);

  const fetchBalance = async () => {
    if (!address) {
      console.log('No address available for balance fetch');
      return;
    }
    
    console.log('Fetching balance for address:', address);
    
    try {
      const balanceInfo = await castPayAPI.getBalance(address);
      console.log('Balance info received:', balanceInfo);
      setBalance(parseFloat(balanceInfo.balance));
    } catch (error) {
      console.error('Failed to fetch balance:', error);
      // Set balance to 0 on error to show something
      setBalance(0);
    }
  };

  const fetchTransactions = async () => {
    if (!address) {
      console.log('No address available for transaction fetch');
      return;
    }
    
    try {
      console.log('Fetching transactions for address:', address);
      const transactions = await castPayAPI.getTransactions();
      console.log('Transactions received:', transactions);
      
      // Convert backend transactions to our Tx format
      const convertedTxs: Tx[] = transactions.map((tx: any) => ({
        id: tx.txId || tx.id || crypto.randomUUID(),
        to: tx.to || tx.counterparty || 'Unknown',
        amount: parseFloat(tx.amount) || 0,
        token: tx.token || 'USDC',
        status: tx.status || 'pending',
        timestamp: tx.timestamp || new Date().toISOString(),
      }));
      
      setTxs(convertedTxs);
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
      // Keep existing transactions on error
    }
  };

  async function onSubmitSend(data: { handle: string; amount: number; token: string }) {
    setSendError('');
    setLoading(true);
    
    try {
      // Resolve username to address first
      console.log('[CastPay] Resolving username:', data.handle);
      const resolution = await castPayAPI.resolveUsername(data.handle);
      console.log('[CastPay] Username resolved:', resolution);
      
      setResolvedAddress(resolution.address);
      setPending(data);
      setSendOpen(false);
      setConfirmOpen(true);
    } catch (error: any) {
      console.error('[CastPay] Username resolution failed:', error);
      const msg = error?.message || 'Failed to resolve username';
      const friendlyMsg = msg.includes('not found') || msg.includes('no verified')
        ? `We couldn't find a linked Ethereum address for ${data.handle}. Please ensure they have a verified wallet address and try again.`
        : msg;
      setSendError(friendlyMsg);
    } finally {
      setLoading(false);
    }
  }

  async function onConfirm() {
    if (!pending || !address || !resolvedAddress) return;
    
    setLoading(true);
    setPaymentStatus('Checking paymaster status...');
    
    try {
      // Check paymaster status before proceeding
      try {
        const pmStatus = await castPayAPI.getPaymasterStatus();
        if (pmStatus?.isPaused) {
          alert('Payments are temporarily paused. Please try again later.');
          return;
        }
        if (pmStatus && pmStatus.sponsorshipEnabled === false) {
          alert('Gas sponsorship is currently disabled. Please try again later.');
          return;
        }
      } catch (error) {
        console.warn('[CastPay] Unable to fetch paymaster status, proceeding cautiously:', error);
      }

      setPaymentStatus('Getting nonce...');
      
      // Get nonce for signature
      const nonceInfo = await castPayAPI.getNonce(address);
      const nonce = parseInt(nonceInfo.nonce);
      
      setPaymentStatus('Please sign the message in your wallet...');
      
      // Generate and sign message
      const message = castPayAPI.generateSignatureMessage(
        address,
        resolvedAddress,
        pending.amount.toString(),
        nonce
      );
      const signature = await signMessage(message);
      
      setPaymentStatus('Sending payment...');
      
      // Send payment
      const paymentData = {
        from: address,
        to: resolvedAddress,
        amount: pending.amount.toString(),
        nonce,
        signature,
      };
      
      const result = await castPayAPI.sendPayment(paymentData);
      console.log('[CastPay] Payment sent:', result);

      // Add optimistic transaction to local state
      const newTx: Tx = {
        id: result.txId,
        to: pending.handle,
        amount: pending.amount,
        token: pending.token,
        status: "pending",
        timestamp: new Date().toISOString(),
      };
      setTxs([newTx, ...txs]);
      
      setConfirmOpen(false);
      setPaymentStatus('Payment submitted! Monitoring status...');
      
      // Monitor transaction status
      monitorTransaction(result.txId);
      
    } catch (error: any) {
      console.error('Payment failed:', error);
      const msg = error?.message || 'Payment failed';
      
      // Handle user rejection specifically
      if (error?.code === 4001 || /user rejected/i.test(msg)) {
        setPaymentStatus('Payment was rejected by user');
      } else {
        setPaymentStatus(`Payment failed: ${msg}`);
      }
    } finally {
      setLoading(false);
    }
  }

  const monitorTransaction = async (txId: string) => {
    try {
      const status = await castPayAPI.getTransactionStatus(txId);
      console.log('[CastPay] Transaction status:', status);
      
      // Update transaction in local state
      setTxs(prevTxs => 
        prevTxs.map(tx => 
          tx.id === txId 
            ? { ...tx, status: status.status as any }
            : tx
        )
      );
      
      // Handle final states
      if (status.status === 'success') {
        setPaymentStatus('Payment successful!');
        setSuccessOpen(true);
        // Refresh balance after successful payment
        fetchBalance();
        return;
      }
      
      if (status.status === 'failed') {
        const reason = (status as any)?.details?.error || 'Payment failed. Please try again.';
        setPaymentStatus(`Payment failed: ${reason}`);
        // Refresh balance anyway in case of partial execution
        fetchBalance();
        return;
      }
      
      // Continue monitoring if still processing
      if (status.status === 'pending' || status.status === 'processing' || status.status === 'submitted') {
        setTimeout(() => monitorTransaction(txId), 2000);
      }
    } catch (error) {
      console.error('Failed to check transaction status:', error);
      setPaymentStatus('Error checking transaction status');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      <header className="flex items-center justify-between">
        <div className="text-sm text-slate-300">Home</div>
        <WalletButton />
      </header>

      {/* Status info */}
      <div className="glass-card p-3 text-xs space-y-2">
        <div>Backend: {backendHealthy === null ? '⏳ Checking...' : backendHealthy ? '✅ Connected' : '❌ Offline'}</div>
        <div>Wallet: {isConnected ? '✅ Connected' : '❌ Disconnected'}</div>
        <div>Address: {address || 'Not connected'}</div>
        <div>Balance: {balance} USDC</div>
        {paymasterStatus && (
          <div>Paymaster: {paymasterStatus.isPaused ? '⏸️ Paused' : '✅ Active'}</div>
        )}
        {paymentStatus && (
          <div className="text-yellow-400">Status: {paymentStatus}</div>
        )}
        <div className="flex gap-2">
          <button 
            onClick={fetchBalance} 
            className="btn-secondary px-2 py-1 text-xs"
            disabled={!address}
          >
            Refresh Balance
          </button>
          <button 
            onClick={fetchTransactions} 
            className="btn-secondary px-2 py-1 text-xs"
            disabled={!address}
          >
            Refresh Txs
          </button>
        </div>
      </div>

      <BalanceCard balance={balance} />

      <ActionGrid
        actions={[
          { label: "Send", onClick: () => setSendOpen(true) },
          { label: "Receive", onClick: () => router.push("/receive") },
        ]}
      />

      <Transactions items={txs} />

      <ApiTest />

      <div className="sticky bottom-4">
        <button className="w-full btn-primary py-3">Share a cast</button>
      </div>

      <SendPaymentModal 
        open={sendOpen} 
        onClose={() => setSendOpen(false)} 
        onSubmit={onSubmitSend}
        loading={loading}
        errorMessage={sendError}
      />
      <ConfirmPaymentModal 
        open={confirmOpen} 
        onClose={() => setConfirmOpen(false)} 
        data={pending} 
        onConfirm={onConfirm}
        loading={loading}
        status={paymentStatus}
        toAddress={resolvedAddress}
      />
      <SuccessModal 
        open={successOpen} 
        onClose={() => setSuccessOpen(false)} 
        onShare={() => console.log("Share to Farcaster")}
        message="Your payment was sent successfully!"
      />
    </div>
  );
}
