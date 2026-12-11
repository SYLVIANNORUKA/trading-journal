import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { encrypt } from "@/lib/encryption";
import { getBrokerClient } from "@/lib/brokers";

type BrokerName = "binance" | "bybit" | "oanda";

type BrokerApiConnectionRow = {
  id: string;
  user_id: string;
  broker: BrokerName;
  account_id: string | null;
  status: string;
  last_synced_at: string | null;
  trades_synced: number;
  error_message: string | null;
  created_at: string;
  api_key_encrypted?: string;
  api_secret_encrypted?: string;
};

type CreateConnectionBody = {
  broker?: BrokerName;
  apiKey?: string;
  apiSecret?: string;
  accountId?: string;
};

function sanitizeConnection(connection: BrokerApiConnectionRow) {
  return {
    id: connection.id,
    broker: connection.broker,
    account_id: connection.account_id,
    status: connection.status,
    last_synced_at: connection.last_synced_at,
    trades_synced: connection.trades_synced,
    error_message: connection.error_message,
    created_at: connection.created_at,
  };
}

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

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getAuthenticatedUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("broker_api_connections")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(((data ?? []) as BrokerApiConnectionRow[]).map(sanitizeConnection));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getAuthenticatedUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const body = (await request.json()) as CreateConnectionBody;
    const broker = body.broker;
    const apiKey = body.apiKey?.trim();
    const apiSecret = body.apiSecret?.trim();
    const accountId = body.accountId?.trim() || null;

    if (!broker || !["binance", "bybit", "oanda"].includes(broker)) {
      return NextResponse.json({ error: "Invalid broker" }, { status: 400 });
    }
    if (!apiKey || !apiSecret) {
      return NextResponse.json({ error: "API key and secret are required" }, { status: 400 });
    }
    if (broker === "oanda" && !accountId) {
      return NextResponse.json({ error: "OANDA account ID is required" }, { status: 400 });
    }

    const { data: existing, error: existingError } = await supabase
      .from("broker_api_connections")
      .select("*")
      .eq("user_id", userId)
      .eq("broker", broker)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json({ error: existingError.message }, { status: 500 });
    }
    if (existing) {
      return NextResponse.json(sanitizeConnection(existing as BrokerApiConnectionRow));
    }

    const client = getBrokerClient(broker);
    const testResult = await client.testConnection(apiKey, apiSecret, accountId ?? undefined);
    if (!testResult.success) {
      return NextResponse.json(
        { error: testResult.error ?? "Failed to connect to broker API" },
        { status: 400 },
      );
    }

    const encryptedKey = encrypt(apiKey);
    const encryptedSecret = encrypt(apiSecret);

    const { data, error } = await supabase
      .from("broker_api_connections")
      .insert({
        user_id: userId,
        broker,
        account_id: accountId ?? testResult.accountId ?? null,
        api_key_encrypted: encryptedKey,
        api_secret_encrypted: encryptedSecret,
        status: "active",
        trades_synced: 0,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(sanitizeConnection(data as BrokerApiConnectionRow), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getAuthenticatedUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const connectionId = searchParams.get("id");
    if (!connectionId) {
      return NextResponse.json({ error: "Missing connection id" }, { status: 400 });
    }

    const { error } = await supabase
      .from("broker_api_connections")
      .delete()
      .eq("id", connectionId)
      .eq("user_id", userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
