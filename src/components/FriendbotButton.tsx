import React, { useState } from "react";
import { Coins, Loader2 } from "lucide-react";
import { fundAccount, fetchXlmBalance } from "../utils/stellar";
import type { LogItem } from "./TerminalConsole";

interface FriendbotButtonProps {
  publicKey: string | null;
  isLoading: boolean;
  onFundingSuccess: (balance: string) => void;
  onLoadingState: (loading: boolean) => void;
  addLog: (message: string, type: LogItem["type"]) => void;
}

export const FriendbotButton: React.FC<FriendbotButtonProps> = ({
  publicKey,
  isLoading,
  onFundingSuccess,
  onLoadingState,
  addLog,
}) => {
  const [funding, setFunding] = useState(false);

  const handleFunding = async () => {
    if (!publicKey) return;
    setFunding(true);
    onLoadingState(true);
    addLog(`Requesting Friendbot testnet faucet for: ${publicKey.substring(0, 8)}...`, "info");
    
    try {
      await fundAccount(publicKey);
      addLog("Friendbot successfully processed funding request! Ledger validated.", "success");
      
      const newBal = await fetchXlmBalance(publicKey);
      onFundingSuccess(newBal);
      addLog(`Account balance increased. Current balance: ${newBal} XLM`, "success");
    } catch (error: any) {
      console.error(error);
      const errMsg = error.message || String(error);
      addLog(`Friendbot funding failed: ${errMsg}`, "error");
      alert("Friendbot faucet failed to process the request. The testnet server may be experiencing rate limits or issues.");
    } finally {
      setFunding(false);
      onLoadingState(false);
    }
  };

  return (
    <div 
      className="glass-panel" 
      style={{ 
        display: "flex", 
        flexDirection: "column", 
        gap: "12px", 
        textAlign: "left",
        borderImage: funding ? "linear-gradient(to right, var(--cyan), var(--purple)) 1" : "none"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <Coins size={20} style={{ color: "var(--cyan)" }} />
        <h2 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Testnet Faucet (Friendbot)</h2>
      </div>
      
      <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
        Request a standard distribution of 10,000 Testnet XLM to fund or activate your public Stellar address.
      </p>

      <button
        onClick={handleFunding}
        disabled={!publicKey || isLoading || funding}
        className="btn-primary"
        style={{
          width: "100%",
          background: "linear-gradient(135deg, var(--purple) 0%, var(--indigo) 100%)",
          boxShadow: "0 4px 15px rgba(138, 43, 226, 0.2)",
          color: "#fff"
        }}
      >
        {funding ? (
          <>
            <Loader2 size={16} style={{ animation: "spin 1.5s linear infinite" }} />
            Funding Account...
          </>
        ) : (
          "Fund Wallet with Friendbot"
        )}
      </button>
      
      {!publicKey && (
        <span style={{ fontSize: "0.75rem", color: "var(--text-dim)", textAlign: "center" }}>
          * Wallet must be connected to enable faucet request
        </span>
      )}
    </div>
  );
};
