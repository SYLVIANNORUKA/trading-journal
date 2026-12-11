import type { ParsedTrade } from "@/lib/parsers/mt4";

type TvRow = {
  dateTime: string;
  symbol: string;
  type: string;
  price: string;
  contracts: string;
  profit: string;
};

type TvAltRow = {
  date: string;
  symbol: string;
  side: string;
  price: string;
  qty: string;
  realizedPnl: string;
  commission: string;
};

type OpenPosition = {
  symbol: string;
  price: number;
  size: number;
  time: string;
};

function splitDelimitedLine(line: string, delimiter: "," | "\t"): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      const next = line[i + 1];
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

function parseRows(fileContent: string): string[][] {
  const lines = fileContent
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sample = lines.slice(0, 8).join("\n");
  const delimiter: "," | "\t" = sample.includes("\t") ? "\t" : ",";
  return lines.map((line) => splitDelimitedLine(line, delimiter));
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function parseNumber(value: string): number {
  const cleaned = value.replace(/[$,%\s,]/g, "");
  return Number(cleaned);
}

function parseDateToIso(value: string): string | null {
  const text = value.trim();
  if (!text) return null;

  const fallback = new Date(text);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback.toISOString();
  }

  const m = text.match(
    /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (!m) return null;

  const [, y, mo, d, h = "0", mi = "0", s = "0"] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeSymbol(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  const withoutPrefix = trimmed.includes(":") ? trimmed.split(":").pop() ?? trimmed : trimmed;
  return withoutPrefix.replace(/\s+/g, "");
}

function detectMarket(symbol: string): ParsedTrade["market"] {
  const upper = symbol.toUpperCase();
  if (/(BTC|ETH|SOL|BNB|USDT)/.test(upper)) return "crypto";
  if (upper.includes("XAU") || upper.includes("XAG")) return "forex";
  if (/^[A-Z]{6}$/.test(upper)) return "forex";
  return "stocks";
}

function parseClassicFormat(rows: string[][]): ParsedTrade[] {
  const headerIndex = rows.findIndex((row) => {
    const normalized = row.map(normalizeHeader);
    return normalized.includes("trade #") && normalized.includes("cum. profit");
  });
  if (headerIndex < 0) return [];

  const header = rows[headerIndex].map(normalizeHeader);
  const getIndex = (name: string) => header.indexOf(name);
  const idx = {
    dateTime: getIndex("date/time"),
    type: getIndex("type"),
    market: getIndex("market"),
    price: getIndex("price"),
    contracts: getIndex("contracts"),
    profit: getIndex("profit"),
  };
  if (Object.values(idx).some((v) => v < 0)) return [];

  const openLongBySymbol = new Map<string, OpenPosition[]>();
  const openShortBySymbol = new Map<string, OpenPosition[]>();
  const parsed: ParsedTrade[] = [];

  for (let i = headerIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    const type = (row[idx.type] ?? "").trim();
    const rawMarket = (row[idx.market] ?? "").trim();
    const symbol = normalizeSymbol(rawMarket);
    if (!symbol || !type) continue;

    const isoTime = parseDateToIso(row[idx.dateTime] ?? "");
    const price = parseNumber(row[idx.price] ?? "");
    const contracts = parseNumber(row[idx.contracts] ?? "");
    if (!isoTime || Number.isNaN(price) || Number.isNaN(contracts)) continue;

    if (type === "Entry Long") {
      const stack = openLongBySymbol.get(symbol) ?? [];
      stack.push({ symbol, price, size: contracts, time: isoTime });
      openLongBySymbol.set(symbol, stack);
      continue;
    }

    if (type === "Entry Short") {
      const stack = openShortBySymbol.get(symbol) ?? [];
      stack.push({ symbol, price, size: contracts, time: isoTime });
      openShortBySymbol.set(symbol, stack);
      continue;
    }

    if (type !== "Exit Long" && type !== "Exit Short") continue;

    const profitRaw = (row[idx.profit] ?? "").trim();
    if (!profitRaw) continue;
    const pnl = parseNumber(profitRaw);
    if (Number.isNaN(pnl)) continue;

    if (type === "Exit Long") {
      const stack = openLongBySymbol.get(symbol) ?? [];
      const entry = stack.pop();
      if (!entry) continue;
      parsed.push({
        symbol,
        direction: "long",
        entry_price: entry.price,
        exit_price: price,
        position_size: contracts,
        entry_time: entry.time,
        exit_time: isoTime,
        fees: 0,
        pnl,
        market: detectMarket(symbol),
        tags: ["tradingview-import", "auto-imported"],
      });
      openLongBySymbol.set(symbol, stack);
      continue;
    }

    const stack = openShortBySymbol.get(symbol) ?? [];
    const entry = stack.pop();
    if (!entry) continue;
    parsed.push({
      symbol,
      direction: "short",
      entry_price: entry.price,
      exit_price: price,
      position_size: contracts,
      entry_time: entry.time,
      exit_time: isoTime,
      fees: 0,
      pnl,
      market: detectMarket(symbol),
      tags: ["tradingview-import", "auto-imported"],
    });
    openShortBySymbol.set(symbol, stack);
  }

  return parsed;
}

function parseAlternateFormat(rows: string[][]): ParsedTrade[] {
  const headerIndex = rows.findIndex((row) => {
    const normalized = row.map(normalizeHeader);
    return (
      normalized.includes("date") &&
      normalized.includes("symbol") &&
      normalized.includes("side") &&
      normalized.includes("realized p&l") &&
      normalized.includes("commission") &&
      normalized.includes("order id")
    );
  });
  if (headerIndex < 0) return [];

  const header = rows[headerIndex].map(normalizeHeader);
  const getIndex = (name: string) => header.indexOf(name);
  const idx = {
    date: getIndex("date"),
    symbol: getIndex("symbol"),
    side: getIndex("side"),
    price: getIndex("price"),
    qty: getIndex("qty"),
    realizedPnl: getIndex("realized p&l"),
    commission: getIndex("commission"),
  };
  if (Object.values(idx).some((v) => v < 0)) return [];

  const openBuysBySymbol = new Map<string, OpenPosition[]>();
  const openSellsBySymbol = new Map<string, OpenPosition[]>();
  const parsed: ParsedTrade[] = [];

  for (let i = headerIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    const side = (row[idx.side] ?? "").trim().toLowerCase();
    if (side !== "buy" && side !== "sell") continue;

    const symbol = normalizeSymbol(row[idx.symbol] ?? "");
    const isoTime = parseDateToIso(row[idx.date] ?? "");
    const price = parseNumber(row[idx.price] ?? "");
    const qty = parseNumber(row[idx.qty] ?? "");
    if (!symbol || !isoTime || Number.isNaN(price) || Number.isNaN(qty)) continue;

    if (side === "sell") {
      const openLong = openBuysBySymbol.get(symbol) ?? [];
      if (openLong.length > 0) {
        const pnlRaw = (row[idx.realizedPnl] ?? "").trim();
        if (!pnlRaw) continue;
        const pnl = parseNumber(pnlRaw);
        const commission = parseNumber(row[idx.commission] ?? "0");
        const entry = openLong.shift();
        if (!entry || Number.isNaN(pnl)) continue;
        parsed.push({
          symbol,
          direction: "long",
          entry_price: entry.price,
          exit_price: price,
          position_size: qty,
          entry_time: entry.time,
          exit_time: isoTime,
          fees: Number.isNaN(commission) ? 0 : Math.abs(commission),
          pnl,
          market: detectMarket(symbol),
          tags: ["tradingview-import", "auto-imported"],
        });
        openBuysBySymbol.set(symbol, openLong);
      } else {
        const openShort = openSellsBySymbol.get(symbol) ?? [];
        openShort.push({ symbol, price, size: qty, time: isoTime });
        openSellsBySymbol.set(symbol, openShort);
      }
      continue;
    }

    const openShort = openSellsBySymbol.get(symbol) ?? [];
    if (openShort.length > 0) {
      const pnlRaw = (row[idx.realizedPnl] ?? "").trim();
      if (!pnlRaw) continue;
      const pnl = parseNumber(pnlRaw);
      const commission = parseNumber(row[idx.commission] ?? "0");
      const entry = openShort.shift();
      if (!entry || Number.isNaN(pnl)) continue;
      parsed.push({
        symbol,
        direction: "short",
        entry_price: entry.price,
        exit_price: price,
        position_size: qty,
        entry_time: entry.time,
        exit_time: isoTime,
        fees: Number.isNaN(commission) ? 0 : Math.abs(commission),
        pnl,
        market: detectMarket(symbol),
        tags: ["tradingview-import", "auto-imported"],
      });
      openSellsBySymbol.set(symbol, openShort);
    } else {
      const openLong = openBuysBySymbol.get(symbol) ?? [];
      openLong.push({ symbol, price, size: qty, time: isoTime });
      openBuysBySymbol.set(symbol, openLong);
    }
  }

  return parsed;
}

export function parseTradingView(fileContent: string): ParsedTrade[] {
  const rows = parseRows(fileContent);
  if (rows.length === 0) return [];

  const classic = parseClassicFormat(rows);
  if (classic.length > 0) return classic;

  return parseAlternateFormat(rows);
}

