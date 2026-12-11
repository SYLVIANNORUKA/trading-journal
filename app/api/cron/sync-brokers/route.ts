import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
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

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const headerSecret = request.headers.get("x-cron-secret");
  if (headerSecret && headerSecret === secret) return true;

  const auth = request.headers.get("authorization");
  if (!auth) return false;
  return auth === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  try {
    if (!isAuthorizedCronRequest(request)) {
      return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
    }

    const supabase = getServiceSupabaseClient();

    const { data: connections, error: fetchError } = await supabase
      .from("broker_api_connections")
      .select("*")
      .eq("status", "active");

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    let totalConnections = 0;
    let totalSynced = 0;
    let totalSkipped = 0;
    const errors: string[] = [];

    for (const rawConnection of (connections ?? []) as BrokerApiConnectionRow[]) {
      totalConnections += 1;

      try {
        const apiKey = decrypt(rawConnection.api_key_encrypted);
        const apiSecret = decrypt(rawConnection.api_secret_encrypted);
        const since = rawConnection.last_synced_at
          ? new Date(rawConnection.last_synced_at)
          : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

        const client = getBrokerClient(rawConnection.broker);
        const normalizedTrades = await client.fetchTrades(
          apiKey,
          apiSecret,
          since,
          rawConnection.account_id ?? undefined,
        );

        let synced = 0;
        let skipped = 0;
        const connectionErrors: string[] = [];

        for (const trade of normalizedTrades) {
          const { data: existing, error: existingError } = await supabase
            .from("trades")
            .select("id")
            .eq("user_id", rawConnection.user_id)
            .eq("symbol", trade.symbol)
            .eq("entry_time", trade.entry_time)
            .maybeSingle();

          if (existingError) {
            connectionErrors.push(`Duplicate check failed for ${trade.symbol}: ${existingError.message}`);
            skipped += 1;
            continue;
          }

          if (existing) {
            skipped += 1;
            continue;
          }

          const payload: Omit<Trade, "id" | "created_at"> = {
            user_id: rawConnection.user_id,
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
            connectionErrors.push(`Insert failed for ${trade.symbol}: ${insertError.message}`);
            skipped += 1;
            continue;
          }
          synced += 1;
        }

        totalSynced += synced;
        totalSkipped += skipped;

        const status = connectionErrors.length > 0 && synced === 0 ? "error" : "active";
        const errorMessage = connectionErrors.length > 0 ? connectionErrors.slice(0, 5).join(" | ") : null;

        const { error: updateError } = await supabase
          .from("broker_api_connections")
          .update({
            last_synced_at: new Date().toISOString(),
            trades_synced: (rawConnection.trades_synced ?? 0) + synced,
            status,
            error_message: errorMessage,
          })
          .eq("id", rawConnection.id);

        if (updateError) {
          errors.push(`Failed updating connection ${rawConnection.id}: ${updateError.message}`);
        }
      } catch (connectionError) {
        const message =
          connectionError instanceof Error ? connectionError.message : "Unknown sync error";

        errors.push(`Connection ${rawConnection.id}: ${message}`);

        await supabase
          .from("broker_api_connections")
          .update({
            status: "error",
            error_message: message,
          })
          .eq("id", rawConnection.id);
      }
    }

    return NextResponse.json({
      success: true,
      connectionsProcessed: totalConnections,
      synced: totalSynced,
      skipped: totalSkipped,
      errors,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
