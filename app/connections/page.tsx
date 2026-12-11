"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Download, Link2, Loader2, RefreshCw, Unplug } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import type { Trade } from "@/types";

type PlatformBrokerType = "mt4" | "mt5" | "tradingview";
type DirectBroker = "binance" | "bybit" | "oanda";

type PlatformConnection = {
  id: string;
  user_id: string;
  broker_type: PlatformBrokerType;
  webhook_token: string;
  last_synced_at: string | null;
  trades_synced: number;
  created_at: string;
};

type BrokerApiConnection = {
  id: string;
  broker: DirectBroker;
  account_id: string | null;
  status: string;
  last_synced_at: string | null;
  trades_synced: number;
  error_message: string | null;
  created_at: string;
};

type DirectFormState = {
  apiKey: string;
  apiSecret: string;
  accountId: string;
};

type SetupVariant = "mt4" | "mt5" | "tradingview";

const TRADINGVIEW_MESSAGE_TEMPLATE = `{
  "symbol": "{{ticker}}",
  "action": "{{strategy.order.action}}",
  "price": {{close}},
  "quantity": 1,
  "type": "entry",
  "trade_id": "{{strategy.order.id}}",
  "comment": "{{strategy.order.comment}}"
}`;

export default function ConnectionsPage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [platformConnections, setPlatformConnections] = useState<PlatformConnection[]>([]);
  const [brokerApiConnections, setBrokerApiConnections] = useState<BrokerApiConnection[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activePlatformConnect, setActivePlatformConnect] = useState<PlatformBrokerType | null>(null);
  const [activePlatformDelete, setActivePlatformDelete] = useState<PlatformBrokerType | null>(null);
  const [activeDirectConnect, setActiveDirectConnect] = useState<DirectBroker | null>(null);
  const [activeDirectDelete, setActiveDirectDelete] = useState<DirectBroker | null>(null);
  const [activeDirectSync, setActiveDirectSync] = useState<DirectBroker | null>(null);
  const [openDirectForm, setOpenDirectForm] = useState<DirectBroker | null>(null);
  const [directForm, setDirectForm] = useState<DirectFormState>({
    apiKey: "",
    apiSecret: "",
    accountId: "",
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setError(null);
      try {
        const [authResult, platformResult, directResult, tradesResult] = await Promise.allSettled([
          supabase.auth.getUser(),
          fetch("/api/connections"),
          fetch("/api/broker-connections"),
          fetch("/api/trades"),
        ]);

        if (authResult.status === "fulfilled") {
          setUserEmail(authResult.value.data.user?.email ?? null);
        } else {
          setUserEmail(null);
        }

        let platformData: PlatformConnection[] = [];
        let directData: BrokerApiConnection[] = [];
        let tradesData: Trade[] = [];
        const nonFatalErrors: string[] = [];

        if (platformResult.status === "fulfilled") {
          if (platformResult.value.ok) {
            const payload = (await platformResult.value.json()) as PlatformConnection[] | { error: string };
            if (Array.isArray(payload)) {
              platformData = payload;
            } else {
              nonFatalErrors.push(payload.error || "Failed to load platform connections.");
            }
          } else {
            nonFatalErrors.push("Failed to load platform connections.");
          }
        } else {
          nonFatalErrors.push("Failed to fetch platform connections.");
        }

        if (directResult.status === "fulfilled") {
          if (directResult.value.ok) {
            const payload = (await directResult.value.json()) as BrokerApiConnection[] | { error: string };
            if (Array.isArray(payload)) {
              directData = payload;
            } else {
              nonFatalErrors.push(payload.error || "Failed to load direct broker connections.");
            }
          } else {
            nonFatalErrors.push("Failed to load direct broker connections.");
          }
        } else {
          nonFatalErrors.push("Failed to fetch direct broker connections.");
        }

        if (tradesResult.status === "fulfilled" && tradesResult.value.ok) {
          const payload = (await tradesResult.value.json()) as Trade[] | { error: string };
          if (Array.isArray(payload)) {
            tradesData = payload;
          }
        }

        setPlatformConnections(platformData);
        setBrokerApiConnections(directData);
        setTrades(tradesData);

        if (nonFatalErrors.length > 0) {
          setError(nonFatalErrors[0]);
        }
      } catch (loadError) {
        const message = loadError instanceof Error ? loadError.message : "Failed to load page data.";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    }

    void loadData();
  }, []);

  const mt4Connection = useMemo(
    () => platformConnections.find((item) => item.broker_type === "mt4") ?? null,
    [platformConnections],
  );
  const mt5Connection = useMemo(
    () => platformConnections.find((item) => item.broker_type === "mt5") ?? null,
    [platformConnections],
  );
  const tvConnection = useMemo(
    () => platformConnections.find((item) => item.broker_type === "tradingview") ?? null,
    [platformConnections],
  );

  const binanceConnection = useMemo(
    () => brokerApiConnections.find((item) => item.broker === "binance") ?? null,
    [brokerApiConnections],
  );
  const bybitConnection = useMemo(
    () => brokerApiConnections.find((item) => item.broker === "bybit") ?? null,
    [brokerApiConnections],
  );
  const oandaConnection = useMemo(
    () => brokerApiConnections.find((item) => item.broker === "oanda") ?? null,
    [brokerApiConnections],
  );

  const recentSyncTrades = useMemo(
    () =>
      trades
        .filter(
          (trade) =>
            trade.tags?.includes("mt4-sync") ||
            trade.tags?.includes("mt5-sync") ||
            trade.tags?.includes("tradingview-sync") ||
            trade.tags?.includes("binance-sync") ||
            trade.tags?.includes("bybit-sync") ||
            trade.tags?.includes("oanda-sync"),
        )
        .slice(0, 10),
    [trades],
  );

  async function refreshConnections() {
    const [platformRes, directRes] = await Promise.all([
      fetch("/api/connections"),
      fetch("/api/broker-connections"),
    ]);

    if (platformRes.ok) {
      const payload = (await platformRes.json()) as PlatformConnection[] | { error: string };
      if (Array.isArray(payload)) setPlatformConnections(payload);
    }
    if (directRes.ok) {
      const payload = (await directRes.json()) as BrokerApiConnection[] | { error: string };
      if (Array.isArray(payload)) setBrokerApiConnections(payload);
    }
  }

  async function refreshTrades() {
    const response = await fetch("/api/trades");
    if (!response.ok) return;
    const payload = (await response.json()) as Trade[] | { error: string };
    if (Array.isArray(payload)) setTrades(payload);
  }

  async function handlePlatformConnect(brokerType: PlatformBrokerType) {
    setActivePlatformConnect(brokerType);
    setError(null);
    try {
      const response = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ broker_type: brokerType }),
      });
      const payload = (await response.json()) as PlatformConnection | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Failed to create connection.");
      }
      await refreshConnections();
    } catch (connectError) {
      const message = connectError instanceof Error ? connectError.message : "Failed to create connection.";
      setError(message);
    } finally {
      setActivePlatformConnect(null);
    }
  }

  async function handlePlatformDisconnect(connectionId: string, brokerType: PlatformBrokerType) {
    setActivePlatformDelete(brokerType);
    setError(null);
    try {
      const response = await fetch(`/api/connections?id=${connectionId}`, { method: "DELETE" });
      const payload = (await response.json()) as { success: boolean } | { error: string };
      if (!response.ok || ("error" in payload && payload.error)) {
        throw new Error("error" in payload ? payload.error : "Failed to disconnect.");
      }
      await refreshConnections();
    } catch (disconnectError) {
      const message = disconnectError instanceof Error ? disconnectError.message : "Failed to disconnect.";
      setError(message);
    } finally {
      setActivePlatformDelete(brokerType);
      setActivePlatformDelete(null);
    }
  }

  async function handleDirectConnect(broker: DirectBroker) {
    setActiveDirectConnect(broker);
    setError(null);
    try {
      const response = await fetch("/api/broker-connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          broker,
          apiKey: directForm.apiKey,
          apiSecret: directForm.apiSecret,
          accountId: broker === "oanda" ? directForm.accountId : undefined,
        }),
      });

      const payload = (await response.json()) as BrokerApiConnection | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : `Failed connecting to ${broker}.`);
      }

      await refreshConnections();
      setOpenDirectForm(null);
      setDirectForm({ apiKey: "", apiSecret: "", accountId: "" });
      setToast(`Connected to ${broker.toUpperCase()}! Syncing your trades...`);

      const syncResponse = await fetch("/api/broker-connections/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: payload.id }),
      });

      const syncPayload = (await syncResponse.json()) as { synced: number } | { error: string };
      if (!syncResponse.ok || ("error" in syncPayload && syncPayload.error)) {
        throw new Error("error" in syncPayload ? syncPayload.error : "Sync failed after connection.");
      }

      await Promise.all([refreshConnections(), refreshTrades()]);
    } catch (connectError) {
      const message = connectError instanceof Error ? connectError.message : "Failed to connect broker.";
      setError(message);
    } finally {
      setActiveDirectConnect(null);
    }
  }

  async function handleDirectSync(connection: BrokerApiConnection) {
    setActiveDirectSync(connection.broker);
    setError(null);
    try {
      const response = await fetch("/api/broker-connections/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: connection.id }),
      });
      const payload = (await response.json()) as { synced: number; skipped: number } | { error: string };
      if (!response.ok || ("error" in payload && payload.error)) {
        throw new Error("error" in payload ? payload.error : "Sync failed.");
      }
      setToast(`Synced ${payload.synced} trades from ${connection.broker.toUpperCase()}.`);
      await Promise.all([refreshConnections(), refreshTrades()]);
    } catch (syncError) {
      const message = syncError instanceof Error ? syncError.message : "Sync failed.";
      setError(message);
    } finally {
      setActiveDirectSync(null);
    }
  }

  async function handleDirectDisconnect(connection: BrokerApiConnection) {
    setActiveDirectDelete(connection.broker);
    setError(null);
    try {
      const response = await fetch(`/api/broker-connections?id=${connection.id}`, { method: "DELETE" });
      const payload = (await response.json()) as { success: boolean } | { error: string };
      if (!response.ok || ("error" in payload && payload.error)) {
        throw new Error("error" in payload ? payload.error : "Failed to disconnect.");
      }
      await refreshConnections();
    } catch (disconnectError) {
      const message = disconnectError instanceof Error ? disconnectError.message : "Failed to disconnect.";
      setError(message);
    } finally {
      setActiveDirectDelete(null);
    }
  }

  async function handleCopyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      window.setTimeout(() => setCopiedValue(null), 2000);
    } catch {
      setError("Failed to copy.");
    }
  }

  const sectionTitleStyle = {
    fontSize: "18px",
    fontWeight: 700,
    color: "#1a1a1a",
    margin: 0,
  } as const;

  const inputStyle = {
    width: "100%",
    background: "#f8faf8",
    border: "1px solid #e8ede8",
    borderRadius: "8px",
    padding: "10px 12px",
    color: "#1a1a1a",
    fontSize: "13px",
    outline: "none",
    boxSizing: "border-box" as const,
  };

  function renderDirectCard(
    broker: DirectBroker,
    title: string,
    subtitle: string,
    accentColor: string,
    instructions: string,
    connection: BrokerApiConnection | null,
  ) {
    const isConnecting = activeDirectConnect === broker;
    const isSyncing = activeDirectSync === broker;
    const isDeleting = activeDirectDelete === broker;
    const isFormOpen = openDirectForm === broker && !connection;

    return (
      <section
        style={{
          background: "#ffffff",
          border: "1px solid #e8ede8",
          borderRadius: "12px",
          padding: "24px",
          position: "relative",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: connection ? "#f0f7ed" : "#f5f5f5",
            color: connection ? "#4a9e2f" : "#999999",
            padding: "4px 10px",
            borderRadius: "12px",
            fontSize: "12px",
            fontWeight: 600,
          }}
        >
          {connection ? "Connected" : "Not Connected"}
        </span>

        <p style={{ color: accentColor, fontSize: "20px", fontWeight: 700, margin: 0 }}>{title}</p>
        <p style={{ color: "#666666", fontSize: "13px", margin: "4px 0 20px 0" }}>{subtitle}</p>

        {!connection ? (
          <>
            <button
              type="button"
              onClick={() => {
                setOpenDirectForm(isFormOpen ? null : broker);
                setError(null);
                setDirectForm({ apiKey: "", apiSecret: "", accountId: "" });
              }}
              style={{
                width: "100%",
                background: "#5a8a3c",
                color: "white",
                border: "none",
                borderRadius: "8px",
                padding: "10px",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Connect {title}
            </button>

            {isFormOpen && (
              <div
                style={{
                  background: "#f8faf8",
                  border: "1px solid #e8ede8",
                  borderRadius: "8px",
                  padding: "16px",
                  marginTop: "12px",
                }}
              >
                <div
                  style={{
                    background: "#fff9e6",
                    border: "1px solid #f5d78e",
                    borderRadius: "6px",
                    padding: "10px 14px",
                    marginBottom: "12px",
                    color: "#856404",
                    fontSize: "12px",
                  }}
                >
                  ⚠️ Always create READ-ONLY API keys
                </div>
                <p style={{ margin: "0 0 10px 0", color: "#666666", fontSize: "12px" }}>{instructions}</p>

                <label style={{ color: "#666666", fontSize: "12px", display: "block", marginBottom: "4px" }}>
                  API Key
                </label>
                <input
                  type="password"
                  value={directForm.apiKey}
                  onChange={(event) => setDirectForm((prev) => ({ ...prev, apiKey: event.target.value }))}
                  placeholder={broker === "oanda" ? "API Token" : "API Key"}
                  style={{ ...inputStyle, marginBottom: "10px" }}
                />

                <label style={{ color: "#666666", fontSize: "12px", display: "block", marginBottom: "4px" }}>
                  API Secret
                </label>
                <input
                  type="password"
                  value={directForm.apiSecret}
                  onChange={(event) => setDirectForm((prev) => ({ ...prev, apiSecret: event.target.value }))}
                  placeholder="API Secret"
                  style={{ ...inputStyle, marginBottom: broker === "oanda" ? "10px" : "12px" }}
                />

                {broker === "oanda" && (
                  <>
                    <label style={{ color: "#666666", fontSize: "12px", display: "block", marginBottom: "4px" }}>
                      Account ID
                    </label>
                    <input
                      type="text"
                      value={directForm.accountId}
                      onChange={(event) => setDirectForm((prev) => ({ ...prev, accountId: event.target.value }))}
                      placeholder="Account ID"
                      style={{ ...inputStyle, marginBottom: "12px" }}
                    />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void handleDirectConnect(broker)}
                  disabled={isConnecting}
                  style={{
                    width: "100%",
                    background: "#5a8a3c",
                    color: "white",
                    border: "none",
                    borderRadius: "8px",
                    padding: "10px",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: isConnecting ? "not-allowed" : "pointer",
                    opacity: isConnecting ? 0.7 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  {isConnecting && <Loader2 size={14} />}
                  Connect
                </button>
                <button
                  type="button"
                  onClick={() => setOpenDirectForm(null)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "center",
                    color: "#666666",
                    fontSize: "13px",
                    marginTop: "8px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px",
              }}
            >
              <div
                style={{
                  background: "#f8faf8",
                  border: "1px solid #e8ede8",
                  borderRadius: "8px",
                  padding: "12px",
                }}
              >
                <p style={{ margin: 0, color: "#666666", fontSize: "11px" }}>Last Synced</p>
                <p style={{ margin: "4px 0 0 0", color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>
                  {connection.last_synced_at ? new Date(connection.last_synced_at).toLocaleDateString("en-US") : "Never"}
                </p>
              </div>
              <div
                style={{
                  background: "#f8faf8",
                  border: "1px solid #e8ede8",
                  borderRadius: "8px",
                  padding: "12px",
                }}
              >
                <p style={{ margin: 0, color: "#666666", fontSize: "11px" }}>Total Trades Synced</p>
                <p style={{ margin: "4px 0 0 0", color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>
                  {connection.trades_synced}
                </p>
              </div>
            </div>

            <div
              style={{
                background: "#f8faf8",
                border: "1px solid #e8ede8",
                borderRadius: "8px",
                padding: "12px",
                marginTop: "12px",
              }}
            >
              <p style={{ margin: "0 0 4px 0", color: "#666666", fontSize: "11px" }}>Webhook Token</p>
              <p
                style={{
                  margin: 0,
                  color: "#1a1a1a",
                  fontSize: "12px",
                  fontFamily: "monospace",
                  wordBreak: "break-all",
                }}
              >
                {connection.account_id || connection.id}
              </p>
            </div>

            <div style={{ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => void handleCopyValue(connection.account_id || connection.id)}
                style={{
                  border: "1px solid #e8ede8",
                  background: "#ffffff",
                  color: "#1a1a1a",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Copy size={14} />
                {copiedValue === (connection.account_id || connection.id) ? "Copied" : "Copy Token"}
              </button>
              <button
                type="button"
                onClick={() => void handleDirectSync(connection)}
                disabled={isSyncing}
                style={{
                  background: "#5a8a3c",
                  color: "white",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  border: "none",
                  cursor: isSyncing ? "not-allowed" : "pointer",
                  opacity: isSyncing ? 0.7 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {isSyncing ? <Loader2 size={14} /> : <RefreshCw size={14} />}
                Sync Now
              </button>
              <button
                type="button"
                onClick={() => void handleDirectDisconnect(connection)}
                disabled={isDeleting}
                style={{
                  background: "#ffffff",
                  border: "1px solid #f5c6bb",
                  color: "#c0392b",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  cursor: isDeleting ? "not-allowed" : "pointer",
                  opacity: isDeleting ? 0.7 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {isDeleting ? <Loader2 size={14} /> : <Unplug size={14} />}
                Disconnect
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  function renderPlatformSetup(connection: PlatformConnection, variant: SetupVariant) {
    if (variant === "mt4" || variant === "mt5") {
      const isMt4 = variant === "mt4";
      return (
        <section
          style={{
            background: "#f8faf8",
            border: "1px solid #e8ede8",
            borderRadius: "10px",
            padding: "20px",
            marginTop: "16px",
          }}
        >
          <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
            <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
              <span
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "50%",
                  background: "#5a8a3c",
                  color: "white",
                  fontSize: "12px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                1
              </span>
              <div>
                <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
                  Download the TradeMind EA file
                </p>
                <a
                  href={isMt4 ? "/mt4_tj_ea.mq4" : "/mt5_tj_ea.mq5"}
                  download
                  style={{
                    background: "white",
                    border: "1px solid #e8ede8",
                    color: "#1a1a1a",
                    padding: "8px 16px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    cursor: "pointer",
                    marginTop: "8px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    textDecoration: "none",
                  }}
                >
                  <Download size={14} />
                  {isMt4 ? "Download MT4 EA" : "Download MT5 EA"}
                </a>
              </div>
            </li>
            <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
              <span
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "50%",
                  background: "#5a8a3c",
                  color: "white",
                  fontSize: "12px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                2
              </span>
              <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
                {isMt4
                  ? "Open MT4 → File → Open Data Folder → MQL4 → Experts → paste the EA file here → restart MT4."
                  : "Open MT5 → File → Open Data Folder → MQL5 → Experts → paste the EA file → restart MT5."}
              </p>
            </li>
            <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
              <span
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "50%",
                  background: "#5a8a3c",
                  color: "white",
                  fontSize: "12px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                3
              </span>
              <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
                Drag the TradeMind EA onto any chart. In EA settings paste your webhook token.
              </p>
            </li>
            <li style={{ display: "flex", gap: "12px" }}>
              <span
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "50%",
                  background: "#5a8a3c",
                  color: "white",
                  fontSize: "12px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                4
              </span>
              <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
                Every closed trade syncs to TradeMind automatically.
              </p>
            </li>
          </ol>

          <div
            style={{
              background: "white",
              border: "1px solid #c8e6b8",
              borderRadius: "8px",
              padding: "12px 16px",
              marginTop: "12px",
            }}
          >
            <p style={{ margin: "0 0 4px 0", color: "#666666", fontSize: "11px" }}>Your webhook token</p>
            <p
              style={{
                margin: 0,
                color: "#1a1a1a",
                fontFamily: "monospace",
                fontSize: "13px",
                wordBreak: "break-all",
              }}
            >
              {connection.webhook_token}
            </p>
          </div>
        </section>
      );
    }

    const webhookUrl = `${origin}/api/webhooks/tradingview`;
    return (
      <section
        style={{
          background: "#f8faf8",
          border: "1px solid #e8ede8",
          borderRadius: "10px",
          padding: "20px",
          marginTop: "16px",
        }}
      >
        <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
          <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
            <span
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: "#5a8a3c",
                color: "white",
                fontSize: "12px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              1
            </span>
            <div style={{ width: "100%" }}>
              <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>Copy your webhook URL</p>
              <div
                style={{
                  marginTop: "8px",
                  background: "white",
                  border: "1px solid #e8ede8",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  color: "#1a1a1a",
                  fontSize: "12px",
                }}
              >
                {webhookUrl}
              </div>
              <p style={{ margin: "8px 0 0 0", color: "#666666", fontSize: "12px" }}>
                Authorization token: {connection.webhook_token}
              </p>
            </div>
          </li>
          <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
            <span
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: "#5a8a3c",
                color: "white",
                fontSize: "12px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              2
            </span>
            <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
              In TradingView, open any chart → right-click → Add Alert → set your conditions.
            </p>
          </li>
          <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
            <span
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: "#5a8a3c",
                color: "white",
                fontSize: "12px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              3
            </span>
            <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
              In alert settings, go to Notifications → enable Webhook URL → paste your webhook URL.
            </p>
          </li>
          <li style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
            <span
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: "#5a8a3c",
                color: "white",
                fontSize: "12px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              4
            </span>
            <div style={{ width: "100%" }}>
              <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
                Set the alert message format
              </p>
              <pre
                style={{
                  marginTop: "8px",
                  overflowX: "auto",
                  borderRadius: "8px",
                  border: "1px solid #e8ede8",
                  background: "white",
                  padding: "10px 12px",
                  fontSize: "12px",
                  color: "#1a1a1a",
                }}
              >
                {TRADINGVIEW_MESSAGE_TEMPLATE}
              </pre>
            </div>
          </li>
          <li style={{ display: "flex", gap: "12px" }}>
            <span
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: "#5a8a3c",
                color: "white",
                fontSize: "12px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              5
            </span>
            <p style={{ margin: 0, color: "#1a1a1a", fontSize: "14px", lineHeight: 1.5 }}>
              Done! Your TradingView alerts will automatically create trades in TradeMind.
            </p>
          </li>
        </ol>
      </section>
    );
  }

  function renderPlatformCard(
    brokerType: PlatformBrokerType,
    title: string,
    subtitle: string,
    connection: PlatformConnection | null,
  ) {
    const isConnecting = activePlatformConnect === brokerType;
    const isDeleting = activePlatformDelete === brokerType;
    return (
      <section
        style={{
          background: "#ffffff",
          border: "1px solid #e8ede8",
          borderRadius: "12px",
          padding: "24px",
          marginBottom: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "12px",
          }}
        >
          <div>
            <p style={{ color: "#5a8a3c", fontSize: "18px", fontWeight: 700, margin: 0 }}>{title}</p>
            <p style={{ color: "#666666", fontSize: "13px", margin: "4px 0 16px 0" }}>{subtitle}</p>

            {!connection ? (
              <button
                type="button"
                onClick={() => void handlePlatformConnect(brokerType)}
                disabled={isConnecting || isLoading}
                style={{
                  background: "#5a8a3c",
                  color: "white",
                  padding: "8px 20px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: isConnecting ? "not-allowed" : "pointer",
                  fontSize: "13px",
                  fontWeight: 600,
                  opacity: isConnecting ? 0.7 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {isConnecting && <Loader2 size={14} />}
                Connect {title}
              </button>
            ) : (
              <div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "8px",
                  }}
                >
                  <div
                    style={{
                      background: "#f8faf8",
                      border: "1px solid #e8ede8",
                      borderRadius: "8px",
                      padding: "12px",
                    }}
                  >
                    <p style={{ margin: 0, color: "#666666", fontSize: "11px" }}>Last Synced</p>
                    <p style={{ margin: "4px 0 0 0", color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>
                      {connection.last_synced_at
                        ? new Date(connection.last_synced_at).toLocaleDateString("en-US")
                        : "Never"}
                    </p>
                  </div>
                  <div
                    style={{
                      background: "#f8faf8",
                      border: "1px solid #e8ede8",
                      borderRadius: "8px",
                      padding: "12px",
                    }}
                  >
                    <p style={{ margin: 0, color: "#666666", fontSize: "11px" }}>Total Trades Synced</p>
                    <p style={{ margin: "4px 0 0 0", color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>
                      {connection.trades_synced}
                    </p>
                  </div>
                </div>
                <div
                  style={{
                    background: "#f8faf8",
                    border: "1px solid #e8ede8",
                    borderRadius: "8px",
                    padding: "12px",
                    marginTop: "12px",
                  }}
                >
                  <p style={{ margin: "0 0 4px 0", color: "#666666", fontSize: "11px" }}>Webhook Token</p>
                  <p
                    style={{
                      margin: 0,
                      color: "#1a1a1a",
                      fontSize: "12px",
                      fontFamily: "monospace",
                      wordBreak: "break-all",
                    }}
                  >
                    {connection.webhook_token}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => void handleCopyValue(connection.webhook_token)}
                    style={{
                      border: "1px solid #e8ede8",
                      background: "white",
                      color: "#1a1a1a",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Copy size={14} />
                    {copiedValue === connection.webhook_token ? "Copied" : "Copy Token"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePlatformDisconnect(connection.id, brokerType)}
                    disabled={isDeleting}
                    style={{
                      background: "white",
                      border: "1px solid #f5c6bb",
                      color: "#c0392b",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      fontSize: "13px",
                      cursor: isDeleting ? "not-allowed" : "pointer",
                      opacity: isDeleting ? 0.7 : 1,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    {isDeleting ? <Loader2 size={14} /> : <Unplug size={14} />}
                    Disconnect
                  </button>
                </div>
              </div>
            )}
          </div>

          <span
            style={{
              background: connection ? "#f0f7ed" : "#f5f5f5",
              color: connection ? "#4a9e2f" : "#999999",
              padding: "4px 10px",
              borderRadius: "12px",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            {connection ? "Connected" : "Not Connected"}
          </span>
        </div>
      </section>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8faf8",
        color: "#1a1a1a",
      }}
    >
      <Sidebar userEmail={userEmail || ""} />

      {toast && (
        <div
          style={{
            position: "fixed",
            right: "24px",
            top: "24px",
            zIndex: 50,
            borderRadius: "10px",
            background: "#5a8a3c",
            padding: "12px 18px",
            fontSize: "14px",
            fontWeight: 600,
            color: "white",
            boxShadow: "0 4px 20px rgba(90,138,60,0.25)",
          }}
        >
          {toast}
        </div>
      )}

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
          <h1 style={{ color: "#1a1a1a", fontSize: "24px", fontWeight: 700, margin: 0 }}>Broker Connections</h1>
          <p style={{ color: "#666666", fontSize: "14px", marginTop: "4px", marginBottom: 0 }}>
            Connect your trading platform for automatic trade sync
          </p>
          <Link
            href="/help"
            style={{
              color: "#5a8a3c",
              fontSize: "13px",
              marginTop: "8px",
              textDecoration: "none",
              display: "inline-block",
            }}
          >
            Not sure how to connect? View Setup Guide →
          </Link>
        </header>

        <div style={{ padding: "32px" }}>
        {error && (
          <div
            style={{
              border: "1px solid #f2c9c3",
              borderLeft: "4px solid #c0392b",
              borderRadius: "8px",
              background: "#fef0ee",
              padding: "12px 14px",
              color: "#c0392b",
              fontSize: "13px",
              marginBottom: "16px",
            }}
          >
            {error}
          </div>
        )}

        <section>
          <h2 style={sectionTitleStyle}>Direct Broker Connections</h2>
          <p style={{ fontSize: "13px", color: "#666666", margin: "6px 0 20px 0" }}>
            Connect your broker for automatic trade sync
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "16px",
            }}
          >
            {renderDirectCard(
              "binance",
              "Binance",
              "Crypto Exchange",
              "#F0B90B",
              "Create a READ-ONLY API key in Binance → Profile → API Management.",
              binanceConnection,
            )}
            {renderDirectCard(
              "bybit",
              "Bybit",
              "Crypto Exchange",
              "#FF6B00",
              "Create a READ-ONLY API key in Bybit → Account → API Management.",
              bybitConnection,
            )}
            {renderDirectCard(
              "oanda",
              "OANDA",
              "Forex Broker",
              "#00AA00",
              "Find your API key in OANDA → Manage API Access.",
              oandaConnection,
            )}
          </div>
        </section>

        <section style={{ marginTop: "32px" }}>
          <h2 style={sectionTitleStyle}>Platform Connections (EA/Webhook)</h2>
          <p style={{ fontSize: "13px", color: "#666666", margin: "6px 0 20px 0" }}>
            Connect MT4, MT5, and TradingView webhooks
          </p>
          <div>
            {renderPlatformCard("mt4", "MT4", "MetaTrader 4", mt4Connection)}
            {mt4Connection && renderPlatformSetup(mt4Connection, "mt4")}

            {renderPlatformCard("mt5", "MT5", "MetaTrader 5", mt5Connection)}
            {mt5Connection && renderPlatformSetup(mt5Connection, "mt5")}

            {renderPlatformCard("tradingview", "TradingView", "Webhook strategy sync", tvConnection)}
            {tvConnection && renderPlatformSetup(tvConnection, "tradingview")}
          </div>
        </section>

        <section
          style={{
            background: "#ffffff",
            border: "1px solid #e8ede8",
            borderRadius: "12px",
            padding: "24px",
            marginTop: "32px",
          }}
        >
          <h2 style={{ margin: "0 0 16px 0", color: "#1a1a1a", fontSize: "18px", fontWeight: 700 }}>Recent Sync Log</h2>

          {isLoading ? (
            <div>
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  style={{
                    height: "36px",
                    borderRadius: "8px",
                    background: "#f4f7f4",
                    marginBottom: index === 5 ? 0 : "10px",
                  }}
                />
              ))}
            </div>
          ) : recentSyncTrades.length === 0 ? (
            <div style={{ padding: "30px 20px", textAlign: "center", color: "#999999", fontSize: "14px" }}>
              No synced trades yet
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Symbol", "Direction", "P&L", "Synced At"].map((head) => (
                      <th
                        key={head}
                        style={{
                          padding: "10px 12px",
                          color: "#666666",
                          fontSize: "12px",
                          fontWeight: 600,
                          textAlign: "left",
                          borderBottom: "1px solid #e8ede8",
                          background: "#f8faf8",
                        }}
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentSyncTrades.map((trade) => (
                    <tr key={trade.id}>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          fontWeight: 600,
                          color: "#1a1a1a",
                          fontSize: "14px",
                        }}
                      >
                        {trade.symbol}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#666666",
                          fontSize: "14px",
                          textTransform: "capitalize",
                        }}
                      >
                        {trade.direction}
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
                        {trade.pnl >= 0 ? "+" : ""}
                        {trade.pnl.toFixed(2)}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#666666",
                          fontSize: "14px",
                        }}
                      >
                        {new Date(trade.created_at ?? trade.entry_time).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div style={{ marginTop: "20px" }}>
          <Link
            href="/journal"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              color: "#5a8a3c",
              fontSize: "13px",
              textDecoration: "none",
            }}
          >
            <Link2 size={14} />
            Go to Journal
          </Link>
        </div>
        </div>
      </main>
    </div>
  );
}
