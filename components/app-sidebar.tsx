"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  BarChart2,
  BookOpen,
  HelpCircle,
  LayoutDashboard,
  Link2,
  Settings,
  Upload,
} from "lucide-react";

type AppSidebarProps = {
  userEmail: string | null;
  onSignOut: () => void | Promise<void>;
  isSigningOut: boolean;
};

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/journal", label: "Journal", icon: BookOpen },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/connections", label: "Connections", icon: Link2 },
  { href: "/analytics", label: "Analytics", icon: BarChart2 },
  { href: "/trades", label: "Trades", icon: ArrowLeftRight },
  { href: "/help", label: "Help", icon: HelpCircle },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppSidebar({ userEmail, onSignOut, isSigningOut }: AppSidebarProps) {
  const pathname = usePathname();
  const [isSignOutHovered, setIsSignOutHovered] = useState(false);

  return (
    <aside
      style={{
        width: "260px",
        minHeight: "100vh",
        background: "#0d1f0f",
        borderRight: "1px solid #1e3d21",
        display: "flex",
        flexDirection: "column",
        position: "fixed",
        left: 0,
        top: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "20px 20px 16px",
          borderBottom: "1px solid #1e3d21",
          gap: "10px",
        }}
      >
        <img
          src="/logo.png"
          alt="TradeMind"
          style={{
            height: "28px",
            width: "28px",
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
        <span
          style={{
            color: "#f0f4f0",
            fontWeight: 700,
            fontSize: "18px",
          }}
        >
          TradeMind
        </span>
      </div>

      <nav
        style={{
          flex: 1,
          padding: "16px 12px",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "10px 12px",
                borderRadius: "8px",
                textDecoration: "none",
                fontSize: "14px",
                fontWeight: 500,
                color: isActive ? "#f0f4f0" : "#7a9e7e",
                background: isActive ? "rgba(90,138,60,0.15)" : "transparent",
                borderLeft: isActive ? "3px solid #5a8a3c" : "3px solid transparent",
              }}
            >
              <Icon style={{ width: "16px", height: "16px", flexShrink: 0 }} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div
        style={{
          padding: "16px 20px",
          borderTop: "1px solid #1e3d21",
        }}
      >
        <p
          style={{
            color: "#7a9e7e",
            fontSize: "12px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {userEmail ?? "Loading user..."}
        </p>
        <button
          type="button"
          onClick={onSignOut}
          disabled={isSigningOut}
          onMouseEnter={() => setIsSignOutHovered(true)}
          onMouseLeave={() => setIsSignOutHovered(false)}
          style={{
            width: "100%",
            background: "transparent",
            border: "1px solid #1e3d21",
            color: isSignOutHovered ? "#c0392b" : "#7a9e7e",
            padding: "8px",
            borderRadius: "8px",
            cursor: isSigningOut ? "not-allowed" : "pointer",
            marginTop: "8px",
            opacity: isSigningOut ? 0.6 : 1,
            fontSize: "14px",
          }}
        >
          {isSigningOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </aside>
  );
}
