export function detectBrokerFormat(fileContent: string): "mt4" | "mt5" | "tradingview" | "unknown" {
  const normalized = fileContent.toLowerCase();

  const hasTicket = normalized.includes("ticket");
  const hasOpenTime = normalized.includes("open time");
  const hasItem = normalized.includes("item");
  const hasCloseTime = normalized.includes("close time");
  const hasProfit = normalized.includes("profit");
  const hasTradeNumber = normalized.includes("trade #");
  const hasCumProfit = normalized.includes("cum. profit");
  const hasSignal = normalized.includes("signal");
  const hasRealizedPnl = normalized.includes("realized p&l");
  const hasCommission = normalized.includes("commission");
  const hasOrderId = normalized.includes("order id");

  if ((hasTradeNumber && hasCumProfit) || hasSignal || (hasRealizedPnl && hasCommission && hasOrderId)) {
    return "tradingview";
  }

  if (hasTicket && hasOpenTime && hasItem && hasCloseTime && hasProfit) {
    return "mt4";
  }

  return "unknown";
}
