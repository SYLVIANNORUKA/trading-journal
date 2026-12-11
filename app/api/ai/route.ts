import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { calculateAnalytics } from "@/lib/analytics";
import type { Trade } from "@/types";

type DayName =
  | "Sunday"
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday";

type TradeSummary = {
  totalTrades: number;
  winRate: number;
  avgR: number;
  totalPnl: number;
  profitFactor: number;
  bestDay: DayName | null;
  worstDay: DayName | null;
  bestHour: number | null;
  byMarket: Record<Trade["market"], number>;
  byDirection: {
    long: { trades: number; pnl: number; winRate: number };
    short: { trades: number; pnl: number; winRate: number };
  };
  last10Trades: Array<{
    symbol: string;
    direction: Trade["direction"];
    pnl: number;
    r_multiple: number;
    tags?: string[];
    notes?: string;
    entry_time: string;
  }>;
  recentTags: string[];
};

type OpenRouterResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
};

const dayNames: DayName[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

async function getSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing Supabase environment variables");
  }

  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      },
    },
  });
}

function buildTradeSummary(trades: Trade[]): TradeSummary {
  const analytics = calculateAnalytics(trades);

  const byMarket: Record<Trade["market"], number> = {
    forex: 0,
    crypto: 0,
    stocks: 0,
    futures: 0,
  };

  const byDirectionBase = {
    long: { trades: 0, pnl: 0, wins: 0 },
    short: { trades: 0, pnl: 0, wins: 0 },
  };

  const dayStats = dayNames.map((day) => ({
    day,
    pnl: 0,
    trades: 0,
  }));
  const hourStats: Array<{ hour: number; pnl: number; trades: number }> = Array.from(
    { length: 24 },
    (_, hour) => ({ hour, pnl: 0, trades: 0 }),
  );

  for (const trade of trades) {
    byMarket[trade.market] += trade.pnl;

    const directionStats = byDirectionBase[trade.direction];
    directionStats.trades += 1;
    directionStats.pnl += trade.pnl;
    if (trade.pnl > 0) directionStats.wins += 1;

    const entryDate = new Date(trade.entry_time);
    const dayIndex = entryDate.getDay();
    const hourIndex = entryDate.getHours();

    dayStats[dayIndex].pnl += trade.pnl;
    dayStats[dayIndex].trades += 1;

    hourStats[hourIndex].pnl += trade.pnl;
    hourStats[hourIndex].trades += 1;
  }

  const dayAverages = dayStats
    .filter((item) => item.trades > 0)
    .map((item) => ({
      day: item.day,
      avgPnl: item.pnl / item.trades,
    }));

  const hourAverages = hourStats
    .filter((item) => item.trades > 0)
    .map((item) => ({
      hour: item.hour,
      avgPnl: item.pnl / item.trades,
    }));

  const bestDay =
    dayAverages.length > 0
      ? dayAverages.reduce((best, current) => (current.avgPnl > best.avgPnl ? current : best)).day
      : null;

  const worstDay =
    dayAverages.length > 0
      ? dayAverages.reduce((worst, current) => (current.avgPnl < worst.avgPnl ? current : worst))
          .day
      : null;

  const bestHour =
    hourAverages.length > 0
      ? hourAverages.reduce((best, current) => (current.avgPnl > best.avgPnl ? current : best)).hour
      : null;

  const sortedTrades = [...trades].sort(
    (a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime(),
  );

  const last10Trades = sortedTrades.slice(0, 10).map((trade) => ({
    symbol: trade.symbol,
    direction: trade.direction,
    pnl: trade.pnl,
    r_multiple: trade.r_multiple,
    tags: trade.tags,
    notes: trade.notes,
    entry_time: trade.entry_time,
  }));

  const recentTags = sortedTrades
    .slice(0, 20)
    .flatMap((trade) => trade.tags ?? [])
    .map((tag) => tag.trim())
    .filter(Boolean);

  return {
    totalTrades: analytics.totalTrades,
    winRate: analytics.winRate,
    avgR: analytics.avgR,
    totalPnl: analytics.totalPnl,
    profitFactor: analytics.profitFactor,
    bestDay,
    worstDay,
    bestHour,
    byMarket: {
      forex: Number(byMarket.forex.toFixed(2)),
      crypto: Number(byMarket.crypto.toFixed(2)),
      stocks: Number(byMarket.stocks.toFixed(2)),
      futures: Number(byMarket.futures.toFixed(2)),
    },
    byDirection: {
      long: {
        trades: byDirectionBase.long.trades,
        pnl: Number(byDirectionBase.long.pnl.toFixed(2)),
        winRate:
          byDirectionBase.long.trades > 0
            ? (byDirectionBase.long.wins / byDirectionBase.long.trades) * 100
            : 0,
      },
      short: {
        trades: byDirectionBase.short.trades,
        pnl: Number(byDirectionBase.short.pnl.toFixed(2)),
        winRate:
          byDirectionBase.short.trades > 0
            ? (byDirectionBase.short.wins / byDirectionBase.short.trades) * 100
            : 0,
      },
    },
    last10Trades,
    recentTags,
  };
}

export async function POST() {
  const openRouterApiKey = process.env.OPENROUTER_API_KEY;

  if (!openRouterApiKey) {
    return NextResponse.json({ error: "Missing OPENROUTER_API_KEY" }, { status: 500 });
  }

  try {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: trades, error: tradesError } = await supabase
      .from("trades")
      .select("*")
      .eq("user_id", user.id)
      .order("entry_time", { ascending: false });

    if (tradesError) {
      return NextResponse.json({ error: tradesError.message }, { status: 500 });
    }

    const typedTrades = (trades ?? []) as Trade[];

    if (typedTrades.length < 1) {
      return NextResponse.json({
        insights: "Please log more trades so I can generate personalized coaching insights.",
        generatedAt: new Date().toISOString(),
        tradeCount: typedTrades.length,
      });
    }

    const summary = buildTradeSummary(typedTrades);

    const prompt = `You are an expert trading coach giving direct,
personalized feedback to THIS trader based on
their actual data.

Here is their trading data: ${JSON.stringify(summary)}

Write a personalized coaching report speaking
DIRECTLY to the trader using "you" and "your" -
never say "they" or "their" or "the trader".

Use exactly these 5 sections with these exact headers:

EDGE ANALYSIS:
[What is YOUR strongest pattern based on YOUR data?
Be specific with YOUR actual numbers]

BIGGEST WEAKNESS:
[What single thing is costing YOU the most money?
Be direct and specific to YOUR trades]

BEST TIME TO TRADE:
[Based on YOUR data, when should YOU focus YOUR trading?]

IMMEDIATE ACTION:
[One specific thing YOU should do differently starting tomorrow]

MINDSET NOTE:
[One honest observation about YOUR trading psychology
based on YOUR patterns]

Rules:
- Always say "you" and "your", never "they" or "their"
- Use their actual numbers and symbols from the data
- Be direct and honest like a real trading coach
- Do NOT use ** or any markdown formatting
- Do NOT use asterisks anywhere
- Plain text only, no bold, no bullets
- Maximum 300 words total
- Each section: title on one line, insight below it`;

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://trademind.app",
        "X-Title": "Trademind",
      },
      body: JSON.stringify({
        model: "meta-llama/llama-3.1-8b-instruct",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1000,
      }),
    });

    const data = (await response.json()) as OpenRouterResponse;

    if (!response.ok) {
      const apiError = data.error?.message ?? "OpenRouter API request failed";
      return NextResponse.json({ error: apiError }, { status: response.status });
    }

    const insights = data.choices?.[0]?.message?.content?.trim() ?? "";

    if (!insights) {
      return NextResponse.json({ error: "No insights returned by AI provider" }, { status: 502 });
    }

    return NextResponse.json({
      insights,
      generatedAt: new Date().toISOString(),
      tradeCount: typedTrades.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
