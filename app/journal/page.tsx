"use client";

import { FormEvent, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Loader2, Trash2, TrendingUp } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import type { Trade } from "@/types";

type Market = Trade["market"];
type Direction = Trade["direction"];

type FormValues = {
  symbol: string;
  market: Market;
  direction: Direction;
  entry_price: string;
  exit_price: string;
  position_size: string;
  risk_amount: string;
  entry_time: string;
  exit_time: string;
  fees: string;
  tags: string;
  notes: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

const initialForm: FormValues = {
  symbol: "",
  market: "forex",
  direction: "long",
  entry_price: "",
  exit_price: "",
  position_size: "",
  risk_amount: "",
  entry_time: "",
  exit_time: "",
  fees: "0",
  tags: "",
  notes: "",
};

function toNumber(value: string): number {
  return Number(value);
}

function formatMoney(value: number): string {
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value >= 0 ? "+" : "-"}${formatted}`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function truncate(value: string, length: number): string {
  if (value.length <= length) return value;
  return `${value.slice(0, length)}...`;
}

export default function JournalPage() {
  const [userEmail, setUserEmail] = useState("");
  const [form, setForm] = useState<FormValues>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isLoadingTrades, setIsLoadingTrades] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingTradeId, setDeletingTradeId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [hoveredDeleteId, setHoveredDeleteId] = useState<string | null>(null);

  const tagsPreview = useMemo(
    () =>
      form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    [form.tags],
  );

  const pnlPreview = useMemo(() => {
    const entry = toNumber(form.entry_price || "0");
    const exit = toNumber(form.exit_price || "0");
    const size = toNumber(form.position_size || "0");
    const fees = toNumber(form.fees || "0");

    if (!entry || !exit || !size) return 0;

    if (form.direction === "long") {
      return (exit - entry) * size - fees;
    }

    return (entry - exit) * size - fees;
  }, [form.direction, form.entry_price, form.exit_price, form.position_size, form.fees]);

  const rMultiplePreview = useMemo(() => {
    const risk = toNumber(form.risk_amount || "0");
    if (!risk) return null;
    return pnlPreview / risk;
  }, [form.risk_amount, pnlPreview]);

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email) setUserEmail(user.email);
    };
    void getUser();
  }, []);

  useEffect(() => {
    async function loadTrades() {
      setIsLoadingTrades(true);
      setErrorMessage(null);

      try {
        const tradesResponse = await fetch("/api/trades", { method: "GET" });

        if (!tradesResponse.ok) {
          throw new Error("Failed to fetch trades.");
        }

        const payload = (await tradesResponse.json()) as Trade[] | { error: string };
        if (!Array.isArray(payload)) {
          throw new Error(payload.error || "Failed to fetch trades.");
        }

        setTrades(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load trades.";
        setErrorMessage(message);
      } finally {
        setIsLoadingTrades(false);
      }
    }

    void loadTrades();
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  function validateForm(values: FormValues): FormErrors {
    const nextErrors: FormErrors = {};

    if (!values.symbol.trim()) nextErrors.symbol = "Symbol is required.";
    if (!values.market) nextErrors.market = "Market is required.";
    if (!values.entry_price || Number.isNaN(toNumber(values.entry_price))) {
      nextErrors.entry_price = "Entry price is required.";
    }
    if (!values.exit_price || Number.isNaN(toNumber(values.exit_price))) {
      nextErrors.exit_price = "Exit price is required.";
    }
    if (!values.position_size || Number.isNaN(toNumber(values.position_size))) {
      nextErrors.position_size = "Position size is required.";
    }
    if (!values.entry_time) nextErrors.entry_time = "Entry date/time is required.";
    if (!values.exit_time) nextErrors.exit_time = "Exit date/time is required.";
    if (!values.fees || Number.isNaN(toNumber(values.fees))) {
      nextErrors.fees = "Fees is required.";
    }

    if (values.risk_amount && Number.isNaN(toNumber(values.risk_amount))) {
      nextErrors.risk_amount = "Risk amount must be a valid number.";
    }

    return nextErrors;
  }

  async function refreshTrades() {
    const response = await fetch("/api/trades", { method: "GET" });
    if (!response.ok) {
      throw new Error("Failed to refresh trades.");
    }
    const payload = (await response.json()) as Trade[] | { error: string };
    if (!Array.isArray(payload)) {
      throw new Error(payload.error || "Failed to refresh trades.");
    }
    setTrades(payload);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const nextErrors = validateForm(form);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);

    try {
      const riskAmount = form.risk_amount ? toNumber(form.risk_amount) : undefined;
      const payload = {
        symbol: form.symbol.trim().toUpperCase(),
        market: form.market,
        direction: form.direction,
        entry_price: toNumber(form.entry_price),
        exit_price: toNumber(form.exit_price),
        position_size: toNumber(form.position_size),
        entry_time: new Date(form.entry_time).toISOString(),
        exit_time: new Date(form.exit_time).toISOString(),
        fees: toNumber(form.fees),
        r_multiple: riskAmount ? pnlPreview / riskAmount : 0,
        risk_amount: riskAmount,
        notes: form.notes.trim() || undefined,
        tags: tagsPreview.length > 0 ? tagsPreview : undefined,
      };

      const response = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const message = `Failed to save trade (${response.status})`;
        throw new Error(message);
      }

      await refreshTrades();
      setForm(initialForm);
      setErrors({});
      setToastMessage("Trade saved successfully");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save trade.";
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(tradeId: string) {
    setErrorMessage(null);
    setDeletingTradeId(tradeId);

    try {
      const response = await fetch(`/api/trades?id=${tradeId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete trade.");
      }

      await refreshTrades();
      setToastMessage("Trade deleted");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete trade.";
      setErrorMessage(message);
    } finally {
      setDeletingTradeId(null);
    }
  }

  function getInputStyle(field: string): CSSProperties {
    return {
      width: "100%",
      background: "#f8faf8",
      border: `1px solid ${focusedField === field ? "#5a8a3c" : "#e8ede8"}`,
      borderRadius: "8px",
      padding: "10px 14px",
      color: "#1a1a1a",
      fontSize: "14px",
      outline: "none",
      boxSizing: "border-box",
      transition: "border-color 0.15s ease",
    };
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8faf8",
        color: "#1a1a1a",
      }}
    >
      <Sidebar userEmail={userEmail} />

      {toastMessage && (
        <div
          style={{
            position: "fixed",
            top: "24px",
            right: "24px",
            background: "#5a8a3c",
            color: "white",
            padding: "12px 20px",
            borderRadius: "10px",
            fontSize: "14px",
            fontWeight: 600,
            boxShadow: "0 4px 20px rgba(90,138,60,0.3)",
            zIndex: 1000,
          }}
        >
          {toastMessage}
        </div>
      )}

      <main
        style={{
          marginLeft: "240px",
          minHeight: "100vh",
          background: "#f8faf8",
          display: "flex",
          flexDirection: "column",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <header
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e8ede8",
            padding: "20px 32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ color: "#1a1a1a", fontSize: "24px", fontWeight: 700, margin: 0 }}>Journal</h1>
            <p style={{ color: "#666666", fontSize: "14px", margin: "4px 0 0 0" }}>Log and review your trades</p>
          </div>
          <div
            style={{
              background: "#f0f7ed",
              color: "#5a8a3c",
              border: "1px solid #c8e6b8",
              padding: "6px 14px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Trade History ({trades.length})
          </div>
        </header>

        <div
          style={{
            display: "flex",
            flex: 1,
            gap: 0,
          }}
        >
          <section
            style={{
              width: "400px",
              background: "#ffffff",
              borderRight: "1px solid #e8ede8",
              padding: "24px",
              overflowY: "auto",
              height: "calc(100vh - 80px)",
              flexShrink: 0,
            }}
          >
            <h2
              style={{
                color: "#1a1a1a",
                fontSize: "18px",
                fontWeight: 700,
                margin: "0 0 24px 0",
              }}
            >
              Log Trade
            </h2>

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Symbol
                </label>
                <input
                  value={form.symbol}
                  onChange={(event) => setForm((prev) => ({ ...prev, symbol: event.target.value }))}
                  onFocus={() => setFocusedField("symbol")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("symbol")}
                  placeholder="EURUSD"
                />
                {errors.symbol && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.symbol}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Market
                </label>
                <select
                  value={form.market}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, market: event.target.value as Market }))
                  }
                  onFocus={() => setFocusedField("market")}
                  onBlur={() => setFocusedField(null)}
                  style={{ ...getInputStyle("market"), background: "#f8faf8" }}
                >
                  <option value="forex">Forex</option>
                  <option value="crypto">Crypto</option>
                  <option value="stocks">Stocks</option>
                  <option value="futures">Futures</option>
                </select>
                {errors.market && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.market}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Direction
                </label>
                <div
                  style={{
                    display: "flex",
                    width: "100%",
                    borderRadius: "8px",
                    overflow: "hidden",
                    border: "1px solid #e8ede8",
                  }}
                >
                  <button
                    type="button"
                    style={{
                      flex: 1,
                      padding: "10px",
                      background: form.direction === "long" ? "#5a8a3c" : "#f8faf8",
                      color: form.direction === "long" ? "#ffffff" : "#666666",
                      border: "none",
                      cursor: "pointer",
                      fontWeight: form.direction === "long" ? 600 : 500,
                      fontSize: "14px",
                    }}
                    onClick={() => setForm((prev) => ({ ...prev, direction: "long" }))}
                  >
                    LONG
                  </button>
                  <button
                    type="button"
                    style={{
                      flex: 1,
                      padding: "10px",
                      background: form.direction === "short" ? "#c0392b" : "#f8faf8",
                      color: form.direction === "short" ? "#ffffff" : "#666666",
                      border: "none",
                      cursor: "pointer",
                      fontWeight: form.direction === "short" ? 600 : 500,
                      fontSize: "14px",
                    }}
                    onClick={() => setForm((prev) => ({ ...prev, direction: "short" }))}
                  >
                    SHORT
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Entry Price
                </label>
                <input
                  type="number"
                  value={form.entry_price}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, entry_price: event.target.value }))
                  }
                  onFocus={() => setFocusedField("entry_price")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("entry_price")}
                />
                {errors.entry_price && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.entry_price}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Exit Price
                </label>
                <input
                  type="number"
                  value={form.exit_price}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, exit_price: event.target.value }))
                  }
                  onFocus={() => setFocusedField("exit_price")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("exit_price")}
                />
                {errors.exit_price && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.exit_price}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Position Size
                </label>
                <input
                  type="number"
                  value={form.position_size}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, position_size: event.target.value }))
                  }
                  onFocus={() => setFocusedField("position_size")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("position_size")}
                />
                {errors.position_size && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.position_size}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Risk Amount (Optional)
                </label>
                <input
                  type="number"
                  value={form.risk_amount}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, risk_amount: event.target.value }))
                  }
                  onFocus={() => setFocusedField("risk_amount")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("risk_amount")}
                />
                {errors.risk_amount && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.risk_amount}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Entry Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={form.entry_time}
                  onChange={(event) => setForm((prev) => ({ ...prev, entry_time: event.target.value }))}
                  onFocus={() => setFocusedField("entry_time")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("entry_time")}
                />
                {errors.entry_time && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.entry_time}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Exit Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={form.exit_time}
                  onChange={(event) => setForm((prev) => ({ ...prev, exit_time: event.target.value }))}
                  onFocus={() => setFocusedField("exit_time")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("exit_time")}
                />
                {errors.exit_time && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.exit_time}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Fees
                </label>
                <input
                  type="number"
                  value={form.fees}
                  onChange={(event) => setForm((prev) => ({ ...prev, fees: event.target.value }))}
                  onFocus={() => setFocusedField("fees")}
                  onBlur={() => setFocusedField(null)}
                  style={getInputStyle("fees")}
                />
                {errors.fees && (
                  <p style={{ marginTop: "6px", marginBottom: 0, fontSize: "12px", color: "#c0392b" }}>
                    {errors.fees}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Tags
                </label>
                <input
                  value={form.tags}
                  onChange={(event) => setForm((prev) => ({ ...prev, tags: event.target.value }))}
                  onFocus={() => setFocusedField("tags")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="breakout, ny-session"
                  style={getInputStyle("tags")}
                />
                {tagsPreview.length > 0 && (
                  <div style={{ marginTop: "8px", display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {tagsPreview.map((tag) => (
                      <span
                        key={tag}
                        style={{
                          borderRadius: "999px",
                          border: "1px solid #e8ede8",
                          background: "#f8faf8",
                          padding: "4px 10px",
                          fontSize: "12px",
                          color: "#666666",
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    color: "#666666",
                    fontSize: "13px",
                    fontWeight: 500,
                    display: "block",
                    marginBottom: "6px",
                  }}
                >
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                  onFocus={() => setFocusedField("notes")}
                  onBlur={() => setFocusedField(null)}
                  style={{ ...getInputStyle("notes"), resize: "none" }}
                  placeholder="What was your setup and execution quality?"
                />
              </div>

              <div
                style={{
                  background: "#f0f7ed",
                  border: "1px solid #c8e6b8",
                  borderRadius: "10px",
                  padding: "16px",
                  marginTop: "8px",
                  marginBottom: "16px",
                }}
              >
                <p
                  style={{
                    color: "#5a8a3c",
                    fontSize: "11px",
                    fontWeight: 700,
                    letterSpacing: "1px",
                    margin: 0,
                  }}
                >
                  LIVE P&amp;L PREVIEW
                </p>
                <p
                  style={{
                    fontSize: "28px",
                    fontWeight: 700,
                    margin: "8px 0 4px",
                    color: pnlPreview >= 0 ? "#4a9e2f" : "#c0392b",
                  }}
                >
                  {formatMoney(pnlPreview)}
                </p>
                <p style={{ margin: 0, color: "#666666", fontSize: "13px" }}>
                  {rMultiplePreview === null
                    ? "Add risk amount to view R multiple"
                    : `R Multiple: ${rMultiplePreview.toFixed(2)}×`}
                </p>
              </div>

              {errorMessage && (
                <p style={{ color: "#c0392b", fontSize: "13px", margin: "0 0 12px 0" }}>{errorMessage}</p>
              )}

              <button
                type="submit"
                disabled={isSaving}
                style={{
                  width: "100%",
                  background: isSaving ? "#3d6b2a" : "#5a8a3c",
                  color: "white",
                  border: "none",
                  borderRadius: "10px",
                  padding: "14px",
                  fontSize: "16px",
                  fontWeight: 600,
                  cursor: isSaving ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                }}
              >
                {isSaving && <Loader2 size={16} />}
                {isSaving ? "Saving..." : "Save Trade"}
              </button>
            </form>
          </section>

          <section
            style={{
              flex: 1,
              padding: "24px",
              overflowY: "auto",
              height: "calc(100vh - 80px)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
              }}
            >
              <h2 style={{ color: "#1a1a1a", fontSize: "18px", fontWeight: 700, margin: 0 }}>Trade History</h2>
              <span
                style={{
                  background: "#f0f7ed",
                  color: "#5a8a3c",
                  padding: "4px 12px",
                  borderRadius: "12px",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                {trades.length}
              </span>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderRadius: "12px",
                overflow: "hidden",
              }}
            >
              {isLoadingTrades ? (
                <div style={{ padding: "24px" }}>
                  {Array.from({ length: 8 }).map((_, index) => (
                    <div
                      key={index}
                      style={{
                        height: "38px",
                        borderRadius: "8px",
                        background: "#f4f7f4",
                        marginBottom: index === 7 ? 0 : "10px",
                      }}
                    />
                  ))}
                </div>
              ) : trades.length === 0 ? (
                <div style={{ padding: "60px 20px", textAlign: "center" }}>
                  <div
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "50%",
                      background: "#f0f7ed",
                      margin: "0 auto 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <TrendingUp size={24} color="#5a8a3c" />
                  </div>
                  <p style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 600, margin: 0 }}>
                    No trades logged yet
                  </p>
                  <p style={{ color: "#666666", fontSize: "14px", marginTop: "8px", marginBottom: 0 }}>
                    Add your first trade using the form on the left
                  </p>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "#f8faf8", borderBottom: "1px solid #e8ede8" }}>
                        {["Symbol", "Market", "Direction", "Entry Price", "Exit Price", "P&L", "R Multiple", "Date", "Notes", ""].map((head) => (
                          <th
                            key={head || "actions"}
                            style={{
                              padding: "10px 12px",
                              color: "#666666",
                              fontSize: "12px",
                              fontWeight: 600,
                              textAlign: "left",
                              borderBottom: "1px solid #e8ede8",
                              textTransform: "uppercase",
                              letterSpacing: "0.5px",
                            }}
                          >
                            {head}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {trades.map((trade) => (
                        <tr
                          key={trade.id}
                          onMouseEnter={() => setHoveredRowId(trade.id)}
                          onMouseLeave={() => setHoveredRowId(null)}
                          style={{
                            background: hoveredRowId === trade.id ? "#f8faf8" : "transparent",
                          }}
                        >
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px", fontWeight: 700 }}>
                            {trade.symbol}
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            <span
                              style={{
                                background: "#f0f0f0",
                                color: "#666666",
                                padding: "2px 8px",
                                borderRadius: "4px",
                                fontSize: "11px",
                              }}
                            >
                              {trade.market}
                            </span>
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            <span
                              style={{
                                background: trade.direction === "long" ? "#f0f7ed" : "#fef0ee",
                                color: trade.direction === "long" ? "#5a8a3c" : "#c0392b",
                                padding: "3px 8px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                fontWeight: 600,
                              }}
                            >
                              {trade.direction === "long" ? "LONG" : "SHORT"}
                            </span>
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            {trade.entry_price}
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            {trade.exit_price}
                          </td>
                          <td
                            style={{
                              padding: "12px",
                              borderBottom: "1px solid #f0f0f0",
                              color: trade.pnl >= 0 ? "#4a9e2f" : "#c0392b",
                              fontSize: "14px",
                              fontWeight: 700,
                            }}
                          >
                            {formatMoney(trade.pnl)}
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            {trade.r_multiple.toFixed(2)}×
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            {formatDate(trade.entry_time)}
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>
                            {trade.notes ? truncate(trade.notes, 30) : "-"}
                          </td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0" }}>
                            <button
                              type="button"
                              onClick={() => void handleDelete(trade.id)}
                              disabled={deletingTradeId === trade.id}
                              onMouseEnter={() => setHoveredDeleteId(trade.id)}
                              onMouseLeave={() => setHoveredDeleteId(null)}
                              aria-label="Delete trade"
                              style={{
                                background: "transparent",
                                border: "none",
                                color: hoveredDeleteId === trade.id ? "#c0392b" : "#cccccc",
                                cursor: deletingTradeId === trade.id ? "not-allowed" : "pointer",
                                padding: "4px",
                              }}
                            >
                              {deletingTradeId === trade.id ? <Loader2 size={16} /> : <Trash2 size={16} />}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
