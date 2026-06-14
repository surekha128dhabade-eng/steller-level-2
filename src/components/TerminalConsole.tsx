import React, { useEffect, useRef } from "react";
import { Terminal, Trash2 } from "lucide-react";

export interface LogItem {
  timestamp: string;
  type: "info" | "success" | "error" | "warning" | "event";
  message: string;
}

interface TerminalConsoleProps {
  logs: LogItem[];
  onClear: () => void;
}

export const TerminalConsole: React.FC<TerminalConsoleProps> = ({ logs, onClear }) => {
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  // Auto scroll to bottom of logs
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const getLogStyle = (type: LogItem["type"]) => {
    switch (type) {
      case "success":
        return { color: "var(--success)" };
      case "error":
        return { color: "var(--error)", fontWeight: 600 };
      case "warning":
        return { color: "var(--warning)" };
      case "event":
        return { color: "var(--cyan)", textShadow: "0 0 8px rgba(0, 242, 254, 0.4)" };
      default:
        return { color: "var(--text-main)" };
    }
  };

  return (
    <div
      className="glass-panel"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        height: "280px",
        padding: "16px 20px",
        marginTop: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Terminal size={18} style={{ color: "var(--cyan)" }} />
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Stellar Core Operations Log</h2>
        </div>
        <button
          onClick={onClear}
          className="btn-action"
          title="Clear Logs"
          disabled={logs.length === 0}
          style={{ opacity: logs.length === 0 ? 0.4 : 1 }}
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          fontFamily: "var(--font-mono)",
          fontSize: "0.85rem",
          textAlign: "left",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          padding: "10px",
          backgroundColor: "rgba(5, 7, 18, 0.8)",
          borderRadius: "8px",
          border: "1px solid var(--border-light)",
        }}
      >
        {logs.length === 0 ? (
          <div style={{ color: "var(--text-dim)", fontStyle: "italic", textAlign: "center", marginTop: "50px" }}>
            No transaction, wallet, or contract event activity logged yet.
          </div>
        ) : (
          logs.map((log, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                lineHeight: "1.4",
              }}
            >
              <span style={{ color: "var(--text-dim)", userSelect: "none" }}>[{log.timestamp}]</span>
              <span style={getLogStyle(log.type)}>
                {log.type === "success" && "✔ "}
                {log.type === "error" && "✖ "}
                {log.type === "warning" && "⚠ "}
                {log.type === "event" && "✦ [EVENT] "}
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={terminalEndRef} />
      </div>
    </div>
  );
};
