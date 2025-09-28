// CastPay Dashboard UI - Web3 Payment App
// Dark background with yellow accents; reusable components; clean web app design.

import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect, useWriteContract, useChainId, useSignMessage } from "wagmi";

import Layout from "./components/Layout";
import Header from "./components/Header";
import BalanceCard from "./components/BalanceCard";
import ActionBar from "./components/ActionBar";
import Transactions, { type TxItem } from "./components/Transactions";
import Button from "./components/ui/Button";

import SendPaymentModal, { type SendDetails } from "./components/modals/SendPaymentModal";
import ConfirmPaymentModal from "./components/modals/ConfirmPaymentModal";
import SuccessModal from "./components/modals/SuccessModal";
import ReceiveModal from "./components/modals/ReceiveModal";
import { api } from "./lib/api";
import { publicClient, selectedChain } from "./hooks/usePublicClient";

// Minimal ERC-20 ABI for allowance/approve
const ERC20_ABI = [
  { "type": "function", "name": "decimals", "stateMutability": "view", "inputs": [], "outputs": [{ "name": "", "type": "uint8" }] },
  { "type": "function", "name": "allowance", "stateMutability": "view", "inputs": [
    { "name": "owner", "type": "address" },
    { "name": "spender", "type": "address" }
  ], "outputs": [{ "name": "", "type": "uint256" }] },
  { "type": "function", "name": "approve", "stateMutability": "nonpayable", "inputs": [
    { "name": "spender", "type": "address" },
    { "name": "value", "type": "uint256" }
  ], "outputs": [{ "name": "", "type": "bool" }] },
];

// USDC token configuration (address must be provided in frontend env)
const USDC_ADDRESS = (import.meta.env.VITE_USDC_ADDRESS as `0x${string}` | undefined);
const USDC_DECIMALS = Number(import.meta.env.VITE_USDC_DECIMALS ?? 6);

