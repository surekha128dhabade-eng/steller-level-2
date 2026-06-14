import React, { useState, useEffect } from "react";
import { Cpu, RefreshCw, PlusCircle, CheckCircle2, XCircle, ExternalLink, Loader2, Copy, Check } from "lucide-react";
import { 
  CONTRACT_ID, 
  simulateContractCall, 
  invokeContractCall, 
  handleTransactionError,
  WalletType 
} from "../utils/stellar";
import type { LogItem } from "./TerminalConsole";

interface ContractCardProps {
  walletConnected: boolean;
  walletPublicKey: string | null;
  walletType: WalletType | null;
  isLoading: boolean;
  addLog: (message: string, type: LogItem["type"]) => void;
  onContractSuccess: () => void;
}

export const ContractCard: React.FC<ContractCardProps> = ({
  walletConnected,
  walletPublicKey,
  walletType,
  isLoading,
  addLog,
  onContractSuccess
}) => {
  const [count, setCount] = useState<number | null>(null);
  const [readingCount, setReadingCount] = useState(false);
  const [executingTx, setExecutingTx] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const [status, setStatus] = useState<"idle" | "running" | "success" | "error">("idle");
  const [txHash, setTxHash] = useState("");
  const [errorType, setErrorType] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  
  // Real-time steps state
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    "Simulating contract call via Soroban RPC...",
    "Requesting authorization & wallet signature...",
    "Submitting contract transaction to Soroban RPC...",
    "Waiting for transaction to finalise on ledger..."
  ];

  // Fetch count on connect/mount
  useEffect(() => {
    if (walletPublicKey) {
      fetchCountSilent();
    } else {
      setCount(null);
    }
  }, [walletPublicKey]);

  const fetchCountSilent = async () => {
    if (!walletPublicKey) return;
    try {
      const currentCount = await simulateContractCall(walletPublicKey, "get_count", []);
      setCount(typeof currentCount === "number" ? currentCount : Number(currentCount || 0));
    } catch {
      // ignore silent fetch failures
    }
  };

  const handleFetchCount = async () => {
    if (!walletPublicKey) return;
    setReadingCount(true);
    addLog("Simulating read-only contract query: `get_count`...", "info");
    
    try {
      const currentCount = await simulateContractCall(walletPublicKey, "get_count", []);
      const countVal = typeof currentCount === "number" ? currentCount : Number(currentCount || 0);
      setCount(countVal);
      addLog(`Query successful: Current Contract Counter = ${countVal}`, "success");
    } catch (error: any) {
      console.error(error);
      const errMsg = error.message || String(error);
      addLog(`Contract query failed: ${errMsg}`, "error");
      alert("Failed to query smart contract. Ensure the network is connected.");
    } finally {
      setReadingCount(false);
    }
  };

  const handleIncrement = async () => {
    if (!walletPublicKey || !walletType) return;
    setExecutingTx(true);
    setStatus("running");
    setErrorMsg("");
    setErrorType("");
    setTxHash("");
    setActiveStep(1);
    
    addLog("Preparing contract transaction: `increment`...", "info");

    try {
      const hash = await invokeContractCall(
        walletPublicKey,
        walletType,
        "increment",
        [],
        (step, label) => {
          setActiveStep(step);
          addLog(label, "info");
        }
      );

      setTxHash(hash);
      setStatus("success");
      setActiveStep(5);
      addLog(`Contract execution confirmed on ledger! Transaction hash: ${hash}`, "success");
      
      // Reload count and notify parent
      await fetchCountSilent();
      onContractSuccess(); // updates user balance
    } catch (error: any) {
      console.error(error);
      const classified = handleTransactionError(error);
      setErrorType(classified.type);
      setErrorMsg(classified.message);
      setStatus("error");
      addLog(`Contract invocation failed [${classified.type}]: ${classified.message}`, "error");
    } finally {
      setExecutingTx(false);
    }
  };

  const handleCopyContract = () => {
    navigator.clipboard.writeText(CONTRACT_ID);
    setCopied(true);
    addLog("Contract ID copied to clipboard.", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  const resetState = () => {
    setStatus("idle");
    setErrorMsg("");
    setErrorType("");
    setTxHash("");
    setActiveStep(0);
  };

  const truncateId = (id: string) => {
    return `${id.slice(0, 8)}...${id.slice(-8)}`;
  };

  return (
    <div className="glass-panel" style={{ flex: 1, display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Cpu size={22} style={{ color: "var(--cyan)" }} />
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Soroban Smart Contract</h2>
        </div>
        <span className="badge badge-info">Soroban Active</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, textAlign: "left" }}>
        {/* Contract Address display */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>Deployed Contract Address</span>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <div className="code-box" style={{ flex: 1, fontSize: "0.82rem", overflow: "hidden", textOverflow: "ellipsis" }}>
              {truncateId(CONTRACT_ID)}
            </div>
            <button className="btn-action" onClick={handleCopyContract} title="Copy Address">
              {copied ? <Check size={16} style={{ color: "var(--success)" }} /> : <Copy size={16} />}
            </button>
          </div>
        </div>

        {/* Active counter value display */}
        <div 
          className="glass-card"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px",
            background: "rgba(138, 43, 226, 0.02)",
            borderColor: "var(--border-purple-glow)",
          }}
        >
          <div>
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500 }}>Current Counter Value</span>
            <div style={{ fontSize: "2.2rem", fontWeight: 800, color: "#fff", display: "flex", alignItems: "baseline", gap: "6px", marginTop: "4px" }}>
              <span>{count !== null ? count : "—"}</span>
              <span style={{ fontSize: "0.95rem", color: "var(--purple)", fontWeight: 600 }}>COUNT</span>
            </div>
          </div>
          <button
            className="btn-action"
            onClick={handleFetchCount}
            disabled={!walletConnected || readingCount || executingTx || isLoading}
            title="Read Counter State"
            style={{ width: "42px", height: "42px" }}
          >
            <RefreshCw size={18} className={readingCount ? "pulse" : ""} style={{ animation: readingCount ? "spin 1.5s linear infinite" : "none" }} />
          </button>
        </div>

        {!walletConnected ? (
          <div style={{ fontSize: "0.85rem", color: "var(--text-dim)", textAlign: "center", marginTop: "auto", padding: "10px 0" }}>
            * Connect your wallet to enable contract actions
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "auto" }}>
            <button
              onClick={handleIncrement}
              disabled={executingTx || isLoading}
              className="btn-primary"
              style={{
                width: "100%",
                background: "linear-gradient(135deg, var(--blue) 0%, var(--purple) 100%)",
                boxShadow: "0 4px 15px rgba(79, 172, 254, 0.15)",
                color: "#fff"
              }}
            >
              {executingTx ? (
                <>
                  <Loader2 size={16} style={{ animation: "spin 1.5s linear infinite" }} />
                  Calling Contract...
                </>
              ) : (
                <>
                  <PlusCircle size={16} /> Increment Contract Counter
                </>
              )}
            </button>
          </div>
        )}

        {/* Real-time steps visualizer */}
        {status === "running" && (
          <div className="tx-steps" style={{ marginTop: "10px" }}>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "4px", fontWeight: 600 }}>
              Soroban Execution Steps:
            </div>
            {steps.map((stepMsg, idx) => {
              const stepNum = idx + 1;
              let stepClass = "tx-step";
              if (activeStep === stepNum) stepClass += " active";
              if (activeStep > stepNum) stepClass += " completed";

              return (
                <div key={idx} className={stepClass}>
                  <div className="tx-step-dot">{activeStep > stepNum ? "✓" : stepNum}</div>
                  <span>{stepMsg}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Feedback states */}
        {status === "success" && (
          <div className="toast-msg" style={{ backgroundColor: "var(--success-glow)", border: "1px solid var(--success)", color: "var(--success)", marginTop: "10px" }}>
            <CheckCircle2 size={24} style={{ flexShrink: 0, marginTop: "2px" }} />
            <div style={{ textAlign: "left" }}>
              <strong style={{ display: "block" }}>Contract Invoked!</strong>
              <span style={{ fontSize: "0.8rem", display: "block", marginTop: "2px" }}>
                The increment function executed successfully.
              </span>
              <span style={{ fontSize: "0.75rem", wordBreak: "break-all", opacity: 0.85, display: "block", marginTop: "2px" }}>
                Hash: {txHash}
              </span>
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  color: "var(--cyan)",
                  fontSize: "0.8rem",
                  marginTop: "8px",
                  textDecoration: "none",
                  fontWeight: 600,
                }}
              >
                View on StellarExpert <ExternalLink size={12} />
              </a>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="toast-msg" style={{ backgroundColor: "var(--error-glow)", border: "1px solid var(--error)", color: "var(--error)", marginTop: "10px" }}>
            <XCircle size={24} style={{ flexShrink: 0, marginTop: "2px" }} />
            <div style={{ textAlign: "left" }}>
              <strong style={{ display: "block" }}>{errorType || "Invocation Failed"}</strong>
              <span style={{ fontSize: "0.8rem", display: "block", marginTop: "2px" }}>{errorMsg}</span>
              <button
                type="button"
                onClick={resetState}
                style={{
                  display: "block",
                  background: "none",
                  border: "none",
                  color: "var(--text-main)",
                  textDecoration: "underline",
                  fontSize: "0.8rem",
                  marginTop: "8px",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Clear Error
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
