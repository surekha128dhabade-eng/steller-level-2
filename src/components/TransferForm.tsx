import React, { useState } from "react";
import { Send, CheckCircle2, XCircle, ArrowRight, Loader2, ExternalLink } from "lucide-react";
import { sendPaymentTx, handleTransactionError, WalletType } from "../utils/stellar";
import type { LogItem } from "./TerminalConsole";

interface TransferFormProps {
  walletConnected: boolean;
  walletPublicKey: string | null;
  walletType: WalletType | null;
  walletBalance: string;
  onPaymentSuccess: () => void;
  addLog: (message: string, type: LogItem["type"]) => void;
}

export const TransferForm: React.FC<TransferFormProps> = ({
  walletConnected,
  walletPublicKey,
  walletType,
  walletBalance,
  onPaymentSuccess,
  addLog,
}) => {
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [txHash, setTxHash] = useState("");
  const [errorType, setErrorType] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  
  // Real-time steps state
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    "Simulating transaction & fetching fee...",
    "Building transaction XDR...",
    "Awaiting wallet signature...",
    "Submitting transaction to Horizon Testnet..."
  ];

  const validateForm = (): string | null => {
    const stellarAddressRegex = /^G[A-D2-7][A-Z2-7]{54}$/;
    if (!destination.trim()) {
      return "Destination public address is required.";
    }
    if (!stellarAddressRegex.test(destination.trim())) {
      return "Invalid Stellar address format. Address must start with 'G' and be 56 characters.";
    }
    if (destination.trim() === walletPublicKey) {
      return "Destination address cannot be your own wallet address.";
    }
    if (!amount.trim()) {
      return "Amount is required.";
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return "Amount must be a positive number.";
    }

    const currentBalanceVal = parseFloat(walletBalance.split(" ")[0]);
    if (isNaN(currentBalanceVal) || walletBalance.includes("Unfunded")) {
      return "Cannot send transaction with a zero or unfunded balance.";
    }
    if (numAmount >= currentBalanceVal) {
      return `Insufficient funds. Your balance is ${currentBalanceVal} XLM. Remember to leave about 1 XLM to cover network fees.`;
    }

    return null;
  };

  const handleSendPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletPublicKey || !walletType) return;

    const validationError = validateForm();
    if (validationError) {
      setErrorType("Validation Error");
      setErrorMsg(validationError);
      setStatus("error");
      addLog("Transaction validation failed: " + validationError, "warning");
      return;
    }

    setStatus("sending");
    setErrorMsg("");
    setErrorType("");
    setTxHash("");
    setActiveStep(1);
    
    addLog(`Initiating payment of ${amount} XLM to ${destination.substring(0, 8)}...`, "info");

    try {
      const hash = await sendPaymentTx(
        walletPublicKey,
        walletType,
        destination.trim(),
        amount.trim(),
        (step, label) => {
          setActiveStep(step);
          addLog(label, "info");
        }
      );
      
      setTxHash(hash);
      setStatus("success");
      setActiveStep(5);
      addLog(`Payment transaction confirmed! Hash: ${hash}`, "success");
      
      onPaymentSuccess(); // Refresh balance
      
      // Clear inputs
      setDestination("");
      setAmount("");
    } catch (error: any) {
      console.error(error);
      const classified = handleTransactionError(error);
      setErrorType(classified.type);
      setErrorMsg(classified.message);
      setStatus("error");
      addLog(`Payment transaction failed [${classified.type}]: ${classified.message}`, "error");
    }
  };

  const resetState = () => {
    setStatus("idle");
    setErrorMsg("");
    setErrorType("");
    setTxHash("");
    setActiveStep(0);
  };

  return (
    <div className="glass-panel" style={{ flex: 1, display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <Send size={22} style={{ color: "var(--cyan)" }} />
        <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Astral Assets Transfer</h2>
      </div>

      {!walletConnected ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            color: "var(--text-dim)",
            fontSize: "0.95rem",
            padding: "60px 0",
            border: "1px dashed var(--border-light)",
            borderRadius: "12px",
            background: "rgba(5, 7, 18, 0.2)"
          }}
        >
          Connect a wallet to enable asset transfers.
        </div>
      ) : (
        <form onSubmit={handleSendPayment} style={{ display: "flex", flexDirection: "column", gap: "14px", flex: 1 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="destination">
              <span>Recipient Public Key</span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>Starts with 'G'</span>
            </label>
            <input
              type="text"
              id="destination"
              className="form-input"
              placeholder="e.g. GABR...PXQR"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              disabled={status === "sending"}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="amount">
              <span>Amount (XLM)</span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>
                Max: {walletBalance.split(" ")[0]} XLM
              </span>
            </label>
            <input
              type="number"
              step="any"
              id="amount"
              className="form-input"
              placeholder="e.g. 10.0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={status === "sending"}
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            style={{ width: "100%", marginTop: "auto" }}
            disabled={status === "sending"}
          >
            {status === "sending" ? (
              <>
                <Loader2 size={18} style={{ animation: "spin 1.5s linear infinite" }} />
                Executing Payment...
              </>
            ) : (
              <>
                Send XLM <ArrowRight size={16} />
              </>
            )}
          </button>

          {/* Real-time steps visualizer */}
          {status === "sending" && (
            <div className="tx-steps">
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "4px", fontWeight: 600 }}>
                Transaction Progress:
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
            <div className="toast-msg" style={{ backgroundColor: "var(--success-glow)", border: "1px solid var(--success)", color: "var(--success)" }}>
              <CheckCircle2 size={24} style={{ flexShrink: 0, marginTop: "2px" }} />
              <div style={{ textAlign: "left" }}>
                <strong style={{ display: "block" }}>Transaction Confirmed!</strong>
                <span style={{ fontSize: "0.8rem", display: "block", marginTop: "2px" }}>
                  The transfer completed successfully.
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
            <div className="toast-msg" style={{ backgroundColor: "var(--error-glow)", border: "1px solid var(--error)", color: "var(--error)" }}>
              <XCircle size={24} style={{ flexShrink: 0, marginTop: "2px" }} />
              <div style={{ textAlign: "left" }}>
                <strong style={{ display: "block" }}>{errorType || "Transfer Failed"}</strong>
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
        </form>
      )}
    </div>
  );
};
