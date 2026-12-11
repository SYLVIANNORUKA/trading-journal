"use client";

import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import {
  ArrowLeftRight,
  Calendar,
  ChartLine,
  DollarSign,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { supabase } from "@/lib/supabase";
import { calculateAnalytics } from "@/lib/analytics";
import Sidebar from "@/components/Sidebar";
import type { Trade } from "@/types";

type FilterRange = "all" | "month" | "week" | "today";

type EquityPoint = {
  date: string;
  equity: number;
};

type MarketPoint = {
  market: Trade["market"];
  pnl: number;
};

type UserState = { email: string | null };

const filterButtons: { id: FilterRange; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "month", label: "This Month" },
  { id: "week", label: "This Week" },
  { id: "today", label: "Today" },
];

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

function getRangeStart(range: FilterRange): Date | null {
  const now = new Date();

  if (range === "all") return null;

  if (range === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }

  if (range === "week") {
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return today;
}

export default function DashboardPage() {
  const [selectedRange, setSelectedRange] = useState<FilterRange>("all");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [user, setUser] = useState<UserState>({ email: null });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadDashboard() {
      setIsLoading(true);
      setError(null);

      try {
        const [{ data: authData }, tradesResponse] = await Promise.all([
          supabase.auth.getUser(),
          fetch("/api/trades", { method: "GET" }),
        ]);

        setUser({ email: authData.user?.email ?? null });

        if (!tradesResponse.ok) {
          const message = `Failed to fetch trades (${tradesResponse.status})`;
          throw new Error(message);
        }

        const payload = (await tradesResponse.json()) as Trade[] | { error: string };

        if (Array.isArray(payload)) {
          setTrades(payload);
        } else {
          throw new Error(payload.error || "Failed to load trades.");
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load dashboard.";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    }

    void loadDashboard();
  }, []);

  const filteredTrades = useMemo(() => {
    const startDate = getRangeStart(selectedRange);
    if (!startDate) return trades;

    return trades.filter((trade) => {
      const tradeDate = new Date(trade.entry_time);
      return tradeDate >= startDate;
    });
  }, [selectedRange, trades]);

  const analytics = useMemo(() => calculateAnalytics(filteredTrades), [filteredTrades]);

  const equityCurveData = useMemo<EquityPoint[]>(() => {
    const sortedTrades = [...filteredTrades]
      .sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime())
      .reduce<{ points: EquityPoint[]; runningPnl: number }>(
        (acc, trade) => {
          const nextRunningPnl = acc.runningPnl + trade.pnl;
          acc.points.push({
            date: new Date(trade.entry_time).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
            equity: Number(nextRunningPnl.toFixed(2)),
          });
          return { points: acc.points, runningPnl: nextRunningPnl };
        },
        { points: [], runningPnl: 0 },
      );

    return sortedTrades.points;
  }, [filteredTrades]);

  const recentTrades = useMemo(
    () =>
      [...filteredTrades]
        .sort((a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime())
        .slice(0, 10),
    [filteredTrades],
  );

  const marketPerformance = useMemo<MarketPoint[]>(() => {
    const totals: Record<Trade["market"], number> = {
      forex: 0,
      crypto: 0,
      stocks: 0,
      futures: 0,
    };

    filteredTrades.forEach((trade) => {
      totals[trade.market] += trade.pnl;
    });

    return [
      { market: "forex", pnl: Number(totals.forex.toFixed(2)) },
      { market: "crypto", pnl: Number(totals.crypto.toFixed(2)) },
      { market: "stocks", pnl: Number(totals.stocks.toFixed(2)) },
      { market: "futures", pnl: Number(totals.futures.toFixed(2)) },
    ];
  }, [filteredTrades]);

  const today = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
    [],
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8faf8",
        color: "#1a1a1a",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <Sidebar userEmail={user.email || ""} />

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
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1
              style={{
                color: "#1a1a1a",
                fontSize: "24px",
                fontWeight: 700,
                margin: 0,
              }}
            >
              Dashboard
            </h1>
            <p
              style={{
                color: "#666666",
                fontSize: "14px",
                marginTop: "4px",
                marginBottom: 0,
              }}
            >
              Welcome back
            </p>
          </div>
          <div
            style={{
              background: "#f0f7ed",
              border: "1px solid #c8e6b8",
              color: "#5a8a3c",
              padding: "8px 16px",
              borderRadius: "20px",
              fontSize: "13px",
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <Calendar size={14} color="#5a8a3c" />
            {today}
          </div>
        </header>

        <div
          style={{
            padding: "16px 32px",
            background: "#ffffff",
            borderBottom: "1px solid #e8ede8",
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          {filterButtons.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setSelectedRange(filter.id)}
              style={{
                padding: "6px 16px",
                borderRadius: "20px",
                fontSize: "13px",
                cursor: "pointer",
                border: "none",
                fontWeight: 500,
                background: selectedRange === filter.id ? "#5a8a3c" : "#f0f4f0",
                color: selectedRange === filter.id ? "#ffffff" : "#666666",
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <section style={{ padding: "24px 32px" }}>
          {error && (
            <div
              style={{
                marginBottom: "16px",
                border: "1px solid #f2c9c3",
                borderLeft: "4px solid #c0392b",
                borderRadius: "8px",
                background: "#fef0ee",
                color: "#c0392b",
                padding: "12px 16px",
                fontSize: "13px",
              }}
            >
              {error}
            </div>
          )}

          {!isLoading && trades.length === 0 && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e8ede8",
                borderLeft: "4px solid #5a8a3c",
                borderRadius: "8px",
                padding: "16px 20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "24px",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <p style={{ color: "#1a1a1a", fontWeight: 600, margin: 0 }}>No trades yet</p>
                <p style={{ color: "#666666", fontSize: "13px", margin: "4px 0 0 0" }}>
                  Add your first trade to unlock analytics
                </p>
              </div>
              <Link
                href="/journal"
                style={{
                  background: "#5a8a3c",
                  color: "white",
                  padding: "10px 20px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "14px",
                  textDecoration: "none",
                }}
              >
                Add your first trade
              </Link>
            </div>
          )}

          {isLoading ? (
            <section>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: "16px",
                  marginBottom: "24px",
                }}
              >
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    style={{
                      background: "#ffffff",
                      border: "1px solid #e8ede8",
                      borderRadius: "12px",
                      padding: "20px 24px",
                      height: "140px",
                    }}
                  />
                ))}
              </div>
            </section>
          ) : (
            <section>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: "16px",
                  marginBottom: "24px",
                }}
              >
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e8ede8",
                    borderTop: "3px solid #5a8a3c",
                    borderRadius: "12px",
                    padding: "20px 24px",
                    position: "relative",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <p style={{ color: "#666666", fontSize: "13px", fontWeight: 500, margin: 0 }}>Total P&amp;L</p>
                    <DollarSign size={16} color="#5a8a3c" />
                  </div>
                  <p
                    style={{
                      fontSize: "28px",
                      fontWeight: 700,
                      margin: "8px 0 4px",
                      color: analytics.totalPnl >= 0 ? "#4a9e2f" : "#c0392b",
                    }}
                  >
                    {formatMoney(analytics.totalPnl)}
                  </p>
                  <p style={{ color: "#999999", fontSize: "12px", margin: 0 }}>Net result for selected range</p>
                </div>

                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e8ede8",
                    borderTop: "3px solid #4a9e2f",
                    borderRadius: "12px",
                    padding: "20px 24px",
                    position: "relative",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <p style={{ color: "#666666", fontSize: "13px", fontWeight: 500, margin: 0 }}>Win Rate</p>
                    <Target size={16} color="#5a8a3c" />
                  </div>
                  <p style={{ fontSize: "28px", fontWeight: 700, margin: "8px 0 4px", color: "#1a1a1a" }}>
                    {formatNumber(analytics.winRate)}%
                  </p>
                  <p style={{ color: "#999999", fontSize: "12px", margin: 0 }}>Winning trades percentage</p>
                </div>

                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e8ede8",
                    borderTop: "3px solid #1a1a1a",
                    borderRadius: "12px",
                    padding: "20px 24px",
                    position: "relative",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <p style={{ color: "#666666", fontSize: "13px", fontWeight: 500, margin: 0 }}>Total Trades</p>
                    <ArrowLeftRight size={16} color="#5a8a3c" />
                  </div>
                  <p style={{ fontSize: "28px", fontWeight: 700, margin: "8px 0 4px", color: "#1a1a1a" }}>
                    {analytics.totalTrades}
                  </p>
                  <p style={{ color: "#999999", fontSize: "12px", margin: 0 }}>Executed trades count</p>
                </div>

                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e8ede8",
                    borderTop: "3px solid #5a8a3c",
                    borderRadius: "12px",
                    padding: "20px 24px",
                    position: "relative",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <p style={{ color: "#666666", fontSize: "13px", fontWeight: 500, margin: 0 }}>Profit Factor</p>
                    <TrendingUp size={16} color="#5a8a3c" />
                  </div>
                  <p style={{ fontSize: "28px", fontWeight: 700, margin: "8px 0 4px", color: "#1a1a1a" }}>
                    {formatNumber(analytics.profitFactor)}
                  </p>
                  <p style={{ color: "#999999", fontSize: "12px", margin: 0 }}>Gross profit / gross loss</p>
                </div>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e8ede8",
                  borderRadius: "12px",
                  padding: "24px",
                  marginBottom: "24px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "16px",
                  }}
                >
                  <h2 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 600, margin: 0 }}>Equity Curve</h2>
                  <span
                    style={{
                      background: "#f0f7ed",
                      color: "#5a8a3c",
                      padding: "4px 10px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      fontWeight: 500,
                    }}
                  >
                    All Time
                  </span>
                </div>
                {equityCurveData.length === 0 ? (
                  <div
                    style={{
                      height: "200px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#999999",
                      fontSize: "14px",
                    }}
                  >
                    No trades available yet. Your equity curve will appear here.
                  </div>
                ) : (
                  <div style={{ height: "220px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={equityCurveData}>
                        <CartesianGrid stroke="#f0f0f0" vertical={false} />
                        <XAxis dataKey="date" tick={{ fill: "#999999", fontSize: 12 }} axisLine={false} />
                        <YAxis tick={{ fill: "#999999", fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderColor: "#e8ede8",
                            borderRadius: "12px",
                            color: "#1a1a1a",
                          }}
                          labelStyle={{ color: "#666666" }}
                        />
                        <Line type="monotone" dataKey="equity" stroke="#5a8a3c" strokeWidth={2.5} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 380px",
                  gap: "16px",
                }}
              >
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e8ede8",
                    borderRadius: "12px",
                    padding: "24px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: "16px",
                    }}
                  >
                    <h3 style={{ color: "#1a1a1a", fontWeight: 700, margin: 0 }}>Recent Trades</h3>
                    <span
                      style={{
                        background: "#f0f7ed",
                        color: "#5a8a3c",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "12px",
                        fontWeight: 600,
                      }}
                    >
                      {recentTrades.length}
                    </span>
                  </div>

                  {recentTrades.length === 0 ? (
                    <div style={{ padding: "40px", textAlign: "center", color: "#999999" }}>
                      No recent trades for this period.
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr style={{ background: "#f8faf8", borderBottom: "1px solid #e8ede8" }}>
                            <th
                              style={{
                                color: "#666666",
                                fontSize: "12px",
                                padding: "10px 12px",
                                textAlign: "left",
                                fontWeight: 600,
                              }}
                            >
                              Symbol
                            </th>
                            <th
                              style={{
                                color: "#666666",
                                fontSize: "12px",
                                padding: "10px 12px",
                                textAlign: "left",
                                fontWeight: 600,
                              }}
                            >
                              Direction
                            </th>
                            <th
                              style={{
                                color: "#666666",
                                fontSize: "12px",
                                padding: "10px 12px",
                                textAlign: "left",
                                fontWeight: 600,
                              }}
                            >
                              P&amp;L
                            </th>
                            <th
                              style={{
                                color: "#666666",
                                fontSize: "12px",
                                padding: "10px 12px",
                                textAlign: "left",
                                fontWeight: 600,
                              }}
                            >
                              R Multiple
                            </th>
                            <th
                              style={{
                                color: "#666666",
                                fontSize: "12px",
                                padding: "10px 12px",
                                textAlign: "left",
                                fontWeight: 600,
                              }}
                            >
                              Date
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentTrades.map((trade) => (
                            <tr key={trade.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                              <td style={{ padding: "12px", color: "#1a1a1a", fontSize: "14px", fontWeight: 500 }}>
                                {trade.symbol}
                              </td>
                              <td style={{ padding: "12px", color: "#1a1a1a", fontSize: "14px" }}>
                                <span
                                  style={{
                                    background: trade.direction === "long" ? "#f0f7ed" : "#fef0ee",
                                    color: trade.direction === "long" ? "#5a8a3c" : "#c0392b",
                                    padding: "3px 8px",
                                    borderRadius: "4px",
                                    fontSize: "12px",
                                  }}
                                >
                                  {trade.direction === "long" ? "LONG" : "SHORT"}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: "12px",
                                  color: trade.pnl >= 0 ? "#4a9e2f" : "#c0392b",
                                  fontSize: "14px",
                                  fontWeight: 600,
                                }}
                              >
                                {formatMoney(trade.pnl)}
                              </td>
                              <td style={{ padding: "12px", color: "#1a1a1a", fontSize: "14px" }}>
                                {formatNumber(trade.r_multiple)}
                              </td>
                              <td style={{ padding: "12px", color: "#1a1a1a", fontSize: "14px" }}>
                                {new Date(trade.entry_time).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
                  <h3 style={{ color: "#1a1a1a", fontWeight: 700, margin: "0 0 16px 0" }}>Performance by Market</h3>

                  <div style={{ height: "180px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={marketPerformance}>
                        <CartesianGrid stroke="#f0f0f0" vertical={false} />
                        <XAxis dataKey="market" tick={{ fill: "#999999", fontSize: 12 }} axisLine={false} />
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
                        <Bar dataKey="pnl" radius={[8, 8, 0, 0]} fill="#5a8a3c" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div>
                    {marketPerformance.map((item, index) => (
                      <div
                        key={item.market}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "12px 0",
                          borderBottom: index === marketPerformance.length - 1 ? "none" : "1px solid #f0f0f0",
                        }}
                      >
                        <span style={{ color: "#1a1a1a", fontSize: "14px", fontWeight: 500, textTransform: "capitalize" }}>
                          {item.market}
                        </span>
                        <span
                          style={{
                            color: item.pnl >= 0 ? "#4a9e2f" : "#c0392b",
                            fontWeight: 700,
                            fontSize: "14px",
                          }}
                        >
                          {formatMoney(item.pnl)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </section>
      </main>
    </div>
  );
}
