import React from "react";
import { AlertTriangle } from "lucide-react";

interface NetworkAlertProps {
  walletConnected: boolean;
  isTestnet: boolean;
  onRefresh: () => void;
  walletType: string;
}

export const NetworkAlert: React.FC<NetworkAlertProps> = ({ walletConnected, isTestnet, onRefresh, walletType }) => {
  // If the wallet is not connected, or it's testnet, or it's not freighter (Albedo and Dev wallets are always set to Testnet in our actions), hide it.
  if (!walletConnected || isTestnet || walletType !== "freighter") return null;

  return (
    <div
      style={{
      display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        padding: "14px 20px",
        backgroundColor: "var(--warning-glow)",
        border: "1px solid var(--warning)",
        borderRadius: "12px",
        color: "var(--warning)",
        textAlign: "left",
        animation: "slideIn 0.3s ease-out",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <AlertTriangle size={20} className="pulse" />
        <div>
          <strong style={{ display: "block", fontSize: "0.95rem" }}>Freighter Wallet Network Warning</strong>
          <span style={{ fontSize: "0.85rem", opacity: 0.9 }}>
            Your Freighter wallet is currently configured for a network other than Testnet. 
            This application is built for the <strong>Stellar Testnet</strong>. Please open the Freighter extension settings, switch your network, and verify.
          </span>
        </div>
      </div>
      <button
        onClick={onRefresh}
        className="btn-secondary"
        style={{
          padding: "6px 12px",
          fontSize: "0.8rem",
          borderColor: "rgba(245, 158, 11, 0.4)",
          color: "var(--warning)",
          backgroundColor: "transparent",
        }}
      >
        Verify Network
      </button>
    </div>
  );
};
