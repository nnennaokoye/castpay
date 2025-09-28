export type Tx = {
  id: string
  to: string
  amount: number
  token: string
  status: 'success' | 'pending' | 'failed'
  timestamp: string
}
