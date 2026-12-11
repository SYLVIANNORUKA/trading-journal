"use client";

import { FormEvent, useState } from "react";

type AuthMode = "login" | "signup";

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const title = mode === "login" ? "Welcome back" : "Create account";
  const subtitle =
    mode === "login"
      ? "Sign in to continue your smart trading journal."
      : "Create your account and start improving your edge.";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode,
          email,
          password,
          fullName,
        }),
      });

      let payload: { error?: string; requiresLogin?: boolean; message?: string } = {};
      try {
        payload = (await response.json()) as { error?: string; requiresLogin?: boolean; message?: string };
      } catch {
        // Ignore malformed JSON and fallback to generic message below.
      }

      if (!response.ok) {
        setError(payload.error ?? "Authentication failed. Please try again.");
        setIsSubmitting(false);
        return;
      }

      if (payload.requiresLogin) {
        setSuccessMessage(payload.message ?? "Account created! Please sign in.");
        setMode("login");
        setIsSubmitting(false);
        return;
      }

      window.location.href = "/dashboard";
      return;
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "";
      const message = rawMessage.toLowerCase().includes("failed to fetch")
        ? "Cannot reach authentication service. Check your connection and try again."
        : "Something went wrong. Please try again.";
      setError(message);
    }

    setIsSubmitting(false);
  }

  return (
    <div
      style={{
        background: "#0d1f0f",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Inter, sans-serif",
        padding: "24px",
      }}
    >
      <div
        style={{
          background: "rgba(20, 43, 22, 0.9)",
          border: "1px solid #1e3d21",
          borderRadius: 20,
          padding: 48,
          width: "100%",
          maxWidth: 420,
          boxShadow: "0 0 40px rgba(90,138,60,0.15)",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            marginBottom: "32px",
          }}
        >
          <img
            src="/logo.png"
            alt="TradeMind"
            style={{
              height: "32px",
              width: "32px",
              objectFit: "contain",
              flexShrink: 0,
            }}
          />
          <span
            style={{
              color: "#f0f4f0",
              fontWeight: 700,
              fontSize: "20px",
            }}
          >
            TradeMind
          </span>
        </div>

        <h1
          style={{
            color: "#f0f4f0",
            fontSize: 24,
            fontWeight: 700,
            textAlign: "center",
            margin: 0,
          }}
        >
          {title}
        </h1>
        <p
          style={{
            color: "#7a9e7e",
            fontSize: 15,
            textAlign: "center",
            marginBottom: 32,
            marginTop: 10,
          }}
        >
          {subtitle}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div style={{ marginBottom: 20 }}>
              <label
                htmlFor="fullName"
                style={{
                  color: "#7a9e7e",
                  fontSize: 13,
                  marginBottom: 6,
                  display: "block",
                }}
              >
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
                placeholder="Sylvia Trader"
                style={{
                  width: "100%",
                  background: "#0d1f0f",
                  border: "1px solid #1e3d21",
                  borderRadius: 10,
                  padding: "12px 16px",
                  color: "#f0f4f0",
                  fontSize: 15,
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>
          )}

          <div style={{ marginBottom: 20 }}>
            <label
              htmlFor="email"
              style={{
                color: "#7a9e7e",
                fontSize: 13,
                marginBottom: 6,
                display: "block",
              }}
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              placeholder="you@example.com"
              style={{
                width: "100%",
                background: "#0d1f0f",
                border: "1px solid #1e3d21",
                borderRadius: 10,
                padding: "12px 16px",
                color: "#f0f4f0",
                fontSize: 15,
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label
              htmlFor="password"
              style={{
                color: "#7a9e7e",
                fontSize: 13,
                marginBottom: 6,
                display: "block",
              }}
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
              placeholder="Enter your password"
              style={{
                width: "100%",
                background: "#0d1f0f",
                border: "1px solid #1e3d21",
                borderRadius: 10,
                padding: "12px 16px",
                color: "#f0f4f0",
                fontSize: 15,
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              width: "100%",
              background: "#5a8a3c",
              color: "white",
              border: "none",
              borderRadius: 10,
              padding: 14,
              fontSize: 16,
              fontWeight: 600,
              cursor: isSubmitting ? "not-allowed" : "pointer",
              marginTop: 8,
              opacity: isSubmitting ? 0.7 : 1,
            }}
          >
            {isSubmitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>

          {error && (
            <p
              style={{
                color: "#c0392b",
                fontSize: 14,
                marginTop: 12,
                textAlign: "center",
                marginBottom: 0,
              }}
            >
              {error}
            </p>
          )}

          {successMessage && (
            <p
              style={{
                color: "#6db33f",
                fontSize: 14,
                marginTop: 12,
                textAlign: "center",
                marginBottom: 0,
              }}
            >
              {successMessage}
            </p>
          )}
        </form>

        <p
          style={{
            textAlign: "center",
            marginTop: 20,
            color: "#7a9e7e",
            fontSize: 14,
            marginBottom: 0,
          }}
        >
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            style={{
              color: "#5a8a3c",
              cursor: "pointer",
              background: "transparent",
              border: "none",
              padding: 0,
              fontSize: 14,
              fontWeight: 600,
            }}
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError(null);
              setSuccessMessage(null);
            }}
          >
            {mode === "login" ? "Sign up" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}
