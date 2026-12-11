"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Brain,
  Clock,
  Heart,
  Loader2,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from "recharts";
import { supabase } from "@/lib/supabase";
import { calculateAnalytics } from "@/lib/analytics";
import Sidebar from "@/components/Sidebar";
import type { Trade } from "@/types";

type AiResponse = {
  insights: string;
  generatedAt: string;
  tradeCount: number;
};

type InsightSection = {
  key: "EDGE ANALYSIS" | "BIGGEST WEAKNESS" | "BEST TIME TO TRADE" | "IMMEDIATE ACTION" | "MINDSET NOTE";
  content: string;
};

const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}

function parseInsightSections(text: string): InsightSection[] {
  const titles: InsightSection["key"][] = [
    "EDGE ANALYSIS",
    "BIGGEST WEAKNESS",
    "BEST TIME TO TRADE",
    "IMMEDIATE ACTION",
    "MINDSET NOTE",
  ];

  const normalized = text.replace(/\r/g, "");
  const sections: InsightSection[] = [];

  for (let i = 0; i < titles.length; i += 1) {
    const title = titles[i];
    const nextTitle = titles[i + 1];
    const startRegex = new RegExp(`${title}:?\\s*`, "i");
    const startMatch = startRegex.exec(normalized);

    if (!startMatch || startMatch.index === undefined) continue;

    const startIndex = startMatch.index + startMatch[0].length;
    const endIndex = nextTitle
      ? (new RegExp(`${nextTitle}:?\\s*`, "i").exec(normalized)?.index ?? normalized.length)
      : normalized.length;

    const content = normalized.slice(startIndex, endIndex).trim();
    sections.push({ key: title, content });
  }

  return sections;
}

