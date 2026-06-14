import { isConnected, signTransaction, getNetwork, requestAccess } from "@stellar/freighter-api";
import { Horizon, TransactionBuilder, Networks, Operation, Asset, Keypair, rpc, Contract, scValToNative, Account, Transaction } from "@stellar/stellar-sdk";
import albedo from "@albedo-link/intent";

// Config URLs for Stellar Testnet
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const SOROBAN_RPC_URL = "https://soroban-testnet.stellar.org";
export const CONTRACT_ID = "CDP4VGIH5S5VHLRY22O3NDEKNXC7B2KCCMUCUB35KZ4HO3SA6NHQ32XJ";

// Instantiated servers
export const horizonServer = new Horizon.Server(HORIZON_URL);
export const rpcServer = new rpc.Server(SOROBAN_RPC_URL);

// Local developer wallet storage key
const DEV_WALLET_KEY = "stellar_orbit_dev_wallet";

export type WalletType = "freighter" | "albedo" | "developer";

/**
 * Checks if Freighter is installed.
 */
export async function checkFreighterInstalled(): Promise<boolean> {
  try {
    const result = await isConnected();
    if (typeof result === "boolean") return result;
    return !!result?.isConnected;
  } catch (error) {
    console.error("Error checking Freighter installation:", error);
    return false;
  }
}

/**
 * Retrieves address from Freighter.
 */
export async function getFreighterWallet(): Promise<string> {
  const result = await requestAccess();
  if (typeof result === "string") {
    if (!result) throw new Error("No active account address found in Freighter.");
    return result;
  }
  if (result && typeof result === "object") {
    if (result.error) {
      throw new Error(String(result.error) || "Freighter connection rejected.");
    }
    if (result.address) {
      return result.address;
    }
  }
  throw new Error("Could not retrieve Freighter wallet address.");
}

/**
 * Retrieves network from Freighter.
 */
export async function verifyFreighterTestnet(): Promise<boolean> {
  try {
    const networkInfo = await getNetwork();
    if (networkInfo && typeof networkInfo === "object") {
      return networkInfo.network === "TESTNET";
    }
    return networkInfo === "TESTNET";
  } catch {
    return false;
  }
}

/**
 * Connects Albedo wallet and retrieves public key.
 */
export async function connectAlbedoWallet(): Promise<string> {
  const res = await albedo.publicKey({});
  if (!res.pubkey) {
    throw new Error("Albedo wallet connection failed. Public key not returned.");
  }
  return res.pubkey;
}

/**
 * Retrieves or creates a local Developer Account.
 */
export function getDeveloperWallet(): Keypair {
  const storedSecret = localStorage.getItem(DEV_WALLET_KEY);
  if (storedSecret) {
    try {
      return Keypair.fromSecret(storedSecret);
    } catch {
      // ignore and generate new one
    }
  }
  const newKeypair = Keypair.random();
  localStorage.setItem(DEV_WALLET_KEY, newKeypair.secret());
  return newKeypair;
}

/**
 * Fetches XLM balance from Horizon.
 */
export async function fetchXlmBalance(publicKey: string): Promise<string> {
  try {
    const accountInfo = await horizonServer.loadAccount(publicKey);
    const native = accountInfo.balances.find((b) => b.asset_type === "native");
    return native ? native.balance : "0.0000000";
  } catch (error: any) {
    if (error.response?.status === 404) {
      return "0.0000000 (Unfunded)";
    }
    throw new Error("Failed to fetch balance: " + (error.message || String(error)));
  }
}

/**
 * Funds an account via Friendbot.
 */
export async function fundAccount(publicKey: string): Promise<void> {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Friendbot server error.");
  }
}

/**
 * Classifies transaction error types to present formatted messages.
 */
export function handleTransactionError(error: any): { type: string; message: string } {
  const errMsg = error?.message || String(error);
  
  if (errMsg.includes("User rejected") || errMsg.includes("User declined") || errMsg.includes("User cancelled") || errMsg.includes("cancelled") || errMsg.includes("rejected") || errMsg.includes("reject")) {
    return {
      type: "User Rejection",
      message: "The transaction signing request was rejected in your wallet popup. Please try again when you are ready."
    };
  }

  if (errMsg.includes("404") || errMsg.includes("unfunded") || errMsg.includes("Unfunded")) {
    return {
      type: "Unfunded Account",
      message: "The source or destination account is unfunded. Please fund the wallet with XLM using the Friendbot button before proceeding."
    };
  }

  if (errMsg.includes("insufficient") || errMsg.includes("tx_insufficient_balance")) {
    return {
      type: "Insufficient Funds",
      message: "Your account does not have enough XLM to complete this transaction and cover network fee requirements."
    };
  }

  return {
    type: "Execution Failure",
    message: errMsg || "An unexpected error occurred during transaction preparation or execution."
  };
}

