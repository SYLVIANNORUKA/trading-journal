export type ParsedTrade = {
  symbol: string;
  direction: "long" | "short";
  entry_price: number;
  exit_price: number;
  position_size: number;
  entry_time: string;
  exit_time: string;
  fees: number;
  pnl: number;
  market: "forex" | "crypto" | "stocks" | "futures";
  tags?: string[];
};

export type ParseFailure = {
  row: number;
  message: string;
};

export type ParseMT4Result = {
  trades: ParsedTrade[];
  errors: ParseFailure[];
};

type NormalizedRow = {
  ticket: string;
  openTime: string;
  type: string;
  size: string;
  item: string;
  entryPrice: string;
  closeTime: string;
  exitPrice: string;
  commission: string;
  swap: string;
  profit: string;
};

function parseNumber(value: string): number {
  const cleaned = value.replace(/[, ]/g, "");
  return Number(cleaned);
}

function splitCsvLine(line: string): string[] {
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
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

function stripHtmlTags(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .trim();
}

function parseHtmlTableRows(content: string): string[][] {
  const rows: string[][] = [];
  const rowMatches = content.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];

  for (const rowMatch of rowMatches) {
    const cellMatches = rowMatch.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) ?? [];
    if (cellMatches.length === 0) continue;
    rows.push(cellMatches.map((cell) => stripHtmlTags(cell)));
  }

  return rows;
}

function parseCsvRows(content: string): string[][] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(splitCsvLine);
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/\s+/g, " ").trim();
}

function findHeaderRow(rows: string[][]): number {
  for (let i = 0; i < rows.length; i += 1) {
    const normalized = rows[i].map(normalizeHeader);
    if (
      normalized.includes("ticket") &&
      normalized.includes("open time") &&
      normalized.includes("type") &&
      normalized.includes("item")
    ) {
      return i;
    }
  }
  return -1;
}

function parseDateToIso(value: string): string | null {
  const text = value.trim();
  if (!text) return null;

  const mtDateMatch = text.match(/^(\d{4})[.\-/](\d{2})[.\-/](\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (mtDateMatch) {
    const [, year, month, day, hour, minute, second = "00"] = mtDateMatch;
    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    );
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const fallback = new Date(text);
  if (Number.isNaN(fallback.getTime())) return null;
  return fallback.toISOString();
}

function toNormalizedRow(raw: string[], indexMap: Record<string, number>): NormalizedRow {
  const read = (key: string) => raw[indexMap[key]]?.trim() ?? "";
  return {
    ticket: read("ticket"),
    openTime: read("open time"),
    type: read("type"),
    size: read("size"),
    item: read("item"),
    entryPrice: read("entry price"),
    closeTime: read("close time"),
    exitPrice: read("exit price"),
    commission: read("commission"),
    swap: read("swap"),
    profit: read("profit"),
  };
}

function shouldSkipRow(row: NormalizedRow): boolean {
  const type = row.type.toLowerCase();
  if (type.includes("balance") || type.includes("credit") || type.includes("deposit")) return true;
  if (type !== "buy" && type !== "sell") return true;
  if (!row.ticket || !/^\d+$/.test(row.ticket)) return true;
  return false;
}

export function parseMT4WithErrors(fileContent: string): ParseMT4Result {
  const isHtml = /<html|<table|<tr/i.test(fileContent);
  const rows = isHtml ? parseHtmlTableRows(fileContent) : parseCsvRows(fileContent);

  const trades: ParsedTrade[] = [];
  const errors: ParseFailure[] = [];

  if (rows.length === 0) {
    return { trades, errors: [{ row: 0, message: "File appears to be empty." }] };
  }

  const headerIndex = findHeaderRow(rows);
  if (headerIndex < 0) {
    return { trades, errors: [{ row: 0, message: "Could not detect MT4 header row." }] };
  }

  const header = rows[headerIndex].map(normalizeHeader);
  const priceIndices = header
    .map((value, index) => (value === "price" ? index : -1))
    .filter((index) => index >= 0);

  const requiredMap: Record<string, number> = {
    ticket: header.indexOf("ticket"),
    "open time": header.indexOf("open time"),
    type: header.indexOf("type"),
    size: header.indexOf("size"),
    item: header.indexOf("item"),
    "entry price": priceIndices[0] ?? -1,
    "close time": header.indexOf("close time"),
    "exit price": priceIndices[1] ?? -1,
    commission: header.indexOf("commission"),
    swap: header.indexOf("swap"),
    profit: header.indexOf("profit"),
  };

  if (Object.values(requiredMap).some((index) => index < 0)) {
    return {
      trades,
      errors: [{ row: headerIndex + 1, message: "Missing one or more required MT4 columns." }],
    };
  }

  for (let rowIndex = headerIndex + 1; rowIndex < rows.length; rowIndex += 1) {
    const raw = rows[rowIndex];
    if (raw.length === 0) continue;

    const row = toNormalizedRow(raw, requiredMap);
    if (shouldSkipRow(row)) continue;

    const direction = row.type.toLowerCase() === "buy" ? "long" : "short";
    const entryPrice = parseNumber(row.entryPrice);
    const exitPrice = parseNumber(row.exitPrice);
    const lotSize = parseNumber(row.size);
    const profit = parseNumber(row.profit);
    const commission = parseNumber(row.commission || "0");
    const swap = parseNumber(row.swap || "0");
    const entryTime = parseDateToIso(row.openTime);
    const exitTime = parseDateToIso(row.closeTime);

    if (
      Number.isNaN(entryPrice) ||
      Number.isNaN(exitPrice) ||
      Number.isNaN(lotSize) ||
      Number.isNaN(profit) ||
      !entryTime ||
      !exitTime
    ) {
      errors.push({ row: rowIndex + 1, message: "Failed to parse trade row values." });
      continue;
    }

    trades.push({
      symbol: row.item.toUpperCase(),
      direction,
      entry_price: entryPrice,
      exit_price: exitPrice,
      position_size: lotSize * 100000,
      entry_time: entryTime,
      exit_time: exitTime,
      fees: Math.abs(commission + swap),
      pnl: profit,
      market: "forex",
    });
  }

  return { trades, errors };
}

export function parseMT4(fileContent: string): ParsedTrade[] {
  return parseMT4WithErrors(fileContent).trades;
}
