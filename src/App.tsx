import { useState, useEffect, useRef } from "react";
import { StarfieldBackground } from "./components/StarfieldBackground";
import { NetworkAlert } from "./components/NetworkAlert";
import { WalletCard } from "./components/WalletCard";
import { TransferForm } from "./components/TransferForm";
import { FriendbotButton } from "./components/FriendbotButton";
import { ContractCard } from "./components/ContractCard";
import { TerminalConsole } from "./components/TerminalConsole";
import type { LogItem } from "./components/TerminalConsole";
import { 
  checkFreighterInstalled, 
  getFreighterWallet, 
  fetchXlmBalance, 
  verifyFreighterTestnet,
  fetchContractEvents,
  WalletType
} from "./utils/stellar";
import { Compass, Globe, ShieldCheck, Heart } from "lucide-react";
import "./App.css";

function App() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [balance, setBalance] = useState<string>("0.0000000");
  const [isTestnet, setIsTestnet] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [connectedWalletType, setConnectedWalletType] = useState<WalletType | null>(null);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [horizonStatus, setHorizonStatus] = useState<"checking" | "online" | "offline">("checking");

  // Keep track of event IDs to prevent duplicate logs in the terminal
  const seenEventIdsRef = useRef<Set<string>>(new Set());

  // Helper to add a timestamped log message
  const addLog = (message: string, type: LogItem["type"]) => {
    const now = new Date();
    const timestamp = now.toTimeString().split(" ")[0]; // "HH:MM:SS"
    setLogs((prevLogs) => [...prevLogs, { timestamp, type, message }]);
  };

  // Check Horizon Testnet API status on mount
  useEffect(() => {
    const checkHorizon = async () => {
      try {
        const res = await fetch("https://horizon-testnet.stellar.org/");
        if (res.ok) {
          setHorizonStatus("online");
        } else {
          setHorizonStatus("offline");
        }
      } catch {
        setHorizonStatus("offline");
      }
    };
    checkHorizon();
  }, []);

  // Proactive check on mount for Freighter status
  useEffect(() => {
    const initWalletCheck = async () => {
      addLog("Initializing Stellar Orbit console...", "info");
      
      const installed = await checkFreighterInstalled();
      if (installed) {
        addLog("Freighter wallet extension detected.", "info");
        
        // Auto-connect attempt for existing freighter sessions
        try {
          const address = await getFreighterWallet();
          if (address) {
            addLog("Active Freighter session detected. Auto-connecting...", "info");
            const testnetVerified = await verifyFreighterTestnet();
            setIsLoading(true);
            const xlmBal = await fetchXlmBalance(address);
            setIsLoading(false);
            
            setPublicKey(address);
            setBalance(xlmBal);
            setIsTestnet(testnetVerified);
            setConnectedWalletType("freighter");
            addLog(`Connected: ${address.substring(0, 8)}...${address.substring(48)} (Freighter)`, "success");
            addLog(`Balance: ${xlmBal} XLM`, "success");
          }
        } catch {
          addLog("No active Freighter session found. Select a wallet to establish connection.", "info");
        }
      } else {
        addLog("Freighter extension not found. You can use Albedo (web wallet) or a sandbox Developer Account.", "warning");
      }
    };

    initWalletCheck();
  }, []);

  // Real-time Event Listener Polling Loop
  useEffect(() => {
    if (!publicKey) {
      // Clear events set on disconnect
      seenEventIdsRef.current.clear();
      return;
    }

    const pollEvents = async () => {
      try {
        const events = await fetchContractEvents();
        let newEventLogged = false;

        events.forEach(event => {
          if (!seenEventIdsRef.current.has(event.id)) {
            seenEventIdsRef.current.add(event.id);
            // Print beautiful event stream log
            addLog(
              `Contract Event Emitted: Topics = [${event.topics.join(", ")}], Value = ${event.value} (Ledger: ${event.ledger})`, 
              "event"
            );
            newEventLogged = true;
          }
        });

        if (newEventLogged) {
          // Play micro sound or update states if necessary
        }
      } catch (error) {
        // Silent query errors
      }
    };

    // Poll every 5 seconds
    pollEvents();
    const intervalId = setInterval(pollEvents, 5000);
    
    return () => {
      clearInterval(intervalId);
    };
  }, [publicKey]);

  const handleWalletConnected = (key: string, bal: string, isTest: boolean, type: WalletType) => {
    setPublicKey(key);
    setBalance(bal);
    setIsTestnet(isTest);
    setConnectedWalletType(type);
  };

  const handleWalletDisconnected = () => {
    setPublicKey(null);
    setBalance("0.0000000");
    setIsTestnet(false);
    setConnectedWalletType(null);
    seenEventIdsRef.current.clear();
  };

  const handleBalanceUpdated = (bal: string) => {
    setBalance(bal);
  };

  const handleTransactionOrContractSuccess = async () => {
    if (!publicKey) return;
    // Reload balance
    try {
      const updatedBalance = await fetchXlmBalance(publicKey);
      setBalance(updatedBalance);
      addLog(`Wallet balance updated: ${updatedBalance} XLM`, "info");
      
      // Query events immediately to show real-time update instantly
      const events = await fetchContractEvents();
      events.forEach(event => {
        if (!seenEventIdsRef.current.has(event.id)) {
          seenEventIdsRef.current.add(event.id);
          addLog(
            `Contract Event Emitted: Topics = [${event.topics.join(", ")}], Value = ${event.value} (Ledger: ${event.ledger})`, 
            "event"
          );
        }
      });
    } catch (error: any) {
      addLog("Failed to refresh account state: " + (error.message || String(error)), "error");
    }
  };

  const handleVerifyNetwork = async () => {
    if (!publicKey || connectedWalletType !== "freighter") return;
    const testnetVerified = await verifyFreighterTestnet();
    setIsTestnet(testnetVerified);
    addLog(`Network verification result: ${testnetVerified ? "TESTNET (Correct)" : "OTHER (Incorrect)"}`, testnetVerified ? "success" : "warning");
  };

  return (
    <>
      <StarfieldBackground />
      
      {/* Header Bar */}
      <header
        style={{
          borderBottom: "1px solid var(--border-light)",
          padding: "16px 40px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: "rgba(5, 7, 18, 0.4)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Compass size={24} style={{ color: "var(--cyan)" }} />
          <span style={{ fontSize: "1.2rem", fontWeight: 800, letterSpacing: "0.05em", color: "#fff" }}>
            STELLAR<span style={{ color: "var(--cyan)" }}>ORBIT</span>
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {/* Horizon Network Status */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            <Globe size={14} style={{ color: horizonStatus === "online" ? "var(--success)" : "var(--error)" }} />
            <span>Horizon Testnet:</span>
            <span
              style={{
                color: horizonStatus === "online" ? "var(--success)" : "var(--error)",
                fontWeight: 600,
                textTransform: "uppercase",
              }}
            >
              {horizonStatus}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            <ShieldCheck size={14} style={{ color: "var(--cyan)" }} />
            <span>Secured Session</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        style={{
          flex: 1,
          width: "100%",
          maxWidth: "1280px",
          margin: "0 auto",
          padding: "40px 24px",
          display: "flex",
          flexDirection: "column",
          gap: "24px",
        }}
      >
        {/* Title Section */}
        <section style={{ textAlign: "left", marginBottom: "12px" }}>
          <h1>Stellar Testnet Gateway</h1>
          <p style={{ fontSize: "1.1rem", color: "var(--text-muted)", maxWidth: "700px" }}>
            A premium, high-performance console to connect Stellar wallets, deploy/invoke Soroban smart contracts, execute transactions, and monitor real-time events.
          </p>
        </section>

        {/* Network Warning Banner */}
        <NetworkAlert 
          walletConnected={!!publicKey} 
          isTestnet={isTestnet} 
          onRefresh={handleVerifyNetwork} 
          walletType={connectedWalletType || ""} 
        />

        {/* Grid Section */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
            gap: "24px",
            alignItems: "stretch",
          }}
        >
          {/* Left Column */}
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <WalletCard
              publicKey={publicKey}
              balance={balance}
              isTestnet={isTestnet}
              isLoading={isLoading}
              connectedWalletType={connectedWalletType}
              onWalletConnected={handleWalletConnected}
              onWalletDisconnected={handleWalletDisconnected}
              onBalanceUpdated={handleBalanceUpdated}
              onLoadingState={setIsLoading}
              addLog={addLog}
            />

            <FriendbotButton
              publicKey={publicKey}
              isLoading={isLoading}
              onFundingSuccess={handleBalanceUpdated}
              onLoadingState={setIsLoading}
              addLog={addLog}
            />
          </div>

          {/* Right Column */}
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <ContractCard
              walletConnected={!!publicKey}
              walletPublicKey={publicKey}
              walletType={connectedWalletType}
              isLoading={isLoading}
              addLog={addLog}
              onContractSuccess={handleTransactionOrContractSuccess}
            />
            
            <TransferForm
              walletConnected={!!publicKey}
              walletPublicKey={publicKey}
              walletType={connectedWalletType}
              walletBalance={balance}
              onPaymentSuccess={handleTransactionOrContractSuccess}
              addLog={addLog}
            />
          </div>
        </section>

        {/* Console Logger */}
        <TerminalConsole logs={logs} onClear={() => setLogs([])} />
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: "1px solid var(--border-light)",
          padding: "24px",
          fontSize: "0.85rem",
          color: "var(--text-dim)",
          backgroundColor: "rgba(5, 7, 18, 0.4)",
          marginTop: "auto",
        }}
      >
        <div
          style={{
            maxWidth: "1280px",
            margin: "0 auto",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap", justifyContent: "center" }}>
            <a
              href="https://developers.stellar.org/docs"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--text-muted)", textDecoration: "none" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--cyan)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
            >
              Stellar Docs
            </a>
            <span>•</span>
            <a
              href="https://laboratory.stellar.org/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--text-muted)", textDecoration: "none" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--cyan)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
            >
              Stellar Laboratory
            </a>
            <span>•</span>
            <a
              href="https://www.freighter.app/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--text-muted)", textDecoration: "none" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--cyan)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
            >
              Freighter Wallet
            </a>
            <span>•</span>
            <a
              href="https://stellar.expert/explorer/testnet/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--text-muted)", textDecoration: "none" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--cyan)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
            >
              StellarExpert Explorer
            </a>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span>Built with</span>
            <Heart size={12} style={{ color: "var(--error)" }} />
            <span>for the Stellar Ecosystem</span>
          </div>
        </div>
      </footer>
    </>
  );
}

export default App;
