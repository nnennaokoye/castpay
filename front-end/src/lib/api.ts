// CastPay API Integration
export const CASTPAY_CONFIG = {
  API_BASE_URL: "https://00692bb93831.ngrok-free.app",
  USDC_ADDRESS: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d", // Arbitrum Sepolia
  CHAIN_ID: 421614, // Arbitrum Sepolia
};

export interface UserResolution {
  address: string;
  source: string;
  username: string;
  displayName: string;
  fid: number;
}

export interface PaymentRequest {
  from: string;
  to: string;
  amount: string;
  nonce: number;
  signature: string;
}

export interface PaymentResponse {
  txId: string;
  status: string;
  paymasterAddress: string;
  message: string;
}

export interface TransactionStatus {
  txId: string;
  status: 'pending' | 'processing' | 'submitted' | 'success' | 'failed';
  timestamp: number;
  details?: {
    transactionHash: string;
    blockNumber: number;
    paymasterExecuted: boolean;
  };
}

export interface BalanceInfo {
  address: string;
  balance: string;
  paymasterAllowance: string;
  paymasterAddress: string;
}

export interface NonceInfo {
  address: string;
  nonce: string;
}

export interface HealthStatus {
  status: string;
  timestamp: number;
  paymaster?: {
    address: string;
    contractBalance: string;
    isPaused: boolean;
    sponsorshipEnabled: boolean;
  };
  mode: string;
}

export interface PaymasterStatus {
  contractBalance: string;
  totalDeposited: string;
  isPaused: boolean;
  sponsorshipEnabled: boolean;
  userCount: string;
  paymasterAddress: string;
  status: string;
}

class CastPayAPI {
  private baseURL: string;

  constructor(baseURL: string = CASTPAY_CONFIG.API_BASE_URL) {
    this.baseURL = baseURL;
  }

  // Diagnose connection issues
  async diagnoseConnection(): Promise<string> {
    console.log('🔍 Diagnosing connection to backend...');
    
    const result = await this.testConnection();
    
    if (result.isOnline) {
      return '✅ Backend is online and responding';
    }
    
    const suggestions = [
      '❌ Backend connection failed',
      '',
      '🔧 Troubleshooting steps:',
      '1. Check if your backend server is running',
      '2. Verify the ngrok tunnel is active',
      '3. Try restarting ngrok with: ngrok http 3001',
      '4. Update the API_BASE_URL in your config',
      '',
      `📍 Current backend URL: ${this.baseURL}`,
      `🚨 Error: ${result.error}`
    ];
    
    return suggestions.join('\n');
  }