export default function AnalyticsPage() {
  const [userEmail, setUserEmail] = useState("");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isLoadingTrades, setIsLoadingTrades] = useState(true);
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [insights, setInsights] = useState<AiResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setError(null);
      try {
        const tradesResponse = await fetch("/api/trades");

        if (!tradesResponse.ok) {
          throw new Error("Failed to load trades.");
        }

        const payload = (await tradesResponse.json()) as Trade[] | { error: string };
        if (!Array.isArray(payload)) {
          throw new Error(payload.error || "Failed to load trades.");
        }

        setTrades(payload);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load analytics.";
        setError(message);
      } finally {
        setIsLoadingTrades(false);
      }
    }

    void loadTrades();
  }, []);

  const analytics = useMemo(() => calculateAnalytics(trades), [trades]);

  const directionData = useMemo(() => {
    const longTrades = trades.filter((trade) => trade.direction === "long");
    const shortTrades = trades.filter((trade) => trade.direction === "short");
    return {
      longWinRate:
        longTrades.length > 0
          ? (longTrades.filter((trade) => trade.pnl > 0).length / longTrades.length) * 100
          : 0,
      shortWinRate:
        shortTrades.length > 0
          ? (shortTrades.filter((trade) => trade.pnl > 0).length / shortTrades.length) * 100
          : 0,
    };
  }, [trades]);

  const byDayData = useMemo(() => {
    const map: Record<number, { day: string; pnl: number }> = {
      1: { day: "Mon", pnl: 0 },
      2: { day: "Tue", pnl: 0 },
      3: { day: "Wed", pnl: 0 },
      4: { day: "Thu", pnl: 0 },
      5: { day: "Fri", pnl: 0 },
      6: { day: "Sat", pnl: 0 },
      0: { day: "Sun", pnl: 0 },
    };

    trades.forEach((trade) => {
      const day = new Date(trade.entry_time).getDay();
      map[day].pnl += trade.pnl;
    });

    return dayNames.map((day) => Object.values(map).find((item) => item.day === day) ?? { day, pnl: 0 });
  }, [trades]);

  const byHourData = useMemo(() => {
    const map = Array.from({ length: 24 }, (_, hour) => ({ hour: String(hour), pnl: 0 }));
    trades.forEach((trade) => {
      const hour = new Date(trade.entry_time).getHours();
      map[hour].pnl += trade.pnl;
    });
    return map;
  }, [trades]);

  const symbolBreakdown = useMemo(() => {
    const grouped = new Map<string, { trades: number; wins: number; pnl: number }>();

    trades.forEach((trade) => {
      const prev = grouped.get(trade.symbol) ?? { trades: 0, wins: 0, pnl: 0 };
      const next = {
        trades: prev.trades + 1,
        wins: prev.wins + (trade.pnl > 0 ? 1 : 0),
        pnl: prev.pnl + trade.pnl,
      };
      grouped.set(trade.symbol, next);
    });

    return Array.from(grouped.entries())
      .map(([symbol, data]) => ({
        symbol,
        trades: data.trades,
        winRate: data.trades > 0 ? (data.wins / data.trades) * 100 : 0,
        pnl: data.pnl,
      }))
      .sort((a, b) => b.pnl - a.pnl);
  }, [trades]);

  const parsedInsightSections = useMemo(
    () => (insights?.insights ? parseInsightSections(insights.insights) : []),
    [insights],
  );

  async function handleGenerateInsights() {
    setAiError(null);
    setIsGeneratingInsights(true);
    try {
      const response = await fetch("/api/ai", { method: "POST" });
      const payload = (await response.json()) as AiResponse | { error: string };

      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Failed to generate insights.");
      }

      setInsights(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate insights.";
      setAiError(message);
    } finally {
      setIsGeneratingInsights(false);
    }
  }

  const hasTrades = trades.length > 0;
  const sectionIcons: Record<InsightSection["key"], typeof Brain> = {
    "EDGE ANALYSIS": TrendingUp,
    "BIGGEST WEAKNESS": AlertTriangle,
    "BEST TIME TO TRADE": Clock,
    "IMMEDIATE ACTION": Zap,
    "MINDSET NOTE": Heart,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8faf8", color: "#1a1a1a" }}>
      <Sidebar userEmail={userEmail} />
      <main
        style={{
          marginLeft: "240px",
          minHeight: "100vh",
          background: "#f8faf8",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <header
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e8ede8",
            padding: "20px 32px",
          }}
        >
          <h1 style={{ color: "#1a1a1a", fontSize: "24px", fontWeight: 700, margin: 0 }}>Analytics</h1>
          <p style={{ color: "#666666", fontSize: "14px", margin: "4px 0 0 0" }}>
            AI-powered insights and performance breakdown
          </p>
        </header>

        <div
          style={{
            padding: "24px 32px",
            display: "grid",
            gridTemplateColumns: "480px 1fr",
            gap: "24px",
            alignItems: "start",
          }}
        >
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e8ede8",
              borderRadius: "12px",
              padding: "24px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
              <Brain size={20} color="#5a8a3c" />
              <h2 style={{ color: "#1a1a1a", fontSize: "18px", fontWeight: 700, margin: 0 }}>AI Trading Coach</h2>
            </div>
            <p style={{ color: "#999999", fontSize: "13px", margin: "0 0 20px 0" }}>Powered by Groq AI</p>

            <button
              type="button"
              onClick={() => void handleGenerateInsights()}
              disabled={isGeneratingInsights}
              style={{
                width: "100%",
                background: "#5a8a3c",
                color: "white",
                border: "none",
                borderRadius: "10px",
                padding: "12px",
                fontSize: "15px",
                fontWeight: 600,
                cursor: isGeneratingInsights ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                opacity: isGeneratingInsights ? 0.85 : 1,
              }}
            >
              {isGeneratingInsights ? <Loader2 size={16} /> : <Sparkles size={16} />}
              {isGeneratingInsights ? "Generating..." : "Generate Insights"}
            </button>

            {isGeneratingInsights && (
              <div style={{ marginTop: "20px" }}>
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    style={{
                      background: "linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)",
                      height: "16px",
                      borderRadius: "4px",
                      marginBottom: "12px",
                    }}
                  />
                ))}
                <p style={{ color: "#999999", textAlign: "center", margin: "0", fontSize: "13px" }}>
                  Analyzing your trades...
                </p>
              </div>
            )}

            {aiError && (
              <div
                style={{
                  background: "#fef0ee",
                  border: "1px solid #f5c6bb",
                  borderRadius: "8px",
                  padding: "16px",
                  marginTop: "16px",
                  color: "#c0392b",
                  fontSize: "14px",
                }}
              >
                {aiError}
              </div>
            )}

            {!hasTrades && !isGeneratingInsights && !insights && (
              <div
                style={{
                  background: "#f8faf8",
                  border: "1px solid #e8ede8",
                  borderRadius: "8px",
                  padding: "24px",
                  marginTop: "16px",
                  textAlign: "center",
                  color: "#999999",
                  fontSize: "14px",
                }}
              >
                Log at least 1 trade to generate AI insights
              </div>
            )}

            {!isGeneratingInsights && insights && (
              <div style={{ marginTop: "20px" }}>
                {parsedInsightSections.length > 0 ? (
                  parsedInsightSections.map((section, index) => {
                    const Icon = sectionIcons[section.key];
                    return (
                      <div
                        key={`${section.key}-${index}`}
                        style={{
                          marginBottom: "20px",
                          paddingBottom: "20px",
                          borderBottom: index < parsedInsightSections.length - 1 ? "1px solid #f0f0f0" : "none",
                        }}
                      >
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <Icon size={16} color="#5a8a3c" />
                          <h3
                            style={{
                              color: "#5a8a3c",
                              fontSize: "11px",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              letterSpacing: "1px",
                              margin: 0,
                            }}
                          >
                            {section.key}
                          </h3>
                        </div>
                        <p
                          style={{
                            color: "#1a1a1a",
                            fontSize: "14px",
                            lineHeight: 1.7,
                            marginTop: "8px",
                            marginBottom: 0,
                          }}
                        >
                          {section.content}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <p style={{ color: "#1a1a1a", fontSize: "14px", lineHeight: 1.7, margin: 0 }}>
                    {insights.insights}
                  </p>
                )}
                <div style={{ color: "#999999", fontSize: "12px", marginTop: "16px" }}>
                  Generated at{" "}
                  {new Date(insights.generatedAt).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  · Based on {insights.tradeCount} trades
                </div>
              </div>
            )}
          </section>

          <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {error && (
              <div
                style={{
                  background: "#fef0ee",
                  border: "1px solid #f5c6bb",
                  borderRadius: "8px",
                  padding: "16px",
                  color: "#c0392b",
                  fontSize: "14px",
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderRadius: "12px",
                padding: "24px",
                marginBottom: "16px",
              }}
            >
              <h3 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700, margin: "0 0 20px 0" }}>
                Performance Overview
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px" }}>
                <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "14px" }}>
                  <p style={{ color: "#666666", fontSize: "12px", fontWeight: 500, margin: 0 }}>Total PnL</p>
                  <p
                    style={{
                      color: hasTrades ? (analytics.totalPnl >= 0 ? "#4a9e2f" : "#c0392b") : "#cccccc",
                      fontSize: "22px",
                      fontWeight: 700,
                      margin: "4px 0 0 0",
                    }}
                  >
                    {isLoadingTrades ? "..." : hasTrades ? formatMoney(analytics.totalPnl) : "—"}
                  </p>
                </div>
                <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "14px" }}>
                  <p style={{ color: "#666666", fontSize: "12px", fontWeight: 500, margin: 0 }}>Win Rate</p>
                  <p
                    style={{
                      color: hasTrades ? "#5a8a3c" : "#cccccc",
                      fontSize: "22px",
                      fontWeight: 700,
                      margin: "4px 0 0 0",
                    }}
                  >
                    {isLoadingTrades ? "..." : hasTrades ? `${formatNumber(analytics.winRate)}%` : "—"}
                  </p>
                </div>
                <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "14px" }}>
                  <p style={{ color: "#666666", fontSize: "12px", fontWeight: 500, margin: 0 }}>Profit Factor</p>
                  <p
                    style={{
                      color: hasTrades ? "#1a1a1a" : "#cccccc",
                      fontSize: "22px",
                      fontWeight: 700,
                      margin: "4px 0 0 0",
                    }}
                  >
                    {isLoadingTrades ? "..." : hasTrades ? formatNumber(analytics.profitFactor) : "—"}
                  </p>
                </div>
                <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "14px" }}>
                  <p style={{ color: "#666666", fontSize: "12px", fontWeight: 500, margin: 0 }}>Avg Win</p>
                  <p
                    style={{
                      color: hasTrades ? "#4a9e2f" : "#cccccc",
                      fontSize: "22px",
                      fontWeight: 700,
                      margin: "4px 0 0 0",
                    }}
                  >
                    {isLoadingTrades ? "..." : hasTrades ? formatMoney(analytics.avgWin) : "—"}
                  </p>
                </div>
                <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "14px" }}>
                  <p style={{ color: "#666666", fontSize: "12px", fontWeight: 500, margin: 0 }}>Avg Loss</p>
                  <p
                    style={{
                      color: hasTrades ? "#c0392b" : "#cccccc",
                      fontSize: "22px",
                      fontWeight: 700,
                      margin: "4px 0 0 0",
                    }}
                  >
                    {isLoadingTrades ? "..." : hasTrades ? formatMoney(-Math.abs(analytics.avgLoss)) : "—"}
                  </p>
                </div>
                <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "14px" }}>
                  <p style={{ color: "#666666", fontSize: "12px", fontWeight: 500, margin: 0 }}>Avg R Multiple</p>
                  <p
                    style={{
                      color: hasTrades ? "#1a1a1a" : "#cccccc",
                      fontSize: "22px",
                      fontWeight: 700,
                      margin: "4px 0 0 0",
                    }}
                  >
                    {isLoadingTrades ? "..." : hasTrades ? `${formatNumber(analytics.avgR)}×` : "—"}
                  </p>
                </div>
              </div>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderRadius: "12px",
                padding: "24px",
              }}
            >
              <h3 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700, margin: "0 0 20px 0" }}>
                Win Rate by Direction
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <div>
                  <p style={{ color: "#5a8a3c", fontSize: "12px", fontWeight: 700, margin: 0 }}>LONG</p>
                  <p style={{ color: "#1a1a1a", fontSize: "36px", fontWeight: 800, margin: "4px 0 12px 0" }}>
                    {isLoadingTrades ? "..." : hasTrades ? `${formatNumber(directionData.longWinRate)}%` : "0%"}
                  </p>
                  <div style={{ background: "#f0f0f0", height: "6px", borderRadius: "3px", overflow: "hidden" }}>
                    <div
                      style={{
                        background: "#5a8a3c",
                        height: "100%",
                        width: `${Math.min(Math.max(hasTrades ? directionData.longWinRate : 0, 0), 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <p style={{ color: "#c0392b", fontSize: "12px", fontWeight: 700, margin: 0 }}>SHORT</p>
                  <p style={{ color: "#1a1a1a", fontSize: "36px", fontWeight: 800, margin: "4px 0 12px 0" }}>
                    {isLoadingTrades ? "..." : hasTrades ? `${formatNumber(directionData.shortWinRate)}%` : "0%"}
                  </p>
                  <div style={{ background: "#f0f0f0", height: "6px", borderRadius: "3px", overflow: "hidden" }}>
                    <div
                      style={{
                        background: "#c0392b",
                        height: "100%",
                        width: `${Math.min(Math.max(hasTrades ? directionData.shortWinRate : 0, 0), 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderRadius: "12px",
                padding: "24px",
              }}
            >
              <h3 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700, margin: "0 0 16px 0" }}>
                P&amp;L by Day of Week
              </h3>
              {isLoadingTrades ? (
                <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "#999999", fontSize: "14px" }}>
                  Loading...
                </div>
              ) : hasTrades ? (
                <div style={{ height: "200px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byDayData}>
                      <CartesianGrid stroke="#f0f0f0" vertical={false} />
                      <XAxis dataKey="day" tick={{ fill: "#999999", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#999999", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(value: number) => formatMoney(value)}
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderColor: "#e8ede8",
                          borderRadius: "12px",
                          color: "#1a1a1a",
                        }}
                        labelStyle={{ color: "#666666" }}
                      />
                      <Bar dataKey="pnl" radius={[6, 6, 0, 0]}>
                        {byDayData.map((entry) => (
                          <Cell key={entry.day} fill={entry.pnl >= 0 ? "#5a8a3c" : "#c0392b"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "#999999", fontSize: "14px" }}>
                  No data yet
                </div>
              )}
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderRadius: "12px",
                padding: "24px",
              }}
            >
              <h3 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700, margin: "0 0 16px 0" }}>
                Best Trading Hours
              </h3>
              {isLoadingTrades ? (
                <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "#999999", fontSize: "14px" }}>
                  Loading...
                </div>
              ) : hasTrades ? (
                <div style={{ height: "200px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byHourData}>
                      <CartesianGrid stroke="#f0f0f0" vertical={false} />
                      <XAxis dataKey="hour" tick={{ fill: "#999999", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#999999", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(value: number) => formatMoney(value)}
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderColor: "#e8ede8",
                          borderRadius: "12px",
                          color: "#1a1a1a",
                        }}
                        labelStyle={{ color: "#666666" }}
                      />
                      <Bar dataKey="pnl" radius={[6, 6, 0, 0]}>
                        {byHourData.map((entry) => (
                          <Cell key={entry.hour} fill={entry.pnl >= 0 ? "#5a8a3c" : "#c0392b"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "#999999", fontSize: "14px" }}>
                  No data yet
                </div>
              )}
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderRadius: "12px",
                padding: "24px",
              }}
            >
              <h3 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700, margin: "0 0 16px 0" }}>
                Symbol Breakdown
              </h3>
              {isLoadingTrades ? (
                <div style={{ textAlign: "center", color: "#999999", fontSize: "14px", padding: "20px 0" }}>Loading...</div>
              ) : hasTrades ? (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left", color: "#666666", fontSize: "12px", fontWeight: 600, padding: "10px 12px", borderBottom: "1px solid #e8ede8", background: "#f8faf8" }}>Symbol</th>
                        <th style={{ textAlign: "left", color: "#666666", fontSize: "12px", fontWeight: 600, padding: "10px 12px", borderBottom: "1px solid #e8ede8", background: "#f8faf8" }}>Trades</th>
                        <th style={{ textAlign: "left", color: "#666666", fontSize: "12px", fontWeight: 600, padding: "10px 12px", borderBottom: "1px solid #e8ede8", background: "#f8faf8" }}>Win Rate</th>
                        <th style={{ textAlign: "left", color: "#666666", fontSize: "12px", fontWeight: 600, padding: "10px 12px", borderBottom: "1px solid #e8ede8", background: "#f8faf8" }}>Total P&amp;L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {symbolBreakdown.map((row) => (
                        <tr key={row.symbol}>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>{row.symbol}</td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>{row.trades}</td>
                          <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0", color: "#1a1a1a", fontSize: "14px" }}>{formatNumber(row.winRate)}%</td>
                          <td
                            style={{
                              padding: "12px",
                              borderBottom: "1px solid #f0f0f0",
                              color: row.pnl >= 0 ? "#4a9e2f" : "#c0392b",
                              fontSize: "14px",
                              fontWeight: 700,
                            }}
                          >
                            {formatMoney(row.pnl)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ textAlign: "center", color: "#999999", fontSize: "14px", padding: "20px 0" }}>
                  No symbol data yet
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
