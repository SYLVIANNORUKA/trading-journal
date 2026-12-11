"use client";

import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  LayoutDashboard,
  BookOpen,
  Upload,
  Link2,
  BarChart2,
  ArrowLeftRight,
  HelpCircle,
  Settings,
} from "lucide-react";

type SidebarProps = {
  userEmail: string;
};

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Journal", icon: BookOpen, href: "/journal" },
  { label: "Import", icon: Upload, href: "/import" },
  { label: "Connections", icon: Link2, href: "/connections" },
  { label: "Analytics", icon: BarChart2, href: "/analytics" },
  { label: "Trades", icon: ArrowLeftRight, href: "/trades" },
  { label: "Help", icon: HelpCircle, href: "/help" },
  { label: "Settings", icon: Settings, href: "/settings" },
] as const;

export default function Sidebar({ userEmail }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  };

  return (
    <div
      style={{
        width: "240px",
        minHeight: "100vh",
        background: "#ffffff",
        borderRight: "1px solid #e8ede8",
        display: "flex",
        flexDirection: "column",
        position: "fixed",
        left: 0,
        top: 0,
        zIndex: 40,
      }}
    >
      <div
        style={{
          padding: "24px 20px",
          borderBottom: "1px solid #e8ede8",
          display: "flex",
          alignItems: "center",
          gap: "10px",
        }}
      >
        <img
          src="/logo.png"
          alt="TradeMind"
          style={{
            height: "30px",
            width: "30px",
            objectFit: "contain",
            flexShrink: 0,
            borderRadius: "6px",
          }}
        />
        <span
          style={{
            color: "#1a1a1a",
            fontWeight: 700,
            fontSize: "17px",
            letterSpacing: "-0.3px",
          }}
        >
          TradeMind
        </span>
      </div>

      <div
        style={{
          flex: 1,
          padding: "12px 10px",
          display: "flex",
          flexDirection: "column",
          gap: "2px",
        }}
      >
        {navItems.map(({ label, icon: Icon, href }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <a
              key={href}
              href={href}
              onClick={(event) => {
                event.preventDefault();
                void router.push(href);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 12px",
                borderRadius: "8px",
                textDecoration: "none",
                fontSize: "14px",
                fontWeight: isActive ? 600 : 400,
                color: isActive ? "#1a1a1a" : "#666666",
                background: isActive ? "rgba(90, 138, 60, 0.2)" : "transparent",
                borderLeft: isActive ? "3px solid #5a8a3c" : "3px solid transparent",
                transition: "all 0.15s ease",
              }}
            >
              <Icon size={16} />
              {label}
            </a>
          );
        })}
      </div>

      <div
        style={{
          padding: "16px 20px",
          borderTop: "1px solid #e8ede8",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "12px",
          }}
        >
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              background: "#5a8a3c",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontSize: "13px",
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {(userEmail || "?").charAt(0).toUpperCase()}
          </div>
          <span
            style={{
              color: "#666666",
              fontSize: "12px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {userEmail || "No email"}
          </span>
        </div>
        <button
          onClick={() => void handleSignOut()}
          style={{
            width: "100%",
            background: "transparent",
            border: "1px solid #e8ede8",
            color: "#666666",
            padding: "8px",
            borderRadius: "8px",
            cursor: "pointer",
            fontSize: "13px",
            fontWeight: 500,
          }}
        >
          Sign Out
        </button>
        <a
          href="/"
          style={{
            display: "block",
            textAlign: "center",
            color: "#7a9e7e",
            fontSize: "12px",
            textDecoration: "none",
            marginTop: "8px",
            padding: "6px",
            borderRadius: "6px",
            transition: "color 0.2s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "#f0f4f0";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "#7a9e7e";
          }}
        >
          ← Back to home
        </a>
      </div>
    </div>
  );
}