  private async fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    
    // Retry logic for intermittent CORS/network issues
    const maxRetries = 3;
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Making API request to: ${url} (attempt ${attempt}/${maxRetries})`);
        
        // For GET requests, don't send Content-Type to avoid CORS preflight
        const headers: Record<string, string> = {
          'ngrok-skip-browser-warning': 'true',
        };
        
        // Only add Content-Type for POST requests with body
        if (options?.method === 'POST' && options?.body) {
          headers['Content-Type'] = 'application/json';
        }
        
        // Add any custom headers
        if (options?.headers) {
          Object.assign(headers, options.headers);
        }
        
        const response = await fetch(url, {
          ...options,
          headers,
          // Add timeout to prevent hanging requests
          signal: AbortSignal.timeout(10000), // 10 second timeout
        });

        console.log(`Response status: ${response.status} ${response.statusText}`);
        console.log(`Response headers:`, Object.fromEntries(response.headers.entries()));

        if (!response.ok) {
          const responseText = await response.text();
          console.error(`Error response body:`, responseText);
          
          // Try to parse as JSON, fallback to text
          let errorData;
          try {
            errorData = JSON.parse(responseText);
          } catch {
            errorData = { error: responseText };
          }
          
          throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
        }

        const responseText = await response.text();
        
        // Only log response body in development or when debugging
        if ((import.meta as any).env?.DEV || (import.meta as any).env?.VITE_DEBUG_API) {
          console.log(`Success response body:`, responseText);
        }
        
        try {
          return JSON.parse(responseText);
        } catch (parseError) {
          console.error('Failed to parse JSON response:', parseError);
          throw new Error(`Invalid JSON response: ${responseText.substring(0, 100)}...`);
        }
        
      } catch (error) {
        lastError = error as Error;
        console.error(`API Error (${endpoint}) attempt ${attempt}:`, error);
        
        // Check if this is a CORS error
        const isCorsError = error instanceof TypeError && 
          (error.message.includes('Failed to fetch') || 
           error.message.includes('CORS') ||
           error.message.includes('Network request failed'));
        
        // If this is the last attempt, throw a more helpful error
        if (attempt === maxRetries) {
          if (isCorsError) {
            throw new Error(
              `Network connection failed. This might be due to:\n` +
              `• Backend server is not running\n` +
              `• ngrok tunnel is down\n` +
              `• CORS configuration issue\n` +
              `Please check if the backend is accessible at: ${this.baseURL}`
            );
          }
          throw lastError;
        }
        
        // For CORS errors, wait a bit longer before retrying
        const baseDelay = isCorsError ? 2000 : 1000;
        const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), 8000);
        console.log(`${isCorsError ? 'CORS/Network error detected. ' : ''}Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw lastError!;
  }

  // Test backend connectivity (simple ping)
  async testConnection(): Promise<{ isOnline: boolean; error?: string }> {
    try {
      const response = await fetch(`${this.baseURL}/health`, {
        method: 'GET',
        headers: { 'ngrok-skip-browser-warning': 'true' },
        signal: AbortSignal.timeout(5000), // 5 second timeout
      });
      
      if (response.ok) {
        return { isOnline: true };
      } else {
        return { 
          isOnline: false, 
          error: `Server responded with ${response.status}: ${response.statusText}` 
        };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { 
        isOnline: false, 
        error: `Connection failed: ${errorMessage}` 
      };
    }
  }

  // Health Check
  async getHealth(): Promise<HealthStatus> {
    return this.fetchAPI<HealthStatus>('/health');
  }

  // Username Resolution with validation
  async resolveUsername(username: string): Promise<UserResolution> {
    // Remove @ if present and validate
    const cleanUsername = username.replace(/^@/, '').toLowerCase().trim();
    
    if (!cleanUsername) {
      throw new Error('Username cannot be empty');
    }
    
    // Check for common typos in the username you're testing
    if (cleanUsername === 'vitalik.et') {
      console.warn('Possible typo detected: "vitalik.et" should be "vitalik.eth"');
    }
    
    return this.fetchAPI<UserResolution>(`/api/users/resolve/${cleanUsername}`);
  }

  // Get user nonce for signature generation
  async getNonce(address: string): Promise<NonceInfo> {
    return this.fetchAPI<NonceInfo>(`/api/users/nonce/${address}`);
  }

  // Send payment
  async sendPayment(paymentData: PaymentRequest): Promise<PaymentResponse> {
    return this.fetchAPI<PaymentResponse>('/api/payments/transfer', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  }

  // Get transaction status
  async getTransactionStatus(txId: string): Promise<TransactionStatus> {
    return this.fetchAPI<TransactionStatus>(`/api/payments/status/${txId}`);
  }

  // Get balance
  async getBalance(address: string): Promise<BalanceInfo> {
    return this.fetchAPI<BalanceInfo>(`/api/payments/balance/${address}`);
  }

  // Get user transactions with graceful fallback
  async getTransactions(): Promise<any[]> {
    try {
      return this.fetchAPI<any[]>('/api/payments/transactions');
    } catch (error) {
      console.warn('Failed to fetch transactions, returning empty array:', error);
      // Return empty array instead of throwing, so UI doesn't break
      return [];
    }
  }

  // Paymaster status
  async getPaymasterStatus(): Promise<PaymasterStatus> {
    return this.fetchAPI<PaymasterStatus>('/api/paymaster/status');
  }

  // Generate signature message
  generateSignatureMessage(from: string, to: string, amount: string, nonce: number): string {
    return `CastPay:${from}:${to}:${amount}:${nonce}`;
  }

  // Complete payment flow helper
  async processPayment(
    fromAddress: string,
    toUsername: string,
    amount: string,
    signMessage: (message: string) => Promise<string>
  ): Promise<{ txId: string; status: string }> {
    try {
      // 1. Resolve username
      const resolution = await this.resolveUsername(toUsername);
      
      // 2. Get nonce
      const nonceInfo = await this.getNonce(fromAddress);
      const nonce = parseInt(nonceInfo.nonce);
      
      // 3. Generate signature
      const message = this.generateSignatureMessage(fromAddress, resolution.address, amount, nonce);
      const signature = await signMessage(message);
      
      // 4. Submit payment
      const paymentData: PaymentRequest = {
        from: fromAddress,
        to: resolution.address,
        amount,
        nonce,
        signature,
      };
      
      const result = await this.sendPayment(paymentData);
      return { txId: result.txId, status: result.status };
      
    } catch (error) {
      console.error('Payment processing error:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const castPayAPI = new CastPayAPI();
export default castPayAPI;
