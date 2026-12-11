import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Trade } from "@/types";

type TradingViewWebhookPayload = {
  symbol: string;
  action: "buy" | "sell";
  price: number;
  quantity: number;
  type: "entry" | "exit";
  trade_id: string;
  profit?: number;
  comment?: string;
};

type BrokerConnection = {
  id: string;
  user_id: string;
  broker_type: "mt4" | "mt5" | "tradingview";
  webhook_token: string;
  trades_synced: number;
};

function getServiceSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function parseBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token) return null;
  return token.trim();
}

function detectMarket(symbol: string): Trade["market"] {
  const upper = symbol.toUpperCase();
  if (upper.includes("BTC") || upper.includes("ETH") || upper.includes("SOL") || upper.includes("BNB")) {
    return "crypto";
  }
  if (upper.includes("XAU") || upper.includes("XAG")) return "forex";
  if (/^[A-Z]{1,6}$/.test(upper)) return "forex";
  return "stocks";
}

function buildTradeIdTag(tradeId: string): string {
  return `tv-trade-id:${tradeId}`;
}

export async function POST(request: Request) {
  try {
    const supabase = getServiceSupabaseClient();
    const webhookToken = parseBearerToken(request.headers.get("authorization"));

    if (!webhookToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: connection, error: connectionError } = await supabase
      .from("broker_connections")
      .select("*")
      .eq("webhook_token", webhookToken)
      .eq("broker_type", "tradingview")
      .maybeSingle();

    if (connectionError) {
      return NextResponse.json({ error: connectionError.message }, { status: 500 });
    }
    if (!connection) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let payload: TradingViewWebhookPayload;
    try {
      payload = (await request.json()) as TradingViewWebhookPayload;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    if (
      !payload.symbol ||
      !payload.trade_id ||
      (payload.action !== "buy" && payload.action !== "sell") ||
      (payload.type !== "entry" && payload.type !== "exit")
    ) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const userId = (connection as BrokerConnection).user_id;
    const nowIso = new Date().toISOString();
    const direction: Trade["direction"] = payload.action === "buy" ? "long" : "short";
    const market = detectMarket(payload.symbol);
    const positionSize = Number(payload.quantity || 0);
    const tradeIdTag = buildTradeIdTag(payload.trade_id);

    const tradeIdNote = `tv-trade-id:${payload.trade_id}`;

    if (payload.type === "entry") {
      const { data: existingEntry, error: existingError } = await supabase
        .from("trades")
        .select("id")
        .eq("user_id", userId)
        .ilike("notes", `${tradeIdNote}%`)
        .maybeSingle();

      if (existingError) {
        return NextResponse.json({ error: existingError.message }, { status: 500 });
      }

      if (!existingEntry) {
        const entryTrade: Omit<Trade, "id" | "created_at"> = {
          user_id: userId,
          symbol: payload.symbol.toUpperCase(),
          market,
          direction,
          entry_price: payload.price,
          exit_price: 0,
          position_size: positionSize,
          entry_time: nowIso,
          exit_time: nowIso,
          fees: 0,
          pnl: 0,
          r_multiple: 0,
          notes: payload.comment ? `${tradeIdNote}\n${payload.comment}` : tradeIdNote,
          tags: ["tradingview-sync", "auto-imported", tradeIdTag],
        };

        const { error: insertError } = await supabase.from("trades").insert(entryTrade);
        if (insertError) {
          return NextResponse.json({ error: insertError.message }, { status: 500 });
        }
      }
    } else {
      const { data: openTrade, error: openTradeError } = await supabase
        .from("trades")
        .select("*")
        .eq("user_id", userId)
        .ilike("notes", `${tradeIdNote}%`)
        .order("created_at", { ascending: false })
        .maybeSingle();

      if (openTradeError) {
        return NextResponse.json({ error: openTradeError.message }, { status: 500 });
      }

      if (!openTrade) {
        return NextResponse.json({ error: "No matching open trade found for exit alert" }, { status: 404 });
      }

      const pnl =
        typeof payload.profit === "number"
          ? payload.profit
          : openTrade.direction === "long"
            ? (payload.price - openTrade.entry_price) * openTrade.position_size
            : (openTrade.entry_price - payload.price) * openTrade.position_size;

      const updatedNotes = payload.comment
        ? `${openTrade.notes ? `${openTrade.notes}\n` : ""}${payload.comment}`
        : openTrade.notes;

      const { error: updateTradeError } = await supabase
        .from("trades")
        .update({
          exit_price: payload.price,
          exit_time: nowIso,
          pnl,
          notes: updatedNotes,
        })
        .eq("id", openTrade.id)
        .eq("user_id", userId);

      if (updateTradeError) {
        return NextResponse.json({ error: updateTradeError.message }, { status: 500 });
      }
    }

    const existingSynced = (connection as BrokerConnection).trades_synced ?? 0;
    const { error: updateConnectionError } = await supabase
      .from("broker_connections")
      .update({
        last_synced_at: nowIso,
        trades_synced: existingSynced + 1,
      })
      .eq("id", (connection as BrokerConnection).id);

    if (updateConnectionError) {
      return NextResponse.json({ error: updateConnectionError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
