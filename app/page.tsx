"use client";

import { BarChart2, Brain, Link2, RefreshCw, TrendingUp, Upload } from "lucide-react";

const features = [
  {
    title: "Auto-Import Trades",
    text: "Connect MT4, MT5, Binance, Bybit or OANDA once. Trades sync automatically — no manual entry ever.",
    icon: RefreshCw,
  },
  {
    title: "AI Trading Coach",
    text: "Our AI analyzes your trades and tells you exactly what's working and what's costing you money.",
    icon: Brain,
  },
  {
    title: "Live P&L Dashboard",
    text: "See your equity curve, win rate, profit factor and R-multiple at a glance.",
    icon: TrendingUp,
  },
  {
    title: "Deep Analytics",
    text: "Discover your best hours, most profitable symbols and performance by day of week.",
    icon: BarChart2,
  },
  {
    title: "CSV Import",
    text: "On FTMO or TopStep? Upload your statement CSV and trades appear instantly.",
    icon: Upload,
  },
  {
    title: "Multi-Platform",
    text: "Forex, crypto, stocks, futures — all markets in one clean dashboard.",
    icon: Link2,
  },
] as const;

export default function HomePage() {
  return (
    <div style={{ background: "#f8faf8", color: "#1a1a1a", minHeight: "100vh" }}>
      <nav
        style={{
          background: "#ffffff",
          borderBottom: "1px solid #e8ede8",
          padding: "16px 80px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          position: "sticky",
          top: 0,
          zIndex: 50,
          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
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
              color: "#1a1a1a",
              fontWeight: 700,
              fontSize: "18px",
            }}
          >
            TradeMind
          </span>
        </div>

        <div style={{ display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap" }}>
          <a href="#features" style={{ color: "#666666", textDecoration: "none", transition: "color .2s ease" }}>
            Features
          </a>
          <a
            href="#how-it-works"
            style={{ color: "#666666", textDecoration: "none", transition: "color .2s ease" }}
          >
            How it Works
          </a>
          <a href="#pricing" style={{ color: "#666666", textDecoration: "none", transition: "color .2s ease" }}>
            Pricing
          </a>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <a href="/auth" style={{ color: "#666666", textDecoration: "none", transition: "color .2s ease" }}>
            Sign In
          </a>
          <a
            href="/auth"
            style={{
              background: "#5a8a3c",
              color: "white",
              padding: "10px 24px",
              borderRadius: 8,
              textDecoration: "none",
              fontWeight: 600,
              boxShadow: "0 4px 14px rgba(90,138,60,0.3)",
              transition: "transform .2s ease",
            }}
            className="hover-lift"
          >
            Get Started
          </a>
        </div>
      </nav>

      <main>
        <section
          style={{
            background: "#ffffff",
            padding: "80px 80px",
            display: "flex",
            gap: 48,
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: "1 1 480px", minWidth: 320 }}>
            <div
              style={{
                background: "#f0f7ed",
                border: "1px solid #c8e6b8",
                color: "#5a8a3c",
                padding: "6px 16px",
                borderRadius: 999,
                display: "inline-flex",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              ✦ AI-Powered Trading Journal
            </div>

            <h1
              style={{
                fontSize: "clamp(44px, 8vw, 64px)",
                lineHeight: 1.1,
                color: "#1a1a1a",
                fontWeight: 800,
                marginTop: 24,
                letterSpacing: "-1px",
              }}
            >
              Stop Guessing.
              <br />
              Start Growing.
            </h1>

            <p
              style={{
                fontSize: 18,
                color: "#666666",
                lineHeight: 1.7,
                marginTop: 20,
                maxWidth: 480,
              }}
            >
              TradeMind automatically imports your trades from MT4, MT5, Binance, Bybit and OANDA
              — then uses AI to show you exactly what&apos;s making and losing you money.
            </p>

            <div style={{ marginTop: 24, display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ display: "flex", marginRight: 4 }}>
                {[
                  ["ST", "#4a7c3f"],
                  ["MK", "#5a8a3c"],
                  ["AN", "#6b9e4a"],
                  ["JR", "#3d6b32"],
                  ["FX", "#7ab050"],
                ].map(([initials, color], idx) => (
                  <div
                    key={initials}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      background: color,
                      border: "2px solid #ffffff",
                      color: "white",
                      fontSize: 12,
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginLeft: idx === 0 ? 0 : -10,
                    }}
                  >
                    {initials}
                  </div>
                ))}
              </div>
              <p style={{ color: "#666666", fontSize: 15 }}>Trusted by traders worldwide</p>
            </div>

            <div style={{ marginTop: 32, display: "flex", gap: 16, flexWrap: "wrap" }}>
              <a
                href="/auth"
                style={{
                  background: "#5a8a3c",
                  color: "white",
                  padding: "16px 32px",
                  borderRadius: 10,
                  fontSize: 17,
                  fontWeight: 600,
                  textDecoration: "none",
                  boxShadow: "0 4px 14px rgba(90,138,60,0.3)",
                  transition: "transform .2s ease",
                }}
                className="hover-lift"
              >
                Start for Free
              </a>
              <a
                href="#how-it-works"
                style={{
                  background: "white",
                  color: "#1a1a1a",
                  border: "1.5px solid #d0d0d0",
                  padding: "16px 24px",
                  borderRadius: 10,
                  fontSize: 17,
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  transition: "transform .2s ease",
                }}
                className="hover-lift"
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    border: "1px solid #d0d0d0",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 11,
                  }}
                >
                  ▶
                </span>
                Watch Demo
              </a>
            </div>

            <p style={{ marginTop: 16, color: "#999999", fontSize: 14 }}>
              ✓ Free plan available &nbsp;&nbsp; ✓ No credit card required &nbsp;&nbsp; ✓ Cancel
              anytime
            </p>
          </div>

          <div style={{ flex: "1 1 520px", minWidth: 320, position: "relative" }}>
            <div
              style={{
                background: "#0d1f0f",
                borderRadius: 16,
                overflow: "hidden",
                boxShadow: "0 24px 80px rgba(0,0,0,0.2)",
                width: "100%",
                aspectRatio: "4 / 3",
                display: "flex",
                flexDirection: "column",
                position: "relative",
              }}
            >
              <div
                style={{
                  background: "#142b16",
                  padding: "12px 20px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#ff5f57" }} />
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#febc2e" }} />
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#28c840" }} />
                <span style={{ color: "#7a9e7e", fontSize: 13, marginLeft: 12 }}>
                  TradeMind — Dashboard
                </span>
              </div>

              <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
                <div
                  style={{
                    width: 60,
                    background: "#0d1f0f",
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: "20px 0",
                    alignItems: "center",
                  }}
                >
                  <span style={{ width: 20, height: 20, borderRadius: 4, background: "#5a8a3c" }} />
                  <span style={{ width: 20, height: 20, borderRadius: 4, background: "#1e3d21" }} />
                  <span style={{ width: 20, height: 20, borderRadius: 4, background: "#1e3d21" }} />
                  <span style={{ width: 20, height: 20, borderRadius: 4, background: "#1e3d21" }} />
                </div>

                <div style={{ flex: 1, background: "#0d1f0f", padding: 20 }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                      gap: 12,
                    }}
                  >
                    {[
                      ["Total P&L", "+$2,840", "#6db33f"],
                      ["Win Rate", "68%", "#ffffff"],
                      ["Trades", "47", "#ffffff"],
                      ["Profit Factor", "2.4", "#ffffff"],
                    ].map(([label, value, color]) => (
                      <div
                        key={label}
                        style={{ background: "#142b16", borderRadius: 8, padding: 12, minWidth: 0 }}
                      >
                        <p
                          style={{
                            color: "#7a9e7e",
                            fontSize: 10,
                            margin: 0,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {label}
                        </p>
                        <p style={{ color, fontSize: 18, fontWeight: 700, margin: "6px 0 0" }}>{value}</p>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      marginTop: 12,
                      background: "#142b16",
                      borderRadius: 8,
                      padding: 16,
                      height: 120,
                    }}
                  >
                    <p style={{ color: "#7a9e7e", fontSize: 11, margin: "0 0 8px" }}>Equity Curve</p>
                    <svg width="100%" height="80" viewBox="0 0 400 80" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#6db33f" stopOpacity="0.3" />
                          <stop offset="100%" stopColor="#6db33f" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0,70 C30,65 50,60 80,55 S120,45 150,40 S200,30 230,25 S280,20 310,15 S360,10 400,8"
                        fill="none"
                        stroke="#6db33f"
                        strokeWidth="2.5"
                      />
                      <path
                        d="M0,70 C30,65 50,60 80,55 S120,45 150,40 S200,30 230,25 S280,20 310,15 S360,10 400,8 L400,80 L0,80 Z"
                        fill="url(#chartGrad)"
                      />
                    </svg>
                  </div>

                  <div style={{ marginTop: 12, background: "#142b16", borderRadius: 8, padding: 12 }}>
                    <p style={{ color: "#7a9e7e", fontSize: 11, margin: "0 0 6px" }}>Recent Trades</p>
                    {[
                      ["EURUSD", "LONG", "+$840", "#6db33f"],
                      ["BTCUSD", "SHORT", "+$320", "#6db33f"],
                      ["GBPUSD", "LONG", "-$120", "#c0392b"],
                    ].map(([symbol, dir, pnl, color], idx) => (
                      <div
                        key={symbol}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "6px 0",
                          borderBottom: idx === 2 ? "none" : "1px solid #1e3d21",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ color: "#ffffff", fontSize: 12, fontWeight: 700 }}>{symbol}</span>
                          <span
                            style={{
                              color: dir === "LONG" ? "#6db33f" : "#d3b56d",
                              background: "rgba(255,255,255,0.08)",
                              borderRadius: 999,
                              padding: "2px 6px",
                              fontSize: 10,
                            }}
                          >
                            {dir}
                          </span>
                        </div>
                        <span style={{ color, fontSize: 12, fontWeight: 700 }}>{pnl}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                position: "absolute",
                left: 0,
                bottom: 0,
                transform: "translateX(20px) translateY(-20px)",
                background: "white",
                borderRadius: 12,
                padding: "12px 16px",
                boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
                display: "flex",
                alignItems: "center",
                gap: 10,
                zIndex: 2,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  background: "#6db33f",
                  borderRadius: "50%",
                  animation: "pulse 2s infinite",
                }}
              />
              <div>
                <p style={{ margin: 0, color: "#1a1a1a", fontSize: 13, fontWeight: 700 }}>MT4 Auto-Sync</p>
                <p style={{ margin: 0, color: "#666666", fontSize: 12 }}>3 new trades imported</p>
              </div>
            </div>
          </div>
        </section>

        <section id="features" style={{ background: "#f8faf8", padding: "100px 80px" }}>
          <h2
            style={{
              color: "#1a1a1a",
              fontSize: "clamp(32px, 5vw, 42px)",
              fontWeight: 800,
              textAlign: "center",
              margin: 0,
            }}
          >
            Everything serious traders need
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: 24,
              marginTop: 60,
            }}
          >
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  style={{
                    background: "white",
                    border: "1px solid #e8ede8",
                    borderRadius: 14,
                    padding: 28,
                    transition: "transform 0.2s, box-shadow 0.2s",
                  }}
                  className="feature-card"
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      background: "#f0f7ed",
                      borderRadius: 10,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={22} color="#5a8a3c" />
                  </div>
                  <h3 style={{ color: "#1a1a1a", fontWeight: 700, fontSize: 17, marginTop: 16, marginBottom: 0 }}>
                    {feature.title}
                  </h3>
                  <p style={{ color: "#666666", fontSize: 14, lineHeight: 1.6, marginTop: 10 }}>{feature.text}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="how-it-works" style={{ background: "#ffffff", padding: "100px 80px" }}>
          <h2
            style={{
              color: "#1a1a1a",
              fontSize: "clamp(32px, 5vw, 42px)",
              fontWeight: 800,
              textAlign: "center",
              margin: 0,
            }}
          >
            Up and running in 3 minutes
          </h2>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 48,
              marginTop: 56,
              flexWrap: "wrap",
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 32,
                left: "50%",
                transform: "translateX(-50%)",
                width: "min(700px, 80%)",
                borderTop: "2px dashed #c8d6c8",
                display: "none",
              }}
              className="steps-line"
            />
            {[
              {
                n: 1,
                title: "Create Your Account",
                text: "Sign up free in under 30 seconds. No credit card required.",
              },
              {
                n: 2,
                title: "Connect Your Broker",
                text: "Link MT4, MT5, Binance, Bybit, OANDA or upload a CSV.",
              },
              {
                n: 3,
                title: "Grow Your Edge",
                text: "Get AI insights and become a consistently profitable trader.",
              },
            ].map((step) => (
              <div key={step.n} style={{ textAlign: "center", maxWidth: 280, position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    background: "#5a8a3c",
                    color: "white",
                    fontSize: 28,
                    fontWeight: 700,
                    margin: "0 auto 24px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {step.n}
                </div>
                <h3 style={{ color: "#1a1a1a", fontWeight: 700, fontSize: 20, margin: 0 }}>{step.title}</h3>
                <p style={{ color: "#666666", marginTop: 12, lineHeight: 1.6, fontSize: 15 }}>{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          style={{
            background: "#5a8a3c",
            padding: "48px 80px",
            display: "flex",
            justifyContent: "space-around",
            gap: 24,
            flexWrap: "wrap",
            textAlign: "center",
          }}
        >
          {[
            ["80+", "Brokers Connected"],
            ["5", "Markets Supported"],
            ["AI", "Powered Analysis"],
            ["Real-time", "Trade Sync"],
          ].map(([value, label]) => (
            <div key={label}>
              <p style={{ margin: 0, color: "white", fontSize: "clamp(34px, 5vw, 48px)", fontWeight: 800 }}>
                {value}
              </p>
              <p style={{ margin: "8px 0 0", color: "rgba(255,255,255,0.75)", fontSize: 15 }}>{label}</p>
            </div>
          ))}
        </section>

        <section id="pricing" style={{ background: "#f8faf8", padding: "100px 80px" }}>
          <h2
            style={{
              color: "#1a1a1a",
              fontSize: "clamp(32px, 5vw, 42px)",
              fontWeight: 800,
              textAlign: "center",
              margin: 0,
            }}
          >
            Simple Pricing
          </h2>

          <div
            style={{
              margin: "50px auto 0",
              maxWidth: 900,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: 28,
            }}
          >
            <article
              style={{
                background: "white",
                border: "1.5px solid #e8ede8",
                borderRadius: 20,
                padding: 36,
              }}
            >
              <p style={{ color: "#1a1a1a", fontSize: 24, fontWeight: 700, margin: 0 }}>Free</p>
              <p style={{ color: "#1a1a1a", fontSize: 48, fontWeight: 800, margin: "8px 0 0" }}>$0 / month</p>
              <ul style={{ marginTop: 20, listStyle: "none", padding: 0, lineHeight: 1.85 }}>
                {[
                  "✓ Up to 10 trades/month",
                  "✓ Basic dashboard",
                  "✓ Manual trade entry",
                  "✗ AI Trading Coach",
                  "✗ Auto broker sync",
                  "✗ Advanced analytics",
                  "✗ CSV import",
                ].map((line) => (
                  <li key={line} style={{ color: line.startsWith("✓") ? "#4a9e2f" : "#888888", fontSize: 15 }}>
                    {line}
                  </li>
                ))}
              </ul>
              <a
                href="/auth"
                style={{
                  marginTop: 24,
                  display: "block",
                  textAlign: "center",
                  textDecoration: "none",
                  border: "1.5px solid #5a8a3c",
                  color: "#5a8a3c",
                  borderRadius: 12,
                  padding: "14px 18px",
                  fontWeight: 700,
                  transition: "transform .2s ease",
                }}
                className="hover-lift"
              >
                Get Started Free
              </a>
            </article>

            <article
              style={{
                background: "#0d1f0f",
                border: "1.5px solid #5a8a3c",
                borderRadius: 20,
                padding: 36,
                boxShadow: "0 18px 40px rgba(0,0,0,0.18)",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  background: "#5a8a3c",
                  color: "white",
                  borderRadius: 999,
                  padding: "6px 12px",
                  fontWeight: 700,
                  fontSize: 12,
                }}
              >
                Most Popular
              </span>
              <p style={{ color: "white", fontSize: 24, fontWeight: 700, margin: "14px 0 0" }}>Pro</p>
              <p style={{ color: "white", fontSize: 48, fontWeight: 800, margin: "8px 0 0" }}>$29 / month</p>
              <ul style={{ marginTop: 20, listStyle: "none", padding: 0, lineHeight: 1.85 }}>
                {[
                  "✓ Unlimited trades",
                  "✓ Full dashboard & analytics",
                  "✓ AI Trading Coach",
                  "✓ MT4 & MT5 auto-sync",
                  "✓ Binance, Bybit, OANDA sync",
                  "✓ CSV import",
                  "✓ TradingView sync",
                  "✓ Priority support",
                ].map((line) => (
                  <li key={line} style={{ color: "#6db33f", fontSize: 15 }}>
                    {line}
                  </li>
                ))}
              </ul>
              <a
                href="/auth"
                style={{
                  marginTop: 24,
                  display: "block",
                  textAlign: "center",
                  textDecoration: "none",
                  background: "#5a8a3c",
                  color: "white",
                  borderRadius: 12,
                  padding: "14px 18px",
                  fontWeight: 700,
                  transition: "transform .2s ease",
                }}
                className="hover-lift"
              >
                Start Pro Free
              </a>
            </article>
          </div>
        </section>

        <section style={{ background: "#0d1f0f", padding: "120px 80px", textAlign: "center" }}>
          <h2
            style={{
              color: "white",
              fontSize: "clamp(36px, 7vw, 56px)",
              fontWeight: 800,
              margin: 0,
            }}
          >
            Ready to Trade Smarter?
          </h2>
          <p style={{ color: "#7a9e7e", marginTop: 14, fontSize: 18 }}>
            Join thousands of traders who use TradeMind.
          </p>
          <a
            href="/auth"
            style={{
              background: "white",
              color: "#0d1f0f",
              padding: "18px 48px",
              borderRadius: 12,
              fontSize: 18,
              fontWeight: 700,
              display: "inline-block",
              marginTop: 26,
              textDecoration: "none",
              transition: "transform .2s ease",
            }}
            className="hover-lift"
          >
            Create Free Account
          </a>
          <p style={{ color: "#7a9e7e", fontSize: 14, marginTop: 14 }}>
            Free forever plan · No credit card needed
          </p>
        </section>
      </main>

      <footer
        style={{
          background: "#060f07",
          borderTop: "1px solid #1e3d21",
          padding: "40px 80px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#7a9e7e" }}>
          <img
            src="/logo-assets/trademind_logo.png"
            alt="TradeMind logo"
            style={{ height: 24, width: "auto", objectFit: "contain" }}
          />
          <span style={{ fontWeight: 700 }}>TradeMind</span>
          <span>© 2026 All rights reserved.</span>
        </div>
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <a href="#" style={{ color: "#7a9e7e", textDecoration: "none", transition: "color .2s ease" }}>
            Privacy Policy
          </a>
          <a href="#" style={{ color: "#7a9e7e", textDecoration: "none", transition: "color .2s ease" }}>
            Terms
          </a>
          <a href="#" style={{ color: "#7a9e7e", textDecoration: "none", transition: "color .2s ease" }}>
            Contact
          </a>
        </div>
      </footer>

      <style jsx>{`
        .feature-card:hover {
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
          transform: translateY(-4px);
        }
        .hover-lift:hover {
          transform: translateY(-2px);
        }
        nav a:hover,
        footer a:hover {
          color: #1a1a1a !important;
        }
        @keyframes pulse {
          0% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.7);
            opacity: 0.45;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        @media (min-width: 960px) {
          .steps-line {
            display: block !important;
          }
        }
      `}</style>
    </div>
  );
}
