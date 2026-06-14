import React, { useState } from "react";
import { Wallet, Copy, Check, RefreshCw, LogOut, ArrowRight } from "lucide-react";
import { 
  checkFreighterInstalled, 
  getFreighterWallet, 
  connectAlbedoWallet, 
  getDeveloperWallet, 
  fetchXlmBalance, 
  verifyFreighterTestnet,
  WalletType
} from "../utils/stellar";
import type { LogItem } from "./TerminalConsole";

interface WalletCardProps {
  publicKey: string | null;
  balance: string;
  isTestnet: boolean;
  isLoading: boolean;
  connectedWalletType: WalletType | null;
  onWalletConnected: (key: string, bal: string, isTest: boolean, type: WalletType) => void;
  onWalletDisconnected: () => void;
  onBalanceUpdated: (bal: string) => void;
  onLoadingState: (loading: boolean) => void;
  addLog: (message: string, type: LogItem["type"]) => void;
}

export const WalletCard: React.FC<WalletCardProps> = ({
  publicKey,
  balance,
  isTestnet,
  isLoading,
  connectedWalletType,
  onWalletConnected,
  onWalletDisconnected,
  onBalanceUpdated,
  onLoadingState,
  addLog,
}) => {
  const [copied, setCopied] = useState(false);
  const [connectingType, setConnectingType] = useState<WalletType | null>(null);

  const connectWallet = async (type: WalletType) => {
    setConnectingType(type);
    addLog(`Initiating connection request for ${type.toUpperCase()} wallet...`, "info");
    
    try {
      let address = "";
      let testnetVerified = true;

      if (type === "freighter") {
        const hasStellarGlobal = typeof window !== "undefined" && !!(window as any).stellar;
        const apiInstalled = await checkFreighterInstalled();
        const installed = apiInstalled || hasStellarGlobal;

        if (!installed) {
          addLog("Freighter extension not detected in this browser.", "error");
          alert("Freighter browser extension was not found. Please install Freighter to connect.");
          setConnectingType(null);
          return;
        }

        address = await getFreighterWallet();
        testnetVerified = await verifyFreighterTestnet();
      } else if (type === "albedo") {
        address = await connectAlbedoWallet();
        testnetVerified = true; // Albedo transactions are targeted via intentions, default network set in call
      } else if (type === "developer") {
        const devKeypair = getDeveloperWallet();
        address = devKeypair.publicKey();
        testnetVerified = true;
      }

      addLog(`Wallet connection authorized: ${address.substring(0, 8)}...${address.substring(48)} (${type})`, "success");
      
      if (type === "freighter") {
        addLog(`Network verification status: ${testnetVerified ? "TESTNET" : "OTHER"}`, testnetVerified ? "success" : "warning");
      }

      onLoadingState(true);
      const walletBalance = await fetchXlmBalance(address);
      onLoadingState(false);

      onWalletConnected(address, walletBalance, testnetVerified, type);
      addLog(`Wallet Balance loaded: ${walletBalance} XLM`, "success");
    } catch (error: any) {
      console.error(error);
      const errMsg = error.message || String(error);
      addLog(`Connection failed for ${type}: ${errMsg}`, "error");
    } finally {
      setConnectingType(null);
    }
  };

  const handleRefreshBalance = async () => {
    if (!publicKey || !connectedWalletType) return;
    onLoadingState(true);
    addLog(`Refreshing XLM balance from Horizon network for ${publicKey.substring(0, 8)}...`, "info");
    try {
      const walletBalance = await fetchXlmBalance(publicKey);
      let testnetVerified = true;
      
      if (connectedWalletType === "freighter") {
        testnetVerified = await verifyFreighterTestnet();
      }
      
      onBalanceUpdated(walletBalance);
      // Keep connection fresh
      onWalletConnected(publicKey, walletBalance, testnetVerified, connectedWalletType);
      addLog(`Balance updated: ${walletBalance} XLM`, "success");
    } catch (error: any) {
      addLog("Failed to refresh balance: " + (error.message || String(error)), "error");
    } finally {
      onLoadingState(false);
    }
  };

  const handleCopy = () => {
    if (!publicKey) return;
    navigator.clipboard.writeText(publicKey);
    setCopied(true);
    addLog("Address copied to clipboard.", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDisconnect = () => {
    addLog(`Wallet connection (${connectedWalletType}) terminated by user.`, "warning");
    onWalletDisconnected();
  };

  const truncateKey = (key: string) => {
    return `${key.slice(0, 8)}...${key.slice(-8)}`;
  };

  return (
    <div className="glass-panel" style={{ flex: 1, display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Wallet size={24} style={{ color: "var(--cyan)" }} />
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Stellar Core Wallet</h2>
        </div>
        {publicKey ? (
          <span className={`badge ${isTestnet ? "badge-success" : "badge-warning"}`}>
            {isTestnet ? `${connectedWalletType} testnet` : "Wrong Network"}
          </span>
        ) : (
          <span className="badge badge-error">Disconnected</span>
        )}
      </div>

      {publicKey ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", textAlign: "left" }}>
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>Active Wallet Keypair ({connectedWalletType})</span>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <div className="code-box" style={{ flex: 1, fontSize: "0.85rem", overflow: "hidden", textOverflow: "ellipsis" }}>
                {truncateKey(publicKey)}
              </div>
              <button className="btn-action" onClick={handleCopy} title="Copy Address">
                {copied ? <Check size={16} style={{ color: "var(--success)" }} /> : <Copy size={16} />}
              </button>
              <button className="btn-action" onClick={handleDisconnect} title="Disconnect Wallet" style={{ color: "var(--error)" }}>
                <LogOut size={16} />
              </button>
            </div>
          </div>

          <div
            className="glass-card"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "auto",
              padding: "16px",
              background: "rgba(0, 242, 254, 0.02)",
              borderColor: "var(--border-glow)",
            }}
          >
            <div style={{ textAlign: "left" }}>
              <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>Available Balance</span>
              <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "#fff", display: "flex", alignItems: "baseline", gap: "6px" }}>
                <span>{balance.split(" ")[0]}</span>
                <span style={{ fontSize: "1rem", color: "var(--cyan)" }}>XLM</span>
              </div>
              {balance.includes("Unfunded") && (
                <span style={{ fontSize: "0.75rem", color: "var(--error)", display: "block" }}>
                  Account unfunded. Fund it with Friendbot to activate.
                </span>
              )}
            </div>
            <button
              className="btn-action"
              onClick={handleRefreshBalance}
              disabled={isLoading}
              title="Refresh Balance"
              style={{ width: "40px", height: "40px" }}
            >
              <RefreshCw size={18} className={isLoading ? "pulse" : ""} style={{ animation: isLoading ? "spin 1.5s linear infinite" : "none" }} />
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>
          <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", textAlign: "left" }}>
            Select a Stellar wallet option to establish a secure connection:
          </p>

          <div className="wallet-select-grid">
            {/* Freighter Option */}
            <button 
              className={`wallet-option-btn ${connectingType === "freighter" ? "active" : ""}`}
              onClick={() => connectWallet("freighter")}
              disabled={connectingType !== null}
            >
              <div className="wallet-option-info">
                <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "var(--cyan)", boxShadow: "var(--glow-cyan)" }} />
                <div>
                  <div className="wallet-option-title">Freighter Wallet</div>
                  <div className="wallet-option-desc">Official extension (requires install)</div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>

            {/* Albedo Option */}
            <button 
              className={`wallet-option-btn ${connectingType === "albedo" ? "active" : ""}`}
              onClick={() => connectWallet("albedo")}
              disabled={connectingType !== null}
            >
              <div className="wallet-option-info">
                <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "var(--purple)", boxShadow: "var(--glow-purple)" }} />
                <div>
                  <div className="wallet-option-title">Albedo Wallet</div>
                  <div className="wallet-option-desc">Extension-free (web/iframe based)</div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>

            {/* Developer Option */}
            <button 
              className={`wallet-option-btn ${connectingType === "developer" ? "active" : ""}`}
              onClick={() => connectWallet("developer")}
              disabled={connectingType !== null}
            >
              <div className="wallet-option-info">
                <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "var(--success)", boxShadow: "0 0 10px rgba(16, 185, 129, 0.35)" }} />
                <div>
                  <div className="wallet-option-title">Developer Account</div>
                  <div className="wallet-option-desc">Mock wallet for fast sandbox testing</div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
