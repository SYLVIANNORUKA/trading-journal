"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { AlertTriangle, CreditCard, Lock, SlidersHorizontal, User } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";

type Preferences = {
  currency: "USD" | "EUR" | "GBP" | "NGN" | "AED";
  market: "Forex" | "Crypto" | "Stocks" | "Futures";
};

const inputStyle: CSSProperties = {
  width: "100%",
  background: "#ffffff",
  border: "1px solid #e8ede8",
  borderRadius: "8px",
  padding: "10px 12px",
  color: "#1a1a1a",
  fontSize: "14px",
  outline: "none",
};

const cardStyle: CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e8ede8",
  borderRadius: "12px",
  padding: "24px",
};

export default function SettingsPage() {
  const [userEmail, setUserEmail] = useState("");
  const [fullName, setFullName] = useState("");

  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [preferences, setPreferences] = useState<Preferences>({ currency: "USD", market: "Forex" });
  const [preferencesMessage, setPreferencesMessage] = useState("");

  const [dangerMessage, setDangerMessage] = useState("");
  const [dangerError, setDangerError] = useState("");
  const [clearingTrades, setClearingTrades] = useState(false);

  useEffect(() => {
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const email = user?.email || "";
      setUserEmail(email);
      setFullName((user?.user_metadata?.full_name as string) || email.split("@")[0] || "");
    }

    void loadUser();
  }, []);

  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem("tm_prefs") || "{}") as Partial<Preferences>;
      setPreferences({
        currency: prefs.currency || "USD",
        market: prefs.market || "Forex",
      });
    } catch {
      setPreferences({ currency: "USD", market: "Forex" });
    }
  }, []);

  async function handleSaveProfile() {
    setProfileMessage("");
    setProfileError("");

    const { error } = await supabase.auth.updateUser({
      data: { full_name: fullName.trim() },
    });

    if (error) {
      setProfileError(error.message);
      return;
    }

    setProfileMessage("Profile updated successfully.");
  }

  async function handleUpdatePassword() {
    setPasswordMessage("");
    setPasswordError("");

    if (!currentPassword.trim()) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPasswordError(error.message);
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordMessage("Password updated successfully.");
  }

  function handleSavePreferences() {
    localStorage.setItem("tm_prefs", JSON.stringify(preferences));
    setPreferencesMessage("Preferences saved successfully.");
    window.setTimeout(() => setPreferencesMessage(""), 2000);
  }

  async function handleClearTrades() {
    const confirmed = window.confirm("Are you sure? This cannot be undone.");
    if (!confirmed) return;

    setDangerMessage("");
    setDangerError("");
    setClearingTrades(true);

    try {
      const response = await fetch("/api/trades", { method: "DELETE" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || "Failed to clear trades.");
      }

      setDangerMessage("All trades cleared successfully.");
    } catch (error) {
      setDangerError(error instanceof Error ? error.message : "Failed to clear trades.");
    } finally {
      setClearingTrades(false);
    }
  }

  const avatarLetter = (userEmail?.[0] || "T").toUpperCase();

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
          <h1 style={{ margin: 0, color: "#1a1a1a", fontSize: "24px", fontWeight: 700 }}>Settings</h1>
          <p style={{ margin: "4px 0 0 0", color: "#666666", fontSize: "14px" }}>
            Manage your account and preferences
          </p>
        </header>

        <div
          style={{
            padding: "32px",
            maxWidth: "700px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <section style={cardStyle}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "20px" }}>
              <User size={18} color="#5a8a3c" />
              <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "16px", fontWeight: 700 }}>Profile</h2>
            </div>

            <div style={{ display: "flex", gap: "16px", alignItems: "center", marginBottom: "20px" }}>
              <div
                style={{
                  width: "64px",
                  height: "64px",
                  borderRadius: "50%",
                  background: "#5a8a3c",
                  color: "#ffffff",
                  fontSize: "24px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {avatarLetter}
              </div>
              <div>
                <div style={{ color: "#1a1a1a", fontSize: "15px", fontWeight: 600 }}>
                  {userEmail || "Loading..."}
                </div>
                <span
                  style={{
                    background: "#f0f7ed",
                    color: "#5a8a3c",
                    padding: "4px 12px",
                    borderRadius: "12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    marginTop: "4px",
                    display: "inline-block",
                  }}
                >
                  Free Plan
                </span>
              </div>
            </div>

            <div style={{ marginBottom: "14px" }}>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                style={inputStyle}
                placeholder="Enter your full name"
              />
            </div>

            <div>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                Email
              </label>
              <input
                type="email"
                value={userEmail}
                readOnly
                style={{
                  ...inputStyle,
                  background: "#f8faf8",
                  color: "#999999",
                  cursor: "not-allowed",
                }}
              />
              <p style={{ margin: "6px 0 0 0", color: "#999999", fontSize: "12px" }}>Email cannot be changed</p>
            </div>

            <button
              type="button"
              onClick={() => void handleSaveProfile()}
              style={{
                background: "#5a8a3c",
                color: "#ffffff",
                padding: "10px 24px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: 600,
                marginTop: "16px",
              }}
            >
              Save Profile
            </button>

            {profileMessage && <p style={{ margin: "10px 0 0 0", color: "#4a9e2f", fontSize: "13px" }}>{profileMessage}</p>}
            {profileError && <p style={{ margin: "10px 0 0 0", color: "#c0392b", fontSize: "13px" }}>{profileError}</p>}
          </section>

          <section style={cardStyle}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "20px" }}>
              <Lock size={18} color="#5a8a3c" />
              <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "16px", fontWeight: 700 }}>Change Password</h2>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                style={inputStyle}
              />
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
                style={inputStyle}
              />
            </div>

            <button
              type="button"
              onClick={() => void handleUpdatePassword()}
              style={{
                background: "#5a8a3c",
                color: "#ffffff",
                padding: "10px 24px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: 600,
                marginTop: "16px",
              }}
            >
              Update Password
            </button>

            {passwordMessage && <p style={{ margin: "10px 0 0 0", color: "#4a9e2f", fontSize: "13px" }}>{passwordMessage}</p>}
            {passwordError && <p style={{ margin: "10px 0 0 0", color: "#c0392b", fontSize: "13px" }}>{passwordError}</p>}
          </section>

          <section style={cardStyle}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "20px" }}>
              <SlidersHorizontal size={18} color="#5a8a3c" />
              <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "16px", fontWeight: 700 }}>Preferences</h2>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                Default Currency
              </label>
              <select
                value={preferences.currency}
                onChange={(event) =>
                  setPreferences((prev) => ({ ...prev, currency: event.target.value as Preferences["currency"] }))
                }
                style={inputStyle}
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="NGN">NGN</option>
                <option value="AED">AED</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", color: "#666666", fontSize: "13px", marginBottom: "6px" }}>
                Default Market
              </label>
              <select
                value={preferences.market}
                onChange={(event) =>
                  setPreferences((prev) => ({ ...prev, market: event.target.value as Preferences["market"] }))
                }
                style={inputStyle}
              >
                <option value="Forex">Forex</option>
                <option value="Crypto">Crypto</option>
                <option value="Stocks">Stocks</option>
                <option value="Futures">Futures</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleSavePreferences}
              style={{
                background: "#5a8a3c",
                color: "#ffffff",
                padding: "10px 24px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: 600,
                marginTop: "16px",
              }}
            >
              Save Preferences
            </button>

            {preferencesMessage && (
              <p style={{ margin: "10px 0 0 0", color: "#4a9e2f", fontSize: "13px" }}>{preferencesMessage}</p>
            )}
          </section>

          <section style={cardStyle}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "20px" }}>
              <CreditCard size={18} color="#5a8a3c" />
              <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "16px", fontWeight: 700 }}>Subscription</h2>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div>
                <div style={{ color: "#1a1a1a", fontSize: "18px", fontWeight: 700 }}>Free Plan</div>
                <div style={{ color: "#666666", fontSize: "13px", marginTop: "2px" }}>Up to 10 trades per month</div>
              </div>
              <div style={{ color: "#1a1a1a", fontSize: "18px", fontWeight: 700 }}>$0 / month</div>
            </div>

            <div style={{ borderTop: "1px solid #e8ede8", margin: "16px 0 0 0" }} />

            <div
              style={{
                background: "#f0f7ed",
                border: "1px solid #c8e6b8",
                borderRadius: "10px",
                padding: "20px",
                marginTop: "16px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <div>
                  <div style={{ color: "#1a1a1a", fontSize: "16px", fontWeight: 700 }}>Upgrade to Pro</div>
                  <div style={{ color: "#666666", fontSize: "13px", marginTop: "2px" }}>
                    Unlimited trades · AI Coach · Broker sync
                  </div>
                </div>
                <div style={{ color: "#5a8a3c", fontSize: "20px", fontWeight: 800 }}>$29 / month</div>
              </div>

              <button
                type="button"
                onClick={() => window.alert("Payment coming soon! Contact us to upgrade.")}
                style={{
                  background: "#5a8a3c",
                  color: "#ffffff",
                  width: "100%",
                  padding: "12px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "15px",
                  fontWeight: 600,
                  marginTop: "16px",
                }}
              >
                Upgrade Now
              </button>
            </div>
          </section>

          <section
            style={{
              background: "#ffffff",
              border: "1px solid #fde8e8",
              borderRadius: "12px",
              padding: "24px",
            }}
          >
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "4px" }}>
              <AlertTriangle size={18} color="#c0392b" />
              <h2 style={{ margin: 0, color: "#c0392b", fontSize: "16px", fontWeight: 700 }}>Danger Zone</h2>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                padding: "16px 0",
                borderBottom: "1px solid #fde8e8",
              }}
            >
              <div>
                <div style={{ color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>Clear All Trades</div>
                <div style={{ color: "#999999", fontSize: "13px", marginTop: "2px" }}>
                  Permanently delete all your trade history
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleClearTrades()}
                disabled={clearingTrades}
                style={{
                  background: "#ffffff",
                  border: "1px solid #c0392b",
                  color: "#c0392b",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  cursor: clearingTrades ? "not-allowed" : "pointer",
                  fontSize: "13px",
                  opacity: clearingTrades ? 0.7 : 1,
                }}
              >
                {clearingTrades ? "Clearing..." : "Clear Trades"}
              </button>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                padding: "16px 0",
              }}
            >
              <div>
                <div style={{ color: "#1a1a1a", fontSize: "14px", fontWeight: 600 }}>Delete Account</div>
                <div style={{ color: "#999999", fontSize: "13px", marginTop: "2px" }}>
                  Permanently delete your account and all data
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  window.alert("Please contact support@trademind.com to delete your account.")
                }
                style={{
                  background: "#c0392b",
                  color: "#ffffff",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "13px",
                }}
              >
                Delete Account
              </button>
            </div>

            {dangerMessage && <p style={{ margin: 0, color: "#4a9e2f", fontSize: "13px" }}>{dangerMessage}</p>}
            {dangerError && <p style={{ margin: "6px 0 0 0", color: "#c0392b", fontSize: "13px" }}>{dangerError}</p>}
          </section>
        </div>
      </main>
    </div>
  );
}