/**
 * Executes a payment transaction.
 */
export async function sendPaymentTx(
  sourcePublicKey: string,
  walletType: WalletType,
  destination: string,
  amount: string,
  onStepChange: (step: number, label: string) => void
): Promise<string> {
  // 1. Preparation & Fee Fetch
  onStepChange(1, "Simulating transaction & fetching fee...");
  let sourceAccount;
  try {
    sourceAccount = await horizonServer.loadAccount(sourcePublicKey);
  } catch (err) {
    throw new Error("Source account is unfunded or offline. Please fund it first.");
  }

  const baseFee = await horizonServer.fetchBaseFee().catch(() => 100);

  // 2. Build XDR
  onStepChange(2, "Building transaction XDR...");
  const transaction = new TransactionBuilder(sourceAccount, {
    fee: baseFee.toString(),
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination,
        asset: Asset.native(),
        amount,
      })
    )
    .setTimeout(60)
    .build();

  const txXdr = transaction.toXDR();

  // 3. Signature Request
  onStepChange(3, "Awaiting wallet signature...");
  let signedTxXdr = "";

  if (walletType === "freighter") {
    const isTest = await verifyFreighterTestnet();
    if (!isTest) {
      throw new Error("Freighter network mismatch. Please set Freighter wallet network settings to Testnet.");
    }
    const signingResult = await signTransaction(txXdr, { networkPassphrase: Networks.TESTNET });
    if (typeof signingResult === "string") {
      signedTxXdr = signingResult;
    } else if (signingResult && typeof signingResult === "object") {
      if (signingResult.error) throw new Error(signingResult.error);
      signedTxXdr = signingResult.signedTxXdr;
    }
  } else if (walletType === "albedo") {
    const signRes = await albedo.tx({ xdr: txXdr, network: "testnet" });
    signedTxXdr = signRes.signed_envelope_xdr;
  } else if (walletType === "developer") {
    const keypair = getDeveloperWallet();
    transaction.sign(keypair);
    signedTxXdr = transaction.toXDR();
  }

  if (!signedTxXdr) {
    throw new Error("Signing failed: No signature returned from wallet.");
  }

  // 4. Submission
  onStepChange(4, "Submitting transaction to Horizon Testnet...");
  const signedTx = TransactionBuilder.fromXDR(signedTxXdr, Networks.TESTNET);
  const result = await horizonServer.submitTransaction(signedTx);
  return result.hash;
}

/**
 * Simulates a smart contract call to read the state (e.g. get_count)
 */
export async function simulateContractCall(
  sourcePublicKey: string,
  functionName: string,
  args: any[] = []
): Promise<any> {
  const sourceAccount = new Account(sourcePublicKey, "0");
  const contract = new Contract(CONTRACT_ID);
  
  const tx = new TransactionBuilder(sourceAccount, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(functionName, ...args))
    .setTimeout(60)
    .build();

  const simulation = await rpcServer.simulateTransaction(tx);
  if (rpc.Api.isSimulationSuccess(simulation)) {
    if (simulation.result?.retval) {
      return scValToNative(simulation.result.retval);
    }
    return null;
  } else {
    throw new Error(simulation.error || "Simulation of smart contract failed.");
  }
}

/**
 * Invokes a state-modifying contract function (e.g. increment)
 */
