import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

type AuthMode = "login" | "signup";

type AuthRequestBody = {
  mode?: AuthMode;
  email?: string;
  password?: string;
  fullName?: string;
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

function isValidMode(mode: string | undefined): mode is AuthMode {
  return mode === "login" || mode === "signup";
}

export async function POST(request: Request) {
  try {
    let body: AuthRequestBody;
    try {
      body = (await request.json()) as AuthRequestBody;
    } catch {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const mode = body.mode;
    const email = body.email?.trim();
    const password = body.password;
    const fullName = body.fullName?.trim() ?? "";

    if (!isValidMode(mode)) {
      return NextResponse.json({ error: "Invalid authentication mode" }, { status: 400 });
    }

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const supabase = await getSupabaseServerClient();

    if (mode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 401 });
      }

      if (!data.session) {
        return NextResponse.json({ error: "No active session returned" }, { status: 401 });
      }

      return NextResponse.json({ success: true });
    }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (signUpError) {
      return NextResponse.json({ error: signUpError.message }, { status: 400 });
    }

    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (loginError || !data.session) {
      return NextResponse.json({
        success: true,
        requiresLogin: true,
        message: "Account created! Please sign in.",
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication request failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
