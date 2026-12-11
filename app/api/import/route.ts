import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { detectBrokerFormat } from "@/lib/parsers/detect";
import { parseMT4WithErrors } from "@/lib/parsers/mt4";
import { parseTradingView } from "@/lib/parsers/tradingview";
import type { Trade } from "@/types";

type ImportLog = {
  id: string;
  filename: string;
  broker_type: string;
  trades_imported: number;
  trades_skipped: number;
  status: "processing" | "completed" | "failed";
  error_message?: string | null;
  created_at: string;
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

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("import_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json((data ?? []) as ImportLog[]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please upload a valid file." }, { status: 400 });
    }

    const fileContent = await file.text();
    const brokerFormat = detectBrokerFormat(fileContent);

    if (brokerFormat !== "mt4" && brokerFormat !== "tradingview") {
      await supabase.from("import_logs").insert({
        user_id: user.id,
        filename: file.name,
        broker_type: "generic",
        trades_imported: 0,
        trades_skipped: 0,
        status: "failed",
        error_message: "Unsupported file format. Currently we support MT4 and TradingView exports.",
      });

      return NextResponse.json(
        { error: "Unsupported file format. Currently we support MT4 and TradingView exports." },
        { status: 400 },
      );
    }

    let parsedTrades: ReturnType<typeof parseTradingView> = [];
    let parseErrors: Array<{ row: number; message: string }> = [];

    if (brokerFormat === "mt4") {
      const mt4Result = parseMT4WithErrors(fileContent);
      parsedTrades = mt4Result.trades;
      parseErrors = mt4Result.errors;
    } else if (brokerFormat === "tradingview") {
      parsedTrades = parseTradingView(fileContent);
    }

    let imported = 0;
    let skipped = 0;
    const errors = parseErrors.map((item) => `Row ${item.row}: ${item.message}`);

    for (const trade of parsedTrades) {
      const { data: existing, error: existingError } = await supabase
        .from("trades")
        .select("id")
        .eq("user_id", user.id)
        .eq("symbol", trade.symbol)
        .eq("entry_time", trade.entry_time)
        .eq("exit_time", trade.exit_time)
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
        user_id: user.id,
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
        r_multiple: 0,
        tags: trade.tags ?? ["imported"],
      };

      const { error: insertError } = await supabase.from("trades").insert(payload);
      if (insertError) {
        errors.push(`Insert failed for ${trade.symbol}: ${insertError.message}`);
        skipped += 1;
        continue;
      }

      imported += 1;
    }

    const status = errors.length > 0 && imported === 0 ? "failed" : "completed";
    const errorMessage = errors.length > 0 ? errors.slice(0, 5).join(" | ") : null;

    const { error: logError } = await supabase.from("import_logs").insert({
      user_id: user.id,
      filename: file.name,
      broker_type: brokerFormat,
      trades_imported: imported,
      trades_skipped: skipped,
      status,
      error_message: errorMessage,
    });

    if (logError) {
      errors.push(`Import log insert failed: ${logError.message}`);
    }

    return NextResponse.json({
      success: true,
      imported,
      skipped,
      errors,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
