import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/auth-helpers-nextjs";

type BrokerType = "mt4" | "mt5" | "tradingview";

type BrokerConnection = {
  id: string;
  user_id: string;
  broker_type: BrokerType;
  webhook_token: string;
  last_synced_at: string | null;
  trades_synced: number;
  created_at: string;
};

type CreateConnectionBody = {
  broker_type?: BrokerType;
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

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();
    const { userId, error: authError } = await getAuthenticatedUserId();

    if (authError || !userId) {
      return NextResponse.json({ error: authError }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("broker_connections")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json((data ?? []) as BrokerConnection[]);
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
    const brokerType = body.broker_type;

    if (!brokerType || !["mt4", "mt5", "tradingview"].includes(brokerType)) {
      return NextResponse.json({ error: "Invalid broker_type" }, { status: 400 });
    }

    const { data: existingConnection, error: existingError } = await supabase
      .from("broker_connections")
      .select("*")
      .eq("user_id", userId)
      .eq("broker_type", brokerType)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json({ error: existingError.message }, { status: 500 });
    }

    if (existingConnection) {
      return NextResponse.json(existingConnection as BrokerConnection);
    }

    const webhookToken = crypto.randomUUID();

    const { data, error } = await supabase
      .from("broker_connections")
      .insert({
        user_id: userId,
        broker_type: brokerType,
        webhook_token: webhookToken,
        trades_synced: 0,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data as BrokerConnection, { status: 201 });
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
      .from("broker_connections")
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
