import type { BrokerTestResult, NormalizedTrade } from "./index";

type OandaTrade = {
  id: string;
  instrument: string;
  currentUnits?: string;
  initialUnits?: string;
  price?: string;
  averageClosePrice?: string;
  closeTime?: string;
  openTime?: string;
  financing?: string;
  commission?: string;
  realizedPL?: string;
};

function getOandaBaseUrl(): string {
  return "https://api-fxpractice.oanda.com";
}

function toNumber(value: string | undefined, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeOandaTrade(trade: OandaTrade): NormalizedTrade {
  const units = toNumber(trade.currentUnits, toNumber(trade.initialUnits));
  const direction: "long" | "short" = units > 0 ? "long" : "short";
  const entryPrice = toNumber(trade.price, 0);
  const exitPrice = toNumber(trade.averageClosePrice, entryPrice);
  const pnl = toNumber(trade.realizedPL, 0);
  const fees = Math.abs(toNumber(trade.financing, 0)) + Math.abs(toNumber(trade.commission, 0));

  return {
    symbol: trade.instrument,
    direction,
    entry_price: entryPrice,
    exit_price: exitPrice,
    position_size: Math.abs(units),
    entry_time: new Date(trade.openTime || new Date().toISOString()).toISOString(),
    exit_time: new Date(trade.closeTime || new Date().toISOString()).toISOString(),
    fees,
    pnl,
    r_multiple: 0,
    market: "forex",
    notes: "Imported from OANDA API",
    tags: ["oanda-sync", "auto-imported"],
  };
}

export async function testConnection(
  apiKey: string,
  _apiSecret: string,
  accountId?: string,
): Promise<BrokerTestResult> {
  try {
    const response = await fetch(`${getOandaBaseUrl()}/v3/accounts`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, accountId: "", error: `OANDA auth failed: ${errorText}` };
    }

    const data = (await response.json()) as { accounts?: Array<{ id?: string }> };
    const firstAccount = data.accounts?.[0]?.id ?? "";

    return {
      success: true,
      accountId: accountId || firstAccount || "oanda-account",
    };
  } catch (error) {
    return {
      success: false,
      accountId: "",
      error: error instanceof Error ? error.message : "Unknown OANDA error",
    };
  }
}

export async function fetchTrades(
  apiKey: string,
  _apiSecret: string,
  since: Date,
  accountId?: string,
): Promise<NormalizedTrade[]> {
  if (!accountId) {
    return [];
  }

  const params = new URLSearchParams({
    state: "CLOSED",
    from: since.toISOString(),
  }).toString();

  const response = await fetch(`${getOandaBaseUrl()}/v3/accounts/${accountId}/trades?${params}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as { trades?: OandaTrade[] };
  const closedTrades = data.trades ?? [];
  return closedTrades.map(normalizeOandaTrade);
}
