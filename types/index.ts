export interface Trade {
  id: string
  user_id: string
  symbol: string
  market: 'forex' | 'crypto' | 'stocks' | 'futures'
  direction: 'long' | 'short'
  entry_price: number
  exit_price: number
  position_size: number
  entry_time: string
  exit_time: string
  fees: number
  pnl: number
  r_multiple: number
  risk_amount?: number
  notes?: string
  tags?: string[]
  screenshot_url?: string
  created_at?: string
}

export interface UserProfile {
  id: string
  email: string
  full_name: string
  plan: 'free' | 'basic' | 'pro'
  created_at: string
}

export interface Analytics {
  totalTrades: number
  winRate: number
  profitFactor: number
  avgR: number
  totalPnl: number
  grossProfit: number
  grossLoss: number
  avgWin: number
  avgLoss: number
  bestTrade: number
  worstTrade: number
  longWinRate: number
  shortWinRate: number
}

export interface DailyPnl {
  date: string
  pnl: number
  trades: number
}

export interface SymbolStats {
  symbol: string
  trades: number
  pnl: number
  winRate: number
}
