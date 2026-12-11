"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";

export default function TradesPage() {
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserEmail(user?.email || "");
    }

    void loadUser();
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "#f8faf8", color: "#1a1a1a" }}>
      <Sidebar userEmail={userEmail} />
      <main
        style={{
          marginLeft: "240px",
          padding: "32px",
        }}
      >
        <h1 style={{ fontSize: "32px", fontWeight: 700, margin: 0 }}>Trades</h1>
        <p style={{ marginTop: "8px", color: "#666666", fontSize: "14px" }}>
          Trades view is coming soon. Use Journal to log and review trades for now.
        </p>
      </main>
    </div>
  );
}
