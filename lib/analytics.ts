import type { Analytics, Trade } from "@/types";

export function calculateAnalytics(trades: Trade[]): Analytics {
  const totalTrades = trades.length;
  const winningTrades = trades.filter((trade) => trade.pnl > 0);
  const losingTrades = trades.filter((trade) => trade.pnl < 0);
  const longTrades = trades.filter((trade) => trade.direction === "long");
  const shortTrades = trades.filter((trade) => trade.direction === "short");
  const winningLongTrades = longTrades.filter((trade) => trade.pnl > 0);
  const winningShortTrades = shortTrades.filter((trade) => trade.pnl > 0);

  const totalPnl = trades.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossProfit = winningTrades.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = Math.abs(
    losingTrades.reduce((sum, trade) => sum + trade.pnl, 0),
  );
  const totalR = trades.reduce((sum, trade) => sum + trade.r_multiple, 0);

  const winRate = totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;
  const avgR = totalTrades > 0 ? totalR / totalTrades : 0;
  const avgWin = winningTrades.length > 0 ? grossProfit / winningTrades.length : 0;
  const avgLoss = losingTrades.length > 0 ? grossLoss / losingTrades.length : 0;
  const bestTrade = totalTrades > 0 ? Math.max(...trades.map((trade) => trade.pnl)) : 0;
  const worstTrade = totalTrades > 0 ? Math.min(...trades.map((trade) => trade.pnl)) : 0;
  const longWinRate =
    longTrades.length > 0 ? (winningLongTrades.length / longTrades.length) * 100 : 0;
  const shortWinRate =
    shortTrades.length > 0 ? (winningShortTrades.length / shortTrades.length) * 100 : 0;

  return {
    totalTrades,
    winRate,
    profitFactor: Number.isFinite(profitFactor) ? profitFactor : 0,
    avgR,
    totalPnl,
    grossProfit,
    grossLoss,
    avgWin,
    avgLoss,
    bestTrade,
    worstTrade,
    longWinRate,
    shortWinRate,
  };
}
