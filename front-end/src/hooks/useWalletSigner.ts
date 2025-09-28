import { useAccount, useSignMessage } from 'wagmi';

export function useWalletSigner() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const signMessage = async (message: string): Promise<string> => {
    if (!isConnected || !address) {
      throw new Error('Wallet not connected');
    }

    try {
      const signature = await signMessageAsync({ message });
      return signature;
    } catch (error) {
      console.error('Signature error:', error);
      throw new Error('Failed to sign message');
    }
  };

  return {
    address,
    isConnected,
    signMessage,
  };
}