export default function App() {
  const { isConnected, address } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, status, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  
  // Debug logging for connectors
  useEffect(() => {
    console.log('[CastPay] Available connectors:', connectors?.length || 0, 'connectors');
    console.log('[CastPay] Connection status:', status);
    console.log('[CastPay] Environment:', {
      isDev: import.meta.env.DEV,
      mode: import.meta.env.MODE,
      useLocalhost: import.meta.env.VITE_USE_LOCALHOST
    });
    if (error) {
      console.error('[CastPay] Connection error:', error);
      console.error('[CastPay] Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
    }
  }, [connectors, status, error]);
  

  // State: balance fetched from backend; transactions kept locally (TODO: fetch from backend)
  const [balance, setBalance] = useState<string>("0.00");
  const [txs, setTxs] = useState<TxItem[]>([]);
  const [paymasterAddress, setPaymasterAddress] = useState<`0x${string}` | undefined>(undefined);
  const [paymasterAllowance, setPaymasterAllowance] = useState<string>("0"); // in base units (6 decimals)

  // Modal flow state
  const [sendOpen, setSendOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [details, setDetails] = useState<SendDetails | null>(null);
  const [toAddress, setToAddress] = useState<`0x${string}` | "">("");
  const [sendError, setSendError] = useState<string>("");
  const chainMismatch = isConnected && chainId && selectedChain?.id && chainId !== selectedChain.id;

  // Convert base units (6 decimals) to a human-readable decimal string
  function fromBaseUnits(units: string, decimals = 6): string {
    const neg = units.startsWith("-");
    const s = neg ? units.slice(1) : units;
    const padded = s.padStart(decimals + 1, "0");
    const intPart = padded.slice(0, padded.length - decimals);
    const fracPartRaw = padded.slice(padded.length - decimals);
    const fracPart = fracPartRaw.replace(/0+$/, "");
    const value = fracPart ? `${intPart}.${fracPart}` : intPart;
    return neg ? `-${value}` : value;
  }

  // Convert decimal string to base units string (no decimals), supports up to given decimals
  function toBaseUnits(amount: string, decimals = 6): string {
    const [intPartRaw, fracRaw = ""] = amount.split(".");
    const intPart = intPartRaw.replace(/^0+/, "") || "0";
    const frac = (fracRaw + "0".repeat(decimals)).slice(0, decimals);
    const combined = `${intPart}${frac}`.replace(/^0+/, "") || "0";
    return combined;
  }

  

  // App initialization
  useEffect(() => {
    console.log('[CastPay] App initialized');
    console.log('[CastPay] USDC env check:', {
      VITE_USDC_ADDRESS: import.meta.env.VITE_USDC_ADDRESS,
      VITE_USDC_DECIMALS: import.meta.env.VITE_USDC_DECIMALS,
      VITE_USE_LOCALHOST: import.meta.env.VITE_USE_LOCALHOST,
      VITE_USE_SEPOLIA: (import.meta as any).env?.VITE_USE_SEPOLIA
    });
    
    // Test backend connectivity
    const testBackend = async () => {
      try {
        console.log('[CastPay] Testing backend connectivity...');
        const response = await api.health();
        console.log('[CastPay] Backend health check successful:', response);
      } catch (error) {
        console.error('[CastPay] Backend health check failed:', error);
      }
    };
    
    testBackend();
  }, []);

  
  useEffect(() => {
    let abort = false;
    const load = async () => {
      if (!isConnected || !address) return;
      try {
        const b = await api.getBalance(address as `0x${string}`);
        if (abort) return;
        setBalance(b.balance);
        if (b.paymasterAddress) setPaymasterAddress(b.paymasterAddress as `0x${string}`);
        if (b.paymasterAllowance) setPaymasterAllowance(toBaseUnits(b.paymasterAllowance, USDC_DECIMALS));
      } catch (e) {
        
      }
    };
    load();
    return () => { abort = true; };
  }, [isConnected, address]);

  // Load recent transactions from backend when connected
  useEffect(() => {
    let abort = false;
    const loadTxs = async () => {
      if (!isConnected || !address) return;
      try {
        const list = await api.listTransactions(address as `0x${string}`, 20);
        if (abort) return;
        const self = (address as string).toLowerCase();
        const items: TxItem[] = list.map((tx) => {
          const direction: TxItem["direction"] = tx.from.toLowerCase() === self ? "out" : "in";
          const counterparty = direction === "out" ? tx.to : tx.from;
          return {
            id: tx.txId,
            direction,
            counterparty,
            amount: fromBaseUnits(tx.amount, 6),
            token: "USDC",
            date: tx.timestamp ? new Date(tx.timestamp * 1000).toLocaleString() : "",
          };
        });
        setTxs(items);
      } catch (e) {
        
      }
    };
    loadTxs();
    return () => { abort = true; };
  }, [isConnected, address]);

  const openSend = () => setSendOpen(true);
  const openReceive = () => setReceiveOpen(true);

  const handleSendNext = async (d: SendDetails) => {
    setSendError("");
    setPending(true);
    try {
      // Resolve @username -> address
      const res = await api.resolveUsername(d.username);
      setToAddress(res.address as `0x${string}`);
      setDetails(d);
      setSendOpen(false);
      setConfirmOpen(true);
    } catch (e: any) {
      const msg = e?.message || "Failed to resolve username. Please try again.";
      const friendly = msg.includes('not found') || msg.includes('no verified')
        ? `We couldn't find a linked Ethereum address for ${d.username}. Please ensure they have a verified wallet address and try again.`
        : msg;
      setSendError(friendly);
    } finally {
      setPending(false);
    }
  };

  const handleConfirm = async () => {
    if (!details || !address || !toAddress) return;
    if (chainMismatch) {
      alert(`Wrong network. Please switch your wallet to ${selectedChain.name} (chainId ${selectedChain.id}).`);
      return;
    }
    setPending(true);
    try {
      // Check paymaster status first
      try {
        const pm = await api.paymasterStatus();
        if (pm?.isPaused) {
          alert('Payments are temporarily paused. Please try again later.');
          return;
        }
        if (pm && pm.sponsorshipEnabled === false) {
          alert('Gas sponsorship is currently disabled. Please try again later.');
          return;
        }
      } catch (e) {
        console.warn('[CastPay] Unable to fetch paymaster status, proceeding cautiously. Error:', e);
      }

      // Ensure we have token and paymaster configuration for approval
      if (!USDC_ADDRESS) {
        console.warn('[CastPay] VITE_USDC_ADDRESS is not set; skipping approve flow');
        alert('Token configuration missing (USDC address). Please set VITE_USDC_ADDRESS in your .env and restart the dev server.');
        return;
      }
      if (!paymasterAddress) {
        // If there's no paymaster address, approval can't be performed. Avoid proceeding silently.
        console.warn('[CastPay] paymasterAddress is undefined. Approval cannot be performed.');
        alert('Payment processor (paymaster) not available. Please refresh and try again.');
        return;
      }

      // Amount in base units (e.g., 6 decimals for USDC)
      const amountWeiStr = toBaseUnits(details.amount, USDC_DECIMALS);
      const amountWei = BigInt(amountWeiStr);
      console.log('[CastPay][Approve] Prepared values:', {
        USDC_ADDRESS,
        paymasterAddress,
        owner: address,
        spender: paymasterAddress,
        amount: details.amount,
        amountWei: amountWei.toString(),
        decimals: USDC_DECIMALS,
      });

      // If we have token + paymaster, ensure allowance is sufficient
      if (USDC_ADDRESS && paymasterAddress) {
        try {
          // Read live allowance from chain to avoid stale UI state
          console.log('[CastPay][Approve] Reading allowance...', {
            token: USDC_ADDRESS,
            owner: address,
            spender: paymasterAddress,
          });
          const currentAllowance = await publicClient.readContract({
            abi: ERC20_ABI as any,
            address: USDC_ADDRESS,
            functionName: 'allowance',
            args: [address as `0x${string}` , paymasterAddress],
          }) as bigint;
          console.log('[CastPay][Approve] Current allowance:', currentAllowance.toString(), 'Required:', amountWei.toString());
          if (currentAllowance < amountWei) {
            // Trigger wallet popup to approve exact amount for paymaster
            console.log('[CastPay][Approve] Allowance insufficient, requesting approve transaction...');
            const txHash = await writeContractAsync({
              abi: ERC20_ABI as any,
              address: USDC_ADDRESS,
              functionName: 'approve',
              args: [paymasterAddress, amountWei],
            });
            console.log('[CastPay][Approve] Approve tx sent. Hash:', txHash);
            // Wait for confirmation
            const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
            console.log('[CastPay][Approve] Approve tx confirmed. Receipt:', receipt);

            // Update local allowance cache
            setPaymasterAllowance(amountWei.toString());
          } else {
            console.log('[CastPay][Approve] Existing allowance is sufficient. No approve needed.');
          }
        } catch (approveErr: any) {
          const msg = approveErr?.message || '';
          const code = approveErr?.code;
          if (code === 4001 || /User rejected/i.test(msg)) {
            alert("Approval was rejected. No funds were sent.");
            return; // stop flow
          }
          throw approveErr;
        }
      }

      // 1) Get nonce
      const nr = await api.getNonce(address as `0x${string}`);
      const nonce = typeof nr.nonce === 'string' ? parseInt(nr.nonce) : (nr.nonce as number);

      // 2) Sign message per backend spec (backend expects amount in base units when verifying)
      const message = `CastPay:${address}:${toAddress}:${amountWeiStr}:${nonce}`;
      const signature = await signMessageAsync({ message });

      // 3) Send payment request with signature
      const resp = await api.sendPayment({
        from: address as `0x${string}`,
        to: toAddress as `0x${string}`,
        amount: details.amount,
        nonce,
        signature,
      });
      console.log('[CastPay][Payment] Backend sendPayment response:', resp);

      // Do not show success until backend confirms success. Start polling.
      setConfirmOpen(false);
      const id = (resp.txId as string) || crypto.randomUUID();
      // Optimistically add a pending tx entry
      setTxs((prev) => [{ id, direction: "out", counterparty: details.username, amount: details.amount, token: details.token }, ...prev]);

      // Poll status and refresh balance on success/failure
      const poll = async () => {
        try {
          const s = await api.getStatus(id);
          if (s.status === 'success') {
            // refresh balance and show success
            const b = await api.getBalance(address as `0x${string}`);
            setBalance(b.balance);
            setSuccessOpen(true);
            return;
          }
          if (s.status === 'failed') {
            const reason = (s as any)?.details?.error || 'Payment failed. Please try again.';
            alert(reason);
            // Optionally refresh balance anyway
            const b = await api.getBalance(address as `0x${string}`);
            setBalance(b.balance);
            return;
          }
          setTimeout(poll, 1500);
        } catch (e: any) {
          const msg = e?.message || '';
          const code = e?.code;
          if (code === 4001 || /User rejected/i.test(msg)) {
            alert("payment request was rejected. No funds were sent.");
          } else if (e?.details?.error) {
            alert(`Payment failed. Reason: ${e.details.error}`);
          } else {
            alert(msg || "Payment failed. Please try again.");
          }
        }
      }
      poll();
    } catch (e: any) {
      // Handle wallet/user rejection explicitly
      const msg = e?.message || '';
      const code = e?.code;
      if (code === 4001 || /User rejected/i.test(msg)) {
        alert("payment request was rejected. No funds were sent.");
      } else {
        alert(msg || "Payment failed. Please try again.");
      }

    } finally {
      setPending(false);
    if (!details) return;
    // Simple sharing - copy to clipboard or use Web Share API
    const shareText = `I just sent ${details.amount} ${details.token} to ${details.username} with CastPay – gasless on Arbitrum!`;
    
    if (navigator.share) {
      navigator.share({
        title: 'CastPay Payment',
        text: shareText,
        url: window.location.origin,
      }).catch(console.error);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).then(() => {
        alert('Payment details copied to clipboard!');
      }).catch(console.error);
    }
  }
  };

  // Share helper used by SuccessModal
  const handleShare = () => {
    const shareText = "Try CastPay for gasless payments on Arbitrum ✨";
    if (navigator.share) {
      navigator
        .share({
          title: 'CastPay',
          text: shareText,
          url: window.location.origin,
        })
        .catch(console.error);
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText(`${shareText} ${window.location.origin}`)
        .then(() => {
          alert('Share link copied to clipboard!');
        })
        .catch(console.error);
    }
  };

  return (
    <Layout>
      <Header title="CastPay" subtitle="Gasless USDC payments on Arbitrum" />

      {!isConnected ? (
        <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-center">
          <p className="text-slate-300 text-sm">Connect your wallet to start sending gasless payments.</p>
          
          {!connectors?.length ? (
            <div className="mt-4">
              <div className="text-yellow-400 font-semibold text-xs mb-2">No wallet connectors available</div>
              <div className="text-slate-400 text-xs">
                Unable to load wallet connectors. Please refresh the page or try a different browser.
              </div>
            </div>
          ) : (
            <>
              <Button
                className="mt-4"
                variant="primary"
                onClick={() => {
                  try {
                    const connector = connectors?.[0];
                    if (connector) {
                      console.log('[CastPay] Attempting to connect with first available connector');
                      connect({ connector });
                    } else {
                      console.error('[CastPay] No connector available');
                    }
                  } catch (err) {
                    console.error('[CastPay] Connect button error:', err);
                  }
                }}
                disabled={status === "pending"}
              >
                {status === "pending" ? "Connecting..." : "Connect Wallet"}
              </Button>
              
              {connectors?.length > 0 && (
                <div className="text-slate-400 text-xs mt-2">
                  {connectors.length} wallet connector{connectors.length !== 1 ? 's' : ''} available
                  <div className="mt-1 text-slate-500 text-xs">
                    💡 Install MetaMask or Coinbase Wallet for the best experience
                  </div>
                </div>
              )}
            </>
          )}
          
          {error && (
            <div className="text-red-400 font-semibold text-xs mt-2">
              {error?.message || error?.name || 'Connection failed'}
            </div>
          )}
        </div>
      ) : (
        <>
          {chainMismatch && (
            <div className="mt-2 rounded-lg border border-yellow-500/30 bg-yellow-500/10 text-yellow-300 px-4 py-2 text-sm">
              You are connected to the wrong network. Please switch your wallet to <b>{selectedChain.name}</b> (chainId {selectedChain.id}).
            </div>
          )}
          <BalanceCard balance={balance} token="USDC" />

          <div className="mt-4">
            <ActionBar onSend={openSend} onReceive={openReceive} />
          </div>

          <Transactions items={txs} />

          <div className="mt-6 flex items-center justify-center gap-3">
            <Button variant="ghost" onClick={() => {
              const shareText = "Try CastPay for gasless payments on Arbitrum ✨";
              if (navigator.share) {
                navigator.share({
                  title: 'CastPay',
                  text: shareText,
                  url: window.location.origin,
                }).catch(console.error);
              } else if (navigator.clipboard) {
                navigator.clipboard.writeText(`${shareText} ${window.location.origin}`).then(() => {
                  alert('Share link copied to clipboard!');
                }).catch(console.error);
              }
            }}>
              Share CastPay
            </Button>
            <Button variant="secondary" onClick={() => disconnect()}>
              Disconnect
            </Button>
          </div>
        </>
      )}


      {/* Modals */}
      <SendPaymentModal open={sendOpen} onClose={() => setSendOpen(false)} onNext={handleSendNext} loading={pending} errorMessage={sendError} />
      <ConfirmPaymentModal open={confirmOpen} onClose={() => setConfirmOpen(false)} details={details} onConfirm={handleConfirm} loading={pending} toAddress={toAddress || undefined} />
      <SuccessModal open={successOpen} onClose={() => setSuccessOpen(false)} onShare={handleShare} message="Your payment was sent successfully!" />
      <ReceiveModal open={receiveOpen} onClose={() => setReceiveOpen(false)} address={address} />
    </Layout>
  );
}
