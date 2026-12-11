import { createHmac } from "crypto";
import type { BrokerTestResult, NormalizedTrade } from "./index";

type SpotTradeFill = {
  id: number;
  symbol: string;
  isBuyer: boolean;
  qty: string;
  price: string;
  commission: string;
  time: number;
};

type FuturesTradeFill = {
  id: number;
  symbol: string;
  side: "BUY" | "SELL";
  qty: string;
  price: string;
  commission: string;
  time: number;
  realizedPnl?: string;
};

type Fill = {
  symbol: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  fee: number;
  time: number;
  realizedPnl?: number;
};

function sign(secret: string, queryString: string): string {
  return createHmac("sha256", secret).update(queryString).digest("hex");
}

function buildSignedQuery(params: Record<string, string | number>, secret: string): string {
  const query = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)]),
  ).toString();
  const signature = sign(secret, query);
  return `${query}&signature=${signature}`;
}

async function fetchSpotTrades(
  apiKey: string,
  apiSecret: string,
  symbol: string,
  since: Date,
): Promise<Fill[]> {
  const query = buildSignedQuery(
    {
      symbol,
      startTime: since.getTime(),
      limit: 1000,
      timestamp: Date.now(),
    },
    apiSecret,
  );

  const response = await fetch(`https://api.binance.com/api/v3/myTrades?${query}`, {
    headers: { "X-MBX-APIKEY": apiKey },
  });

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as SpotTradeFill[];
  return data.map((trade) => ({
    symbol: trade.symbol,
    side: trade.isBuyer ? "BUY" : "SELL",
    qty: Number(trade.qty),
    price: Number(trade.price),
    fee: Math.abs(Number(trade.commission)),
    time: trade.time,
  }));
}

async function fetchFuturesTrades(
  apiKey: string,
  apiSecret: string,
  symbol: string,
  since: Date,
): Promise<Fill[]> {
  const query = buildSignedQuery(
    {
      symbol,
      startTime: since.getTime(),
      limit: 1000,
      timestamp: Date.now(),
    },
    apiSecret,
  );

  const response = await fetch(`https://fapi.binance.com/fapi/v1/userTrades?${query}`, {
    headers: { "X-MBX-APIKEY": apiKey },
  });

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as FuturesTradeFill[];
  return data.map((trade) => ({
    symbol: trade.symbol,
    side: trade.side,
    qty: Number(trade.qty),
    price: Number(trade.price),
    fee: Math.abs(Number(trade.commission)),
    time: trade.time,
    realizedPnl: trade.realizedPnl ? Number(trade.realizedPnl) : undefined,
  }));
}

function pairFillsToTrades(fills: Fill[]): NormalizedTrade[] {
  const sorted = [...fills]
    .filter((fill) => Number.isFinite(fill.qty) && fill.qty > 0 && Number.isFinite(fill.price))
    .sort((a, b) => a.time - b.time);

  const openBySymbol = new Map<string, Fill[]>();
  const trades: NormalizedTrade[] = [];

  for (const fill of sorted) {
    const queue = openBySymbol.get(fill.symbol) ?? [];
    const oppositeIndex = queue.findIndex((item) => item.side !== fill.side);

    if (oppositeIndex < 0) {
      queue.push(fill);
      openBySymbol.set(fill.symbol, queue);
      continue;
    }

    const entry = queue.splice(oppositeIndex, 1)[0];
    const exit = fill;
    openBySymbol.set(fill.symbol, queue);

    const size = Math.min(entry.qty, exit.qty);
    const fees = entry.fee + exit.fee;
    const direction = entry.side === "BUY" ? "long" : "short";
    const computedPnl =
      direction === "long"
        ? (exit.price - entry.price) * size - fees
        : (entry.price - exit.price) * size - fees;
    const pnl = Number.isFinite(exit.realizedPnl ?? NaN) ? (exit.realizedPnl as number) - fees : computedPnl;

    trades.push({
      symbol: entry.symbol,
      direction,
      entry_price: entry.price,
      exit_price: exit.price,
      position_size: size,
      entry_time: new Date(entry.time).toISOString(),
      exit_time: new Date(exit.time).toISOString(),
      fees,
      pnl,
      r_multiple: 0,
      market: "crypto",
      notes: "Imported from Binance API",
      tags: ["binance-sync", "auto-imported"],
    });
  }

  return trades;
}

export async function testConnection(apiKey: string, apiSecret: string): Promise<BrokerTestResult> {
  try {
    const query = buildSignedQuery({ timestamp: Date.now() }, apiSecret);
    const response = await fetch(`https://api.binance.com/api/v3/account?${query}`, {
      headers: { "X-MBX-APIKEY": apiKey },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, accountId: "", error: `Binance auth failed: ${errorText}` };
    }

    const account = (await response.json()) as { uid?: number; accountType?: string };
    return {
      success: true,
      accountId: String(account.uid ?? account.accountType ?? "binance-account"),
    };
  } catch (error) {
    return {
      success: false,
      accountId: "",
      error: error instanceof Error ? error.message : "Unknown Binance error",
    };
  }
}

export async function fetchTrades(
  apiKey: string,
  apiSecret: string,
  since: Date,
): Promise<NormalizedTrade[]> {
  const symbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"];
  const allFills: Fill[] = [];

  for (const symbol of symbols) {
    const [spot, futures] = await Promise.all([
      fetchSpotTrades(apiKey, apiSecret, symbol, since),
      fetchFuturesTrades(apiKey, apiSecret, symbol, since),
    ]);
    allFills.push(...spot, ...futures);
  }

  return pairFillsToTrades(allFills);
}
