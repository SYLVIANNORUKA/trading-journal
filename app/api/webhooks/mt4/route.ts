import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Trade } from "@/types";

type Mt4WebhookTrade = {
  ticket: number;
  symbol: string;
  type: "buy" | "sell";
  lots: number;
  open_price: number;
  close_price: number;
  open_time: string;
  close_time: string;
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

  // Required env vars for MT4 webhook ingestion:
  // - NEXT_PUBLIC_SUPABASE_URL
  // - SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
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
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: ${dateValue}`);
  }
  return parsed.toISOString();
}

export async function POST(request: Request) {
  try {
    const supabase = getServiceSupabaseClient();
    const authHeader = request.headers.get("authorization");
    const webhookToken = parseBearerToken(authHeader);

    if (!webhookToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: connection, error: connectionError } = await supabase
      .from("broker_connections")
      .select("*")
      .eq("webhook_token", webhookToken)
      .eq("broker_type", "mt4")
      .maybeSingle();

    if (connectionError) {
      return NextResponse.json({ error: connectionError.message }, { status: 500 });
    }

    if (!connection) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let tradePayload: Mt4WebhookTrade;
    try {
      tradePayload = (await request.json()) as Mt4WebhookTrade;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    if (!tradePayload.symbol || (tradePayload.type !== "buy" && tradePayload.type !== "sell")) {
      return NextResponse.json({ error: "Invalid trade payload" }, { status: 400 });
    }

    const isPing =
      tradePayload.ticket <= 0 ||
      (tradePayload.comment ?? "").toLowerCase().includes("trademind-ea-ping");
    if (isPing) {
      return NextResponse.json({ success: true, trade_id: "ping" });
    }

    const userId = (connection as BrokerConnection).user_id;
    const entryTime = toIsoDate(tradePayload.open_time);
    const exitTime = toIsoDate(tradePayload.close_time);

    const direction: Trade["direction"] = tradePayload.type === "buy" ? "long" : "short";
    const pnl = tradePayload.profit;
    const fees = Math.abs(tradePayload.commission) + Math.abs(tradePayload.swap);
    const market = detectMarket(tradePayload.symbol);
    const positionSize = tradePayload.lots * 100000;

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
      market,
      direction,
      entry_price: tradePayload.open_price,
      exit_price: tradePayload.close_price,
      position_size: positionSize,
      entry_time: entryTime,
      exit_time: exitTime,
      fees,
      pnl,
      r_multiple: 0,
      notes: tradePayload.comment || undefined,
      tags: ["mt4-sync", "auto-imported"],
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
