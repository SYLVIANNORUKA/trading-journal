import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import type { Trade } from "@/types";

type NewTradePayload = Omit<Trade, "id" | "user_id" | "created_at" | "pnl">;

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

async function getCurrentUserId() {
  try {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { userId: null, error: "Unauthorized" };
    }

    return { userId: user.id, error: null };
  } catch {
    return { userId: null, error: "Authentication failed" };
  }
}

export async function GET(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getCurrentUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const tag = searchParams.get("tag");

    let query = supabase
      .from("trades")
      .select("*")
      .eq("user_id", userId)
      .order("entry_time", { ascending: false });

    if (tag) {
      query = query.contains("tags", [tag]);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data as Trade[]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch trades";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getCurrentUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    let payload: NewTradePayload;

    try {
      payload = (await request.json()) as NewTradePayload;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const pnl =
      payload.direction === "long"
        ? (payload.exit_price - payload.entry_price) * payload.position_size - payload.fees
        : (payload.entry_price - payload.exit_price) * payload.position_size - payload.fees;

    const tradeToInsert: Omit<Trade, "id" | "created_at"> = {
      ...payload,
      user_id: userId,
      pnl,
    };

    const { data, error } = await supabase
      .from("trades")
      .insert(tradeToInsert)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data as Trade, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create trade";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getCurrentUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const tradeId = searchParams.get("id");

    if (!tradeId) {
      return NextResponse.json({ error: "Missing trade id" }, { status: 400 });
    }

    const { error } = await supabase
      .from("trades")
      .delete()
      .eq("id", tradeId)
      .eq("user_id", userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Trade deleted successfully" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete trade";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
