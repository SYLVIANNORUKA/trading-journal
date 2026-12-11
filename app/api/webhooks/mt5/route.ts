import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Trade } from "@/types";

type Mt5WebhookTrade = {
  ticket: number;
  symbol: string;
  type: string;
  volume: number;
  price_open: number;
  price_close: number;
  time_open: string;
  time_close: string;
  commission: number;
  swap: number;
  profit: number;
  comment: string;
};

type BrokerConnection = {
  id: string;
  user_id: string;
  broker_type: "mt4" | "mt5" | "tradingview";
  webhook_token: string;
  trades_synced: number;
  last_synced_at: string | null;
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
  if (upper.includes("BTC") || upper.includes("ETH")) return "crypto";
  if (upper.includes("XAU") || upper.includes("XAG")) return "forex";
  return "forex";
}

function toIsoDate(dateValue: string): string {
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid date value: ${dateValue}`);
  return parsed.toISOString();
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
      .eq("broker_type", "mt5")
      .maybeSingle();

    if (connectionError) {
      return NextResponse.json({ error: connectionError.message }, { status: 500 });
    }
    if (!connection) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let tradePayload: Mt5WebhookTrade;
    try {
      tradePayload = (await request.json()) as Mt5WebhookTrade;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    if (!tradePayload.symbol || !tradePayload.type) {
      return NextResponse.json({ error: "Invalid trade payload" }, { status: 400 });
    }

    const normalizedType = tradePayload.type.toUpperCase();
    if (!normalizedType.includes("BUY") && !normalizedType.includes("SELL")) {
      return NextResponse.json({ error: "Invalid trade payload" }, { status: 400 });
    }

    const isPing =
      tradePayload.ticket <= 0 ||
      (tradePayload.comment ?? "").toLowerCase().includes("trademind-ea-ping");
    if (isPing) {
      return NextResponse.json({ success: true, trade_id: "ping" });
    }

    const userId = (connection as BrokerConnection).user_id;
    const entryTime = toIsoDate(tradePayload.time_open);
    const exitTime = toIsoDate(tradePayload.time_close);
    const direction: Trade["direction"] = normalizedType.includes("BUY") ? "long" : "short";

    const { data: duplicate, error: duplicateError } = await supabase
      .from("trades")
      .select("id")
      .eq("user_id", userId)
      .eq("symbol", tradePayload.symbol.toUpperCase())
      .eq("entry_time", entryTime)
      .maybeSingle();

    if (duplicateError) {
      return NextResponse.json({ error: duplicateError.message }, { status: 500 });
    }
    if (duplicate) {
      return NextResponse.json({ success: true, trade_id: duplicate.id });
    }

    const tradeToInsert: Omit<Trade, "id" | "created_at"> = {
      user_id: userId,
      symbol: tradePayload.symbol.toUpperCase(),
      market: detectMarket(tradePayload.symbol),
      direction,
      entry_price: tradePayload.price_open,
      exit_price: tradePayload.price_close,
      position_size: tradePayload.volume * 100000,
      entry_time: entryTime,
      exit_time: exitTime,
      fees: Math.abs(tradePayload.commission) + Math.abs(tradePayload.swap),
      pnl: tradePayload.profit,
      r_multiple: 0,
      notes: tradePayload.comment || undefined,
      tags: ["mt5-sync", "auto-imported"],
    };

    const { data: insertedTrade, error: insertError } = await supabase
      .from("trades")
      .insert(tradeToInsert)
      .select("id")
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const existingSynced = (connection as BrokerConnection).trades_synced ?? 0;
    const { error: updateError } = await supabase
      .from("broker_connections")
      .update({
        last_synced_at: new Date().toISOString(),
        trades_synced: existingSynced + 1,
      })
      .eq("id", (connection as BrokerConnection).id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, trade_id: insertedTrade.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
