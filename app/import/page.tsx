"use client";

import Link from "next/link";
import { DragEvent, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Upload, UploadCloud } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";

type ImportResult = {
  success: boolean;
  imported: number;
  skipped: number;
  errors: string[];
};

type ImportLog = {
  id: string;
  filename: string;
  broker_type: string;
  trades_imported: number;
  trades_skipped: number;
  status: "processing" | "completed" | "failed";
  error_message?: string | null;
  created_at: string;
};

export default function ImportPage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadHovered, setIsUploadHovered] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logs, setLogs] = useState<ImportLog[]>([]);

  useEffect(() => {
    async function loadData() {
      setIsLoadingLogs(true);
      setErrorMessage(null);
      try {
        const [{ data: authData }, logsResponse] = await Promise.all([
          supabase.auth.getUser(),
          fetch("/api/import"),
        ]);
        setUserEmail(authData.user?.email ?? null);

        if (!logsResponse.ok) {
          throw new Error("Failed to load import logs.");
        }

        const payload = (await logsResponse.json()) as ImportLog[] | { error: string };
        if (!Array.isArray(payload)) {
          throw new Error(payload.error || "Failed to load import logs.");
        }

        setLogs(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load import page data.";
        setErrorMessage(message);
      } finally {
        setIsLoadingLogs(false);
      }
    }

    void loadData();
  }, []);

  const acceptedTypesHint = useMemo(() => ".csv,.html,.htm", []);

  function handleFileSelect(file: File | null) {
    if (!file) return;
    setSelectedFile(file);
    setImportResult(null);
    setErrorMessage(null);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    handleFileSelect(file);
  }

  async function refreshLogs() {
    const response = await fetch("/api/import");
    if (!response.ok) return;
    const payload = (await response.json()) as ImportLog[] | { error: string };
    if (Array.isArray(payload)) {
      setLogs(payload);
    }
  }

  async function handleImport() {
    if (!selectedFile) return;
    setIsImporting(true);
    setErrorMessage(null);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/import", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as ImportResult | { error: string };

      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Import failed.");
      }

      setImportResult(payload);
      await refreshLogs();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Import failed.";
      setErrorMessage(message);
    } finally {
      setIsImporting(false);
    }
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
          <h1
            style={{
              color: "#1a1a1a",
              fontSize: "24px",
              fontWeight: 700,
              margin: 0,
            }}
          >
            Import Trades
          </h1>
          <p
            style={{
              color: "#666666",
              fontSize: "14px",
              marginTop: "4px",
              marginBottom: 0,
            }}
          >
            Upload your broker statement to import trades automatically
          </p>
        </header>

        <div
          style={{
            padding: "32px",
            maxWidth: "800px",
          }}
        >
        {errorMessage && (
          <div
            style={{
              marginBottom: "16px",
              border: "1px solid #f2c9c3",
              borderLeft: "4px solid #c0392b",
              borderRadius: "8px",
              background: "#fef0ee",
              color: "#c0392b",
              padding: "12px 14px",
              fontSize: "13px",
              fontWeight: 500,
            }}
          >
            {errorMessage}
          </div>
        )}

        <section style={{ marginBottom: "24px" }}>
          <label
            style={{
              background: "#ffffff",
              border: `2px dashed ${isDragging || isUploadHovered ? "#5a8a3c" : "#c8e6b8"}`,
              borderRadius: "16px",
              padding: "48px 32px",
              textAlign: "center",
              marginBottom: "24px",
              cursor: "pointer",
              transition: "all 0.2s",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              ...(isDragging || isUploadHovered ? { background: "#f0f7ed" } : {}),
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onMouseEnter={() => setIsUploadHovered(true)}
            onMouseLeave={() => setIsUploadHovered(false)}
          >
            <UploadCloud size={48} color="#5a8a3c" style={{ marginBottom: "16px" }} />
            <p
              style={{
                color: "#1a1a1a",
                fontSize: "16px",
                fontWeight: 600,
                margin: 0,
              }}
            >
              Drag your broker statement here, or click to browse
            </p>
            <p
              style={{
                color: "#999999",
                fontSize: "13px",
                marginTop: "8px",
                marginBottom: 0,
              }}
            >
              Accepted files: {acceptedTypesHint}
            </p>
            <input
              type="file"
              accept={acceptedTypesHint}
              style={{ display: "none" }}
              onChange={(event) => handleFileSelect(event.target.files?.[0] ?? null)}
            />
          </label>

          {selectedFile && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                background: "#f0f7ed",
                border: "1px solid #c8e6b8",
                color: "#5a8a3c",
                padding: "8px 16px",
                borderRadius: "20px",
                fontSize: "13px",
                fontWeight: 600,
                marginBottom: "8px",
              }}
            >
              {selectedFile.name}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={!selectedFile || isImporting}
            style={{
              marginTop: "16px",
              width: "100%",
              background: !selectedFile || isImporting ? "#a8b8a3" : "#5a8a3c",
              color: "white",
              border: "none",
              borderRadius: "10px",
              padding: "14px",
              fontSize: "15px",
              fontWeight: 600,
              cursor: !selectedFile || isImporting ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
            }}
          >
            {isImporting ? <Loader2 size={16} /> : <Upload size={16} />}
            {isImporting ? "Parsing and importing..." : "Import Trades"}
          </button>
        </section>

        {importResult && (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e8ede8",
              borderRadius: "12px",
              padding: "20px",
              marginBottom: "24px",
            }}
          >
            {importResult.success ? (
              <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                <CheckCircle2 size={20} color="#4a9e2f" style={{ marginTop: "2px" }} />
                <div>
                  <p style={{ margin: 0, color: "#4a9e2f", fontWeight: 700, fontSize: "15px" }}>
                    Successfully imported {importResult.imported} trades
                  </p>
                  {importResult.skipped > 0 && (
                    <p style={{ margin: "6px 0 0 0", fontSize: "13px", color: "#666666" }}>
                      {importResult.skipped} trades skipped (duplicates)
                    </p>
                  )}
                  {importResult.errors.length > 0 && (
                    <div style={{ marginTop: "10px", fontSize: "13px", color: "#c0392b" }}>
                      {importResult.errors.slice(0, 5).map((item) => (
                        <p key={item} style={{ margin: "0 0 4px 0" }}>
                          {item}
                        </p>
                      ))}
                    </div>
                  )}
                  <Link
                    href="/journal"
                    style={{
                      marginTop: "12px",
                      display: "inline-flex",
                      borderRadius: "8px",
                      border: "1px solid #e8ede8",
                      padding: "8px 12px",
                      fontSize: "13px",
                      color: "#1a1a1a",
                      textDecoration: "none",
                      fontWeight: 600,
                    }}
                  >
                    View Trades
                  </Link>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                <AlertCircle size={20} color="#c0392b" style={{ marginTop: "2px" }} />
                <p style={{ margin: 0, color: "#c0392b", fontWeight: 600 }}>Import failed.</p>
              </div>
            )}
          </section>
        )}

        <section style={{ marginBottom: "24px" }}>
          <p style={{ margin: 0, fontSize: "14px", color: "#1a1a1a", fontWeight: 600 }}>
            Currently supported: MT4 ✓ | TradingView ✓
          </p>
          <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#666666" }}>
            Coming soon: MT5, FTMO, TopStep
          </p>
        </section>

        <section
          style={{
            background: "#ffffff",
            border: "1px solid #e8ede8",
            borderRadius: "12px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              borderBottom: "1px solid #e8ede8",
              padding: "16px 20px",
            }}
          >
            <h2 style={{ margin: 0, color: "#1a1a1a", fontSize: "18px", fontWeight: 700 }}>Recent Imports</h2>
          </div>
          {isLoadingLogs ? (
            <div style={{ padding: "20px" }}>
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  style={{
                    height: "36px",
                    borderRadius: "8px",
                    background: "#f4f7f4",
                    marginBottom: index === 4 ? 0 : "10px",
                  }}
                />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div style={{ padding: "32px", textAlign: "center", color: "#999999", fontSize: "14px" }}>
              No imports yet
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Filename", "Broker", "Imported", "Skipped", "Date", "Status"].map((head) => (
                      <th
                        key={head}
                        style={{
                          padding: "10px 12px",
                          fontWeight: 600,
                          color: "#666666",
                          fontSize: "12px",
                          borderBottom: "1px solid #e8ede8",
                          textAlign: "left",
                          background: "#f8faf8",
                        }}
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#1a1a1a",
                          fontSize: "14px",
                        }}
                      >
                        {log.filename}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#666666",
                          fontSize: "13px",
                          textTransform: "uppercase",
                        }}
                      >
                        {log.broker_type}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#1a1a1a",
                          fontSize: "14px",
                          fontWeight: 600,
                        }}
                      >
                        {log.trades_imported}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#1a1a1a",
                          fontSize: "14px",
                          fontWeight: 600,
                        }}
                      >
                        {log.trades_skipped}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #f0f0f0",
                          color: "#666666",
                          fontSize: "14px",
                        }}
                      >
                        {new Date(log.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td style={{ padding: "12px", borderBottom: "1px solid #f0f0f0" }}>
                        <span
                          style={{
                            borderRadius: "999px",
                            padding: "4px 10px",
                            fontSize: "12px",
                            fontWeight: 600,
                            background:
                              log.status === "completed"
                                ? "#edf8e8"
                                : log.status === "failed"
                                  ? "#fef0ee"
                                  : "#f0f7ed",
                            color:
                              log.status === "completed"
                                ? "#4a9e2f"
                                : log.status === "failed"
                                  ? "#c0392b"
                                  : "#5a8a3c",
                          }}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        </div>
      </main>
    </div>
  );
}
