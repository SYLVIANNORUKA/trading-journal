import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { decrypt } from "@/lib/encryption";
import { getBrokerClient } from "@/lib/brokers";
import type { Trade } from "@/types";

type BrokerApiConnectionRow = {
  id: string;
  user_id: string;
  broker: "binance" | "bybit" | "oanda";
  account_id: string | null;
  api_key_encrypted: string;
  api_secret_encrypted: string;
  status: string;
  last_synced_at: string | null;
  trades_synced: number;
};

type SyncRequestBody = {
  connectionId?: string;
};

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

async function getAuthenticatedUserId() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { userId: null, error: "Unauthorized" };
  }

  return { userId: user.id, error: null };
}

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getAuthenticatedUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const body = (await request.json()) as SyncRequestBody;
    if (!body.connectionId) {
      return NextResponse.json({ error: "Missing connectionId" }, { status: 400 });
    }

    const { data: connection, error: connectionError } = await supabase
      .from("broker_api_connections")
      .select("*")
      .eq("id", body.connectionId)
      .eq("user_id", userId)
      .maybeSingle();

    if (connectionError) {
      return NextResponse.json({ error: connectionError.message }, { status: 500 });
    }
    if (!connection) {
      return NextResponse.json({ error: "Connection not found" }, { status: 404 });
    }

    const conn = connection as BrokerApiConnectionRow;
    const apiKey = decrypt(conn.api_key_encrypted);
    const apiSecret = decrypt(conn.api_secret_encrypted);
    const since = conn.last_synced_at
      ? new Date(conn.last_synced_at)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const client = getBrokerClient(conn.broker);
    const normalizedTrades = await client.fetchTrades(apiKey, apiSecret, since, conn.account_id ?? undefined);

    let synced = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const trade of normalizedTrades) {
      const { data: existing, error: existingError } = await supabase
        .from("trades")
        .select("id")
        .eq("user_id", conn.user_id)
        .eq("symbol", trade.symbol)
        .eq("entry_time", trade.entry_time)
        .maybeSingle();

      if (existingError) {
        errors.push(`Duplicate check failed for ${trade.symbol}: ${existingError.message}`);
        skipped += 1;
        continue;
      }

      if (existing) {
        skipped += 1;
        continue;
      }

      const payload: Omit<Trade, "id" | "created_at"> = {
        user_id: conn.user_id,
        symbol: trade.symbol,
        market: trade.market,
        direction: trade.direction,
        entry_price: trade.entry_price,
        exit_price: trade.exit_price,
        position_size: trade.position_size,
        entry_time: trade.entry_time,
        exit_time: trade.exit_time,
        fees: trade.fees,
        pnl: trade.pnl,
        r_multiple: trade.r_multiple,
        notes: trade.notes,
        tags: trade.tags,
      };

      const { error: insertError } = await supabase.from("trades").insert(payload);
      if (insertError) {
        errors.push(`Insert failed for ${trade.symbol}: ${insertError.message}`);
        skipped += 1;
        continue;
      }
      synced += 1;
    }

    const nextStatus = errors.length > 0 && synced === 0 ? "error" : "active";
    const errorMessage = errors.length > 0 ? errors.slice(0, 5).join(" | ") : null;

    const { error: updateError } = await supabase
      .from("broker_api_connections")
      .update({
        last_synced_at: new Date().toISOString(),
        trades_synced: (conn.trades_synced ?? 0) + synced,
        status: nextStatus,
        error_message: errorMessage,
      })
      .eq("id", conn.id)
      .eq("user_id", conn.user_id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ synced, skipped, errors });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
