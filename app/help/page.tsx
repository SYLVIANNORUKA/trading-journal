"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Download, Eye, Lock, Mail, Shield } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";

type StepItem = {
  text: string;
  button?: { label: string; href: string };
};

type OptionItem = {
  id: number;
  title: string;
  subtitle: string;
  tag?: { label: string; background: string; color: string };
  steps?: StepItem[];
  result?: string;
  customContent?: React.ReactNode;
};

export default function HelpPage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number>(1);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySaved, setNotifySaved] = useState(false);

  useEffect(() => {
    async function loadUser() {
      const { data } = await supabase.auth.getUser();
      setUserEmail(data.user?.email ?? null);
    }
    void loadUser();
  }, []);

  const options = useMemo<OptionItem[]>(
    () => [
      {
        id: 1,
        title: "MT4 / MT5 Auto-Sync",
        subtitle: "For Vantage, Exness, XM, IC Markets and most forex brokers",
        tag: { label: "Most Popular", background: "#5a8a3c", color: "#ffffff" },
        steps: [
          { text: "Go to Connections in the left sidebar." },
          { text: "Click 'Connect MT4' or 'Connect MT5'." },
          { text: "Copy your unique token shown on screen." },
          { text: "Download the EA file from Connections.", button: { label: "Download EA", href: "/connections" } },
          { text: "Open MT4/MT5 > File > Open Data Folder > MQL4/MQL5 > Experts and paste the EA." },
          { text: "Restart your MT4/MT5 terminal." },
          { text: "Drag the TradeMind EA onto any chart." },
          { text: "Paste your token and click OK." },
        ],
        result: "✓ Done! Every trade you close now syncs to TradeMind automatically within seconds.",
      },
      {
        id: 2,
        title: "Binance & Bybit Direct Sync",
        subtitle: "For crypto traders on Binance or Bybit",
        steps: [
          { text: "Log into Binance or Bybit and open API Management." },
          { text: "Create a new API key with read-only permission." },
          { text: "Copy your API Key and Secret Key." },
          { text: "Go to Connections in TradeMind." },
          { text: "Click Connect Binance or Connect Bybit." },
          { text: "Paste your API Key and Secret Key, then click Connect." },
        ],
        result: "✓ Connected! Your trades sync automatically every 30 minutes.",
      },
      {
        id: 3,
        title: "OANDA Direct Sync",
        subtitle: "For forex traders on OANDA",
        steps: [
          { text: "Log into your OANDA account." },
          { text: "Go to My Account > Manage API Access." },
          { text: "Generate and copy your API token." },
          { text: "Copy your Account ID from dashboard." },
          { text: "Go to Connections in TradeMind and click Connect OANDA." },
          { text: "Paste your API token and Account ID, then click Connect." },
        ],
        result: "✓ Connected! Trades sync automatically.",
      },
      {
        id: 4,
        title: "Email Forwarding",
        subtitle: "For FTMO, TopStep, MyFundedFx and prop firms",
        tag: { label: "Coming Soon", background: "#f0f0f0", color: "#999999" },
        customContent: (
          <div style={{ marginTop: "16px" }}>
            <p style={{ color: "#1a1a1a", fontSize: "14px", lineHeight: 1.6, margin: 0 }}>
              Forwarding statements is coming soon. Join the waitlist to get notified when it launches.
            </p>
            <div style={{ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }}>
              <input
                type="email"
                value={notifyEmail}
                onChange={(event) => setNotifyEmail(event.target.value)}
                placeholder="you@example.com"
                style={{
                  flex: 1,
                  minWidth: "220px",
                  border: "1px solid #e8ede8",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  fontSize: "13px",
                  color: "#1a1a1a",
                  outline: "none",
                }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!notifyEmail.trim()) return;
                  localStorage.setItem("trademind-help-notify-email", notifyEmail.trim());
                  setNotifySaved(true);
                  window.setTimeout(() => setNotifySaved(false), 2000);
                }}
                style={{
                  background: "#5a8a3c",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {notifySaved ? "Saved" : "Notify Me"}
              </button>
            </div>
          </div>
        ),
      },
      {
        id: 5,
        title: "CSV / Statement Upload",
        subtitle: "Works with any broker - manual upload",
        steps: [
          { text: "Log into your broker platform and open trade history." },
          { text: "Export your trades as a CSV file." },
          { text: "Go to Import in the TradeMind sidebar." },
          { text: "Upload your file and click Import Trades." },
        ],
        result: "✓ Trades appear instantly in your journal.",
      },
    ],
    [notifyEmail, notifySaved],
  );

  return (
    <div style={{ minHeight: "100vh", background: "#f8faf8" }}>
      <Sidebar userEmail={userEmail || ""} />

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
          <h1 style={{ margin: 0, color: "#1a1a1a", fontSize: "24px", fontWeight: 700 }}>Setup Guide</h1>
          <p style={{ margin: "4px 0 0 0", color: "#666666", fontSize: "14px" }}>
            Connect your broker and start journaling automatically
          </p>
        </header>

        <div style={{ padding: "32px", maxWidth: "900px" }}>
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e8ede8",
              borderRadius: "12px",
              padding: "24px",
              marginBottom: "24px",
            }}
          >
            <h2 style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700, margin: "0 0 16px 0" }}>
              Which option is right for me?
            </h2>
            {[
              { broker: "Vantage, Exness, XM, IC Markets, any MT4/5", method: "MT4/MT5 EA (Option 1)" },
              { broker: "Binance, Bybit", method: "Direct API (Option 2)" },
              { broker: "OANDA", method: "Direct API (Option 3)" },
              { broker: "FTMO, TopStep, MyFundedFx, prop firms", method: "Email Forward (Option 4)" },
              { broker: "Any other broker", method: "CSV Upload (Option 5)" },
            ].map((row, index, arr) => (
              <div
                key={row.broker}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 0",
                  borderBottom: index === arr.length - 1 ? "none" : "1px solid #f0f0f0",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ color: "#1a1a1a", fontSize: "14px" }}>{row.broker}</span>
                <span
                  style={{
                    background: "#f0f7ed",
                    color: "#5a8a3c",
                    padding: "4px 12px",
                    borderRadius: "12px",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                >
                  {row.method}
                </span>
              </div>
            ))}
          </section>

          <section>
            {options.map((option) => {
              const open = openId === option.id;
              return (
                <article
                  key={option.id}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e8ede8",
                    borderRadius: "12px",
                    marginBottom: "12px",
                    overflow: "hidden",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? 0 : option.id)}
                    style={{
                      width: "100%",
                      border: "none",
                      background: open ? "#f0f7ed" : "#ffffff",
                      padding: "18px 24px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ display: "flex", gap: "12px", alignItems: "center", minWidth: 0 }}>
                      <span
                        style={{
                          width: "28px",
                          height: "28px",
                          borderRadius: "50%",
                          background: "#5a8a3c",
                          color: "#ffffff",
                          fontSize: "13px",
                          fontWeight: 700,
                          flexShrink: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {option.id}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ color: "#1a1a1a", fontSize: "15px", fontWeight: 600 }}>{option.title}</span>
                          {option.tag && (
                            <span
                              style={{
                                marginLeft: "8px",
                                background: option.tag.background,
                                color: option.tag.color,
                                padding: "2px 8px",
                                borderRadius: "4px",
                                fontSize: "11px",
                              }}
                            >
                              {option.tag.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", marginLeft: "12px" }}>
                      <span style={{ color: "#666666", fontSize: "13px", marginRight: "12px" }}>{option.subtitle}</span>
                      <ChevronDown
                        size={18}
                        color="#666666"
                        style={{
                          transform: open ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.2s ease",
                        }}
                      />
                    </div>
                  </button>

                  {open && (
                    <div style={{ padding: "0 24px 24px", borderTop: "1px solid #e8ede8" }}>
                      {option.steps?.map((step, index) => (
                        <div key={`${option.id}-${index}`} style={{ display: "flex", gap: "12px", marginTop: "16px" }}>
                          <span
                            style={{
                              width: "24px",
                              height: "24px",
                              borderRadius: "50%",
                              background: "#f0f7ed",
                              color: "#5a8a3c",
                              fontSize: "12px",
                              fontWeight: 700,
                              flexShrink: 0,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {index + 1}
                          </span>
                          <div style={{ color: "#1a1a1a", fontSize: "14px", lineHeight: 1.6 }}>
                            {step.text}
                            {step.button && (
                              <a
                                href={step.button.href}
                                style={{
                                  marginTop: "8px",
                                  background: "#ffffff",
                                  border: "1px solid #e8ede8",
                                  color: "#1a1a1a",
                                  padding: "8px 16px",
                                  borderRadius: "8px",
                                  fontSize: "13px",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  textDecoration: "none",
                                }}
                              >
                                <Download size={14} />
                                {step.button.label}
                              </a>
                            )}
                          </div>
                        </div>
                      ))}

                      {option.customContent}

                      {option.result && (
                        <div
                          style={{
                            background: "#f0f7ed",
                            border: "1px solid #c8e6b8",
                            borderRadius: "8px",
                            padding: "12px 16px",
                            marginTop: "16px",
                            color: "#4a9e2f",
                            fontSize: "14px",
                            fontWeight: 500,
                          }}
                        >
                          {option.result}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e8ede8",
              borderRadius: "12px",
              padding: "24px",
              marginTop: "24px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <Shield color="#5a8a3c" size={18} />
              <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "16px", fontWeight: 700 }}>Your Security &amp; Privacy</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px", marginTop: "16px" }}>
              <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "16px" }}>
                <Shield color="#5a8a3c" size={18} style={{ marginBottom: "8px" }} />
                <div style={{ color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>No password stored</div>
                <div style={{ color: "#666666", fontSize: "13px", marginTop: "4px", lineHeight: 1.5 }}>
                  We never store your broker login password.
                </div>
              </div>
              <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "16px" }}>
                <Eye color="#5a8a3c" size={18} style={{ marginBottom: "8px" }} />
                <div style={{ color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>Read-only access</div>
                <div style={{ color: "#666666", fontSize: "13px", marginTop: "4px", lineHeight: 1.5 }}>
                  API connections can only read trades, never place orders.
                </div>
              </div>
              <div style={{ background: "#f8faf8", borderRadius: "8px", padding: "16px" }}>
                <Lock color="#5a8a3c" size={18} style={{ marginBottom: "8px" }} />
                <div style={{ color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>Encrypted &amp; secure</div>
                <div style={{ color: "#666666", fontSize: "13px", marginTop: "4px", lineHeight: 1.5 }}>
                  All API keys encrypted before storing.
                </div>
              </div>
            </div>
          </section>

          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e8ede8",
              borderRadius: "12px",
              padding: "24px",
              marginTop: "16px",
              textAlign: "center",
            }}
          >
            <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "16px", fontWeight: 600 }}>
              Still need help? We&apos;re here.
            </h2>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "16px", flexWrap: "wrap" }}>
              <a
                href="mailto:support@trademind.com"
                style={{
                  background: "#5a8a3c",
                  color: "#ffffff",
                  padding: "10px 24px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "14px",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Mail size={14} />
                Contact Support
              </a>
              <a
                href="/connections"
                style={{
                  background: "#ffffff",
                  color: "#5a8a3c",
                  border: "1px solid #5a8a3c",
                  padding: "10px 24px",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "14px",
                  textDecoration: "none",
                }}
              >
                View Connections
              </a>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
