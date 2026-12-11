import { createHmac } from "crypto";
import type { BrokerTestResult, NormalizedTrade } from "./index";

type BybitExecution = {
  symbol: string;
  side: "Buy" | "Sell";
  execPrice: string;
  execQty: string;
  execFee: string;
  execTime: string;
  closedPnl?: string;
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

function signBybit(apiSecret: string, apiKey: string, query: string, timestamp: string): string {
  const recvWindow = "5000";
  const payload = `${timestamp}${apiKey}${recvWindow}${query}`;
  return createHmac("sha256", apiSecret).update(payload).digest("hex");
}

async function bybitGet(
  path: string,
  params: Record<string, string | number>,
  apiKey: string,
  apiSecret: string,
): Promise<Response> {
  const query = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)]),
  ).toString();
  const timestamp = String(Date.now());
  const signature = signBybit(apiSecret, apiKey, query, timestamp);

  return fetch(`https://api.bybit.com${path}?${query}`, {
    headers: {
      "X-BAPI-API-KEY": apiKey,
      "X-BAPI-TIMESTAMP": timestamp,
      "X-BAPI-RECV-WINDOW": "5000",
      "X-BAPI-SIGN": signature,
    },
  });
}

async function fetchExecutionCategory(
  apiKey: string,
  apiSecret: string,
  category: "spot" | "linear",
  since: Date,
): Promise<Fill[]> {
  const response = await bybitGet(
    "/v5/execution/list",
    {
      category,
      startTime: since.getTime(),
      limit: 200,
    },
    apiKey,
    apiSecret,
  );

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as { result?: { list?: BybitExecution[] } };
  const executions = data.result?.list ?? [];

  return executions.map((item) => ({
    symbol: item.symbol,
    side: item.side === "Buy" ? "BUY" : "SELL",
    qty: Number(item.execQty),
    price: Number(item.execPrice),
    fee: Math.abs(Number(item.execFee)),
    time: Number(item.execTime),
    realizedPnl: item.closedPnl ? Number(item.closedPnl) : undefined,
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
      notes: "Imported from Bybit API",
      tags: ["bybit-sync", "auto-imported"],
    });
  }

  return trades;
}

export async function testConnection(apiKey: string, apiSecret: string): Promise<BrokerTestResult> {
  try {
    const response = await bybitGet("/v5/account/info", {}, apiKey, apiSecret);
    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, accountId: "", error: `Bybit auth failed: ${errorText}` };
    }

    const data = (await response.json()) as {
      result?: { list?: Array<{ uid?: string; accountType?: string }> };
      retCode?: number;
      retMsg?: string;
    };

    if (data.retCode && data.retCode !== 0) {
      return { success: false, accountId: "", error: data.retMsg || "Bybit auth failed" };
    }

    const account = data.result?.list?.[0];
    return {
      success: true,
      accountId: account?.uid || account?.accountType || "bybit-account",
    };
  } catch (error) {
    return {
      success: false,
      accountId: "",
      error: error instanceof Error ? error.message : "Unknown Bybit error",
    };
  }
}

export async function fetchTrades(
  apiKey: string,
  apiSecret: string,
  since: Date,
): Promise<NormalizedTrade[]> {
  const [spotFills, linearFills] = await Promise.all([
    fetchExecutionCategory(apiKey, apiSecret, "spot", since),
    fetchExecutionCategory(apiKey, apiSecret, "linear", since),
  ]);

  return pairFillsToTrades([...spotFills, ...linearFills]);
}