export async function invokeContractCall(
  sourcePublicKey: string,
  walletType: WalletType,
  functionName: string,
  args: any[] = [],
  onStepChange: (step: number, label: string) => void
): Promise<string> {
  // 1. Simulation & Resource Assembly
  onStepChange(1, "Simulating contract call via Soroban RPC...");
  let sourceAccount;
  try {
    sourceAccount = await horizonServer.loadAccount(sourcePublicKey);
  } catch {
    throw new Error("Your account is unfunded. Please use Friendbot to add test XLM before executing contract transactions.");
  }

  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(sourceAccount, {
    fee: "100", // Will be overridden/assembled with simulation values
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(functionName, ...args))
    .setTimeout(180)
    .build();

  const simulation = await rpcServer.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(simulation)) {
    throw new Error(simulation.error || "Soroban RPC simulation failed. Make sure contract is active and accounts have sufficient funds.");
  }

  // Assemble transaction with Soroban footprint and fees
  const assembledTx = rpc.assembleTransaction(tx, simulation).build();
  const txXdr = assembledTx.toXDR();

  // 2. Signing
  onStepChange(2, "Requesting authorization & wallet signature...");
  let signedTxXdr = "";

  if (walletType === "freighter") {
    const isTest = await verifyFreighterTestnet();
    if (!isTest) {
      throw new Error("Freighter network mismatch. Set Freighter to Testnet.");
    }
    const signingResult = await signTransaction(txXdr, { networkPassphrase: Networks.TESTNET });
    if (typeof signingResult === "string") {
      signedTxXdr = signingResult;
    } else if (signingResult && typeof signingResult === "object") {
      if (signingResult.error) throw new Error(signingResult.error);
      signedTxXdr = signingResult.signedTxXdr;
    }
  } else if (walletType === "albedo") {
    const signRes = await albedo.tx({ xdr: txXdr, network: "testnet" });
    signedTxXdr = signRes.signed_envelope_xdr;
  } else if (walletType === "developer") {
    const keypair = getDeveloperWallet();
    assembledTx.sign(keypair);
    signedTxXdr = assembledTx.toXDR();
  }

  if (!signedTxXdr) {
    throw new Error("Signing failed: No signature returned from wallet.");
  }

  // 3. Submission to Soroban RPC
  onStepChange(3, "Submitting contract transaction to Soroban RPC...");
  const signedTx = TransactionBuilder.fromXDR(signedTxXdr, Networks.TESTNET) as Transaction;
  const submitResponse = await rpcServer.sendTransaction(signedTx);

  if (submitResponse.status === "ERROR") {
    throw new Error(submitResponse.errorResult?.toString() || "Soroban RPC submission rejected.");
  }

  // 4. Polling Confirmation
  onStepChange(4, "Waiting for transaction to finalise on ledger...");
  let attempts = 0;
  const maxAttempts = 15;
  while (attempts < maxAttempts) {
    attempts++;
    await new Promise((resolve) => setTimeout(resolve, 2000));
    
    const statusResponse = await rpcServer.getTransaction(submitResponse.hash);
    
    if (statusResponse.status === "SUCCESS") {
      return submitResponse.hash;
    } else if (statusResponse.status === "FAILED") {
      throw new Error("Soroban contract call failed on ledger execution.");
    }
  }

  throw new Error("Transaction execution timed out on ledger polling. Hash: " + submitResponse.hash);
}

export interface ContractEventItem {
  id: string;
  contractId: string;
  topics: string[];
  value: any;
  ledger: number;
}

/**
 * Queries Soroban RPC for recent contract events.
 */
export async function fetchContractEvents(): Promise<ContractEventItem[]> {
  try {
    const currentLedger = await rpcServer.getLatestLedger().then(r => r.sequence);
    // Query last 1000 ledgers
    const startLedger = Math.max(1, currentLedger - 1000);
    
    const response = await rpcServer.getEvents({
      startLedger: startLedger,
      filters: [
        {
          contractIds: [CONTRACT_ID]
        }
      ],
      limit: 10
    });

    return (response.events || []).map(event => {
      let decodedTopics: string[] = [];
      try {
        decodedTopics = event.topic.map(t => {
          try {
            return String(scValToNative(t));
          } catch {
            return "TopicRaw";
          }
        });
      } catch {
        decodedTopics = ["TopicError"];
      }

      let decodedValue: any = "UnknownValue";
      try {
        decodedValue = scValToNative(event.value);
      } catch {
        // ignore
      }

      return {
        id: event.id,
        contractId: event.contractId ? event.contractId.toString() : "",
        topics: decodedTopics,
        value: decodedValue,
        ledger: event.ledger
      };
    });
  } catch (error) {
    console.error("Failed to fetch events:", error);
    return [];
  }
}
