import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ethers } from "ethers";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ABI_DIR = path.join(__dirname, "..", "contracts", "abis");
const DEPLOYMENTS_DIR = path.join(__dirname, "..", "..", "contracts", "deployments");

export const NETWORK_PRESETS = {
  hardhat: {
    name: "hardhat",
    label: "Hardhat Local",
    chainId: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    explorerUrl: "",
  },
  localhost: {
    name: "localhost",
    label: "Localhost (Hardhat)",
    chainId: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    explorerUrl: "",
  },
  polygonAmoy: {
    name: "polygonAmoy",
    label: "Polygon Amoy Testnet",
    chainId: 80002,
    rpcUrl: "https://polygon-amoy-bor-rpc.publicnode.com",
    explorerUrl: "https://amoy.polygonscan.com",
  },
  baseSepolia: {
    name: "baseSepolia",
    label: "Base Sepolia Testnet",
    chainId: 84532,
    rpcUrl: "https://sepolia.base.org",
    explorerUrl: "https://sepolia.basescan.org",
  },
  sepolia: {
    name: "sepolia",
    label: "Ethereum Sepolia Testnet",
    chainId: 11155111,
    rpcUrl: "https://rpc.sepolia.org",
    explorerUrl: "https://sepolia.etherscan.io",
  },
  polygon: {
    name: "polygon",
    label: "Polygon PoS Mainnet",
    chainId: 137,
    rpcUrl: "https://polygon-rpc.com",
    explorerUrl: "https://polygonscan.com",
  },
  base: {
    name: "base",
    label: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    explorerUrl: "https://basescan.org",
  },
};

const abiCache = new Map();

function loadAbi(contractName) {
  if (abiCache.has(contractName)) {
    return abiCache.get(contractName);
  }
  const filePath = path.join(ABI_DIR, `${contractName}.json`);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const abi = Array.isArray(parsed) ? parsed : parsed.abi;
  abiCache.set(contractName, abi);
  return abi;
}

function loadDeploymentManifest(networkName) {
  if (!networkName) return null;
  const manifestPath = path.join(DEPLOYMENTS_DIR, `${networkName}.json`);
  if (!fs.existsSync(manifestPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch {
    return null;
  }
}

export function getBlockchainConfig() {
  const networkName = (process.env.BLOCKCHAIN_NETWORK || "localhost").trim();
  const preset = NETWORK_PRESETS[networkName] || NETWORK_PRESETS.localhost;
  const manifest = loadDeploymentManifest(networkName);

  const enabledFlag = String(process.env.BLOCKCHAIN_ENABLED || "").trim().toLowerCase();
  const enabled =
    enabledFlag === "false"
      ? false
      : enabledFlag === "true" ||
        Boolean(
          process.env.BLOCKCHAIN_TOKEN_FACTORY_ADDRESS ||
            manifest?.contracts?.tokenFactory
        );

  const rpcUrl = (process.env.BLOCKCHAIN_RPC_URL || preset.rpcUrl || "").trim();
  const chainId = Number(
    process.env.BLOCKCHAIN_CHAIN_ID || manifest?.chainId || preset.chainId || 31337
  );
  const explorerUrl = (
    process.env.BLOCKCHAIN_EXPLORER_URL ??
    manifest?.explorerUrl ??
    preset.explorerUrl ??
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  const identityRegistryAddress = (
    process.env.BLOCKCHAIN_IDENTITY_REGISTRY_ADDRESS ||
    manifest?.contracts?.identityRegistry ||
    ""
  ).trim();
  const tokenFactoryAddress = (
    process.env.BLOCKCHAIN_TOKEN_FACTORY_ADDRESS ||
    manifest?.contracts?.tokenFactory ||
    ""
  ).trim();
  const auditAnchorAddress = (
    process.env.BLOCKCHAIN_AUDIT_ANCHOR_ADDRESS ||
    manifest?.contracts?.auditAnchor ||
    ""
  ).trim();
  const deployerKey = (process.env.BLOCKCHAIN_DEPLOYER_PRIVATE_KEY || "").trim();

  const abisAvailable =
    Boolean(loadAbi("AccrelithIdentityRegistry")) &&
    Boolean(loadAbi("AccrelithTokenFactory")) &&
    Boolean(loadAbi("AccrelithRWAToken")) &&
    Boolean(loadAbi("AccrelithAuditAnchor"));

  const hasAddresses =
    ethers.isAddress(identityRegistryAddress) &&
    ethers.isAddress(tokenFactoryAddress) &&
    ethers.isAddress(auditAnchorAddress);

  const hasSigner = Boolean(deployerKey && deployerKey.startsWith("0x") && deployerKey.length === 66);

  return {
    enabled,
    network: networkName,
    networkLabel: preset.label || networkName,
    chainId,
    rpcUrl,
    explorerUrl,
    identityRegistryAddress,
    tokenFactoryAddress,
    auditAnchorAddress,
    abisAvailable,
    hasAddresses,
    hasSigner,
    configured: Boolean(enabled && rpcUrl && hasAddresses && abisAvailable),
    canWrite: Boolean(enabled && rpcUrl && hasAddresses && abisAvailable && hasSigner),
  };
}

function createProvider(rpcUrl, chainId = null) {
  const fetchReq = new ethers.FetchRequest(rpcUrl);
  fetchReq.timeout = 8000;
  if (chainId && Number.isFinite(Number(chainId))) {
    const network = ethers.Network.from(Number(chainId));
    return new ethers.JsonRpcProvider(fetchReq, network, {
      staticNetwork: network,
      polling: false,
    });
  }
  return new ethers.JsonRpcProvider(fetchReq, undefined, { polling: false });
}

function requireConfig({ write = false } = {}) {
  const cfg = getBlockchainConfig();
  if (!cfg.enabled) {
    const err = new Error("Blockchain integration is disabled. Set BLOCKCHAIN_ENABLED=true and deploy contracts first.");
    err.statusCode = 503;
    err.code = "BLOCKCHAIN_DISABLED";
    throw err;
  }
  if (!cfg.abisAvailable) {
    const err = new Error("Smart contract ABIs not found. Run \"npm run compile && npm run export-abis\" inside contracts/.");
    err.statusCode = 503;
    err.code = "ABIS_MISSING";
    throw err;
  }
  if (!cfg.hasAddresses) {
    const err = new Error("Smart contract addresses are missing. Deploy contracts and configure backend/.env.");
    err.statusCode = 503;
    err.code = "CONTRACTS_NOT_DEPLOYED";
    throw err;
  }
  if (write && !cfg.hasSigner) {
    const err = new Error("BLOCKCHAIN_DEPLOYER_PRIVATE_KEY is missing or invalid in backend/.env.");
    err.statusCode = 503;
    err.code = "SIGNER_NOT_CONFIGURED";
    throw err;
  }
  return cfg;
}

function getSigner(cfg) {
  const provider = createProvider(cfg.rpcUrl, cfg.chainId);
  return new ethers.Wallet(process.env.BLOCKCHAIN_DEPLOYER_PRIVATE_KEY.trim(), provider);
}

/**
 * Returns EIP-1559 fee overrides suitable for Polygon Amoy / PoS validators
 * (which drop transactions with priority fees below ~25-30 gwei).
 */
async function getTxOverrides(cfg, signer) {
  if (cfg.chainId !== 80002 && cfg.chainId !== 137) return {};
  try {
    const feeData = await signer.provider.getFeeData();
    const minPriority = ethers.parseUnits("35", "gwei");
    const minMaxFee = ethers.parseUnits("80", "gwei");
    const maxPriorityFeePerGas =
      feeData.maxPriorityFeePerGas && feeData.maxPriorityFeePerGas > minPriority
        ? feeData.maxPriorityFeePerGas
        : minPriority;
    const maxFeePerGas =
      feeData.maxFeePerGas && feeData.maxFeePerGas > minMaxFee
        ? feeData.maxFeePerGas
        : minMaxFee;
    return { maxPriorityFeePerGas, maxFeePerGas };
  } catch {
    return {
      maxPriorityFeePerGas: ethers.parseUnits("35", "gwei"),
      maxFeePerGas: ethers.parseUnits("80", "gwei"),
    };
  }
}

function getContract(address, contractName, signerOrProvider) {
  const abi = loadAbi(contractName);
  return new ethers.Contract(address, abi, signerOrProvider);
}

export function normalizeUnitsToWei(units) {
  const num = Number(units);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error("Token unit amount must be a positive number");
  }
  // Round to 6 fractional places before converting to 18-decimal ERC-20 units
  const fixed = num.toFixed(6).replace(/\.?0+$/, "");
  return ethers.parseUnits(fixed, 18);
}

export function formatWeiToUnits(weiAmount) {
  return Number(Number(ethers.formatUnits(weiAmount, 18)).toFixed(6));
}

export function normalizeHashToBytes32(input) {
  const str = String(input || "").trim();
  if (/^0x[a-fA-F0-9]{64}$/.test(str)) {
    return str.toLowerCase();
  }
  if (/^[a-fA-F0-9]{64}$/.test(str)) {
    return `0x${str.toLowerCase()}`;
  }
  return ethers.sha256(ethers.toUtf8Bytes(str));
}

export function hashPayload(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return ethers.sha256(ethers.toUtf8Bytes(text));
}

export function computeIdentityHash(user) {
  const seed = `${user._id}:${user.email}:${user.role}:${user.name}`;
  return ethers.sha256(ethers.toUtf8Bytes(seed));
}

export function createWalletNonceMessage(nonce, email = "") {
  return [
    "Accrelith Wallet Verification",
    "Sign this message to prove ownership of your Ethereum/Polygon wallet.",
    email ? `Account: ${email}` : "",
    `Nonce: ${nonce}`,
    "This request does not trigger a blockchain transaction or cost gas.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function generateWalletNonce() {
  return crypto.randomBytes(16).toString("hex");
}

export function verifyWalletSignature(message, signature, expectedAddress) {
  if (!ethers.isAddress(expectedAddress)) return false;
  const recovered = ethers.verifyMessage(message, signature);
  return recovered.toLowerCase() === expectedAddress.toLowerCase();
}

export async function getBlockchainStatus() {
  const cfg = getBlockchainConfig();
  const base = {
    enabled: cfg.enabled,
    configured: cfg.configured,
    canWrite: cfg.canWrite,
    abisAvailable: cfg.abisAvailable,
    network: cfg.network,
    networkLabel: cfg.networkLabel,
    chainId: cfg.chainId,
    explorerUrl: cfg.explorerUrl,
    contracts: {
      identityRegistry: cfg.identityRegistryAddress || null,
      tokenFactory: cfg.tokenFactoryAddress || null,
      auditAnchor: cfg.auditAnchorAddress || null,
    },
    rpcConnected: false,
    blockNumber: null,
    deployerAddress: null,
    deployerBalance: null,
    deployedSeriesCount: 0,
    totalAnchors: 0,
    registeredWalletCount: 0,
    message: "",
  };

  if (!cfg.enabled || !cfg.rpcUrl) {
    base.message = "Blockchain not enabled yet. Configure contracts/ & backend/.env to connect.";
    return base;
  }

  try {
    const provider = createProvider(cfg.rpcUrl, cfg.chainId);
    const [network, blockNumber] = await Promise.all([
      provider.getNetwork(),
      provider.getBlockNumber(),
    ]);
    base.rpcConnected = true;
    base.chainId = Number(network.chainId);
    base.blockNumber = blockNumber;

    if (cfg.hasSigner) {
      const wallet = new ethers.Wallet(process.env.BLOCKCHAIN_DEPLOYER_PRIVATE_KEY.trim(), provider);
      base.deployerAddress = wallet.address;
      const bal = await provider.getBalance(wallet.address);
      base.deployerBalance = ethers.formatEther(bal);
    }

    if (cfg.hasAddresses && cfg.abisAvailable) {
      const factory = getContract(cfg.tokenFactoryAddress, "AccrelithTokenFactory", provider);
      const anchor = getContract(cfg.auditAnchorAddress, "AccrelithAuditAnchor", provider);
      const registry = getContract(cfg.identityRegistryAddress, "AccrelithIdentityRegistry", provider);
      const [deployedCount, totalAnchors, walletCount] = await Promise.all([
        factory.getDeployedCount(),
        anchor.getTotalAnchors(),
        registry.getWalletCount(),
      ]);
      base.deployedSeriesCount = Number(deployedCount);
      base.totalAnchors = Number(totalAnchors);
      base.registeredWalletCount = Number(walletCount);
    }

    base.message = cfg.canWrite
      ? `Connected to ${cfg.networkLabel} (block #${blockNumber}). Ready for on-chain transactions.`
      : `Connected read-only to ${cfg.networkLabel}. Set BLOCKCHAIN_DEPLOYER_PRIVATE_KEY to enable writes.`;
  } catch (err) {
    base.rpcConnected = false;
    base.message = `Cannot reach RPC endpoint (${cfg.networkLabel}): ${err.shortMessage || err.message}`;
  }

  return base;
}

export async function registerInvestorIdentity({ walletAddress, countryCode = 840, identityHash }) {
  const cfg = requireConfig({ write: true });
  if (!ethers.isAddress(walletAddress)) {
    throw new Error("Invalid Ethereum/Polygon wallet address");
  }
  const signer = getSigner(cfg);
  const registry = getContract(cfg.identityRegistryAddress, "AccrelithIdentityRegistry", signer);
  const hashBytes = normalizeHashToBytes32(identityHash || walletAddress);
  const overrides = await getTxOverrides(cfg, signer);
  const tx = await registry.registerIdentity(
    ethers.getAddress(walletAddress),
    Number(countryCode || 840),
    hashBytes,
    overrides
  );
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    chainId: cfg.chainId,
    network: cfg.network,
    explorerUrl: cfg.explorerUrl,
  };
}

export async function removeInvestorIdentity(walletAddress) {
  const cfg = requireConfig({ write: true });
  if (!ethers.isAddress(walletAddress)) {
    throw new Error("Invalid wallet address");
  }
  const signer = getSigner(cfg);
  const registry = getContract(cfg.identityRegistryAddress, "AccrelithIdentityRegistry", signer);
  const tx = await registry.removeIdentity(ethers.getAddress(walletAddress));
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    chainId: cfg.chainId,
    network: cfg.network,
  };
}

export async function setWalletFrozen(walletAddress, frozen) {
  const cfg = requireConfig({ write: true });
  if (!ethers.isAddress(walletAddress)) {
    throw new Error("Invalid wallet address");
  }
  const signer = getSigner(cfg);
  const registry = getContract(cfg.identityRegistryAddress, "AccrelithIdentityRegistry", signer);
  const tx = await registry.setFrozen(ethers.getAddress(walletAddress), Boolean(frozen));
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    chainId: cfg.chainId,
    network: cfg.network,
  };
}

export async function isWalletVerified(walletAddress) {
  const cfg = requireConfig({ write: false });
  if (!ethers.isAddress(walletAddress)) return false;
  const provider = createProvider(cfg.rpcUrl, cfg.chainId);
  const registry = getContract(cfg.identityRegistryAddress, "AccrelithIdentityRegistry", provider);
  return registry.isVerified(ethers.getAddress(walletAddress));
}

export async function deploySeriesContract(series, deal) {
  const cfg = requireConfig({ write: true });
  const signer = getSigner(cfg);
  const factory = getContract(cfg.tokenFactoryAddress, "AccrelithTokenFactory", signer);

  const existingAddr = await factory.getTokenBySeriesCode(series.seriesCode);
  if (existingAddr && existingAddr !== ethers.ZeroAddress) {
    return {
      contractAddress: existingAddr,
      txHash: series.deployTxHash || "",
      alreadyDeployed: true,
      chainId: cfg.chainId,
      network: cfg.network,
      explorerUrl: cfg.explorerUrl,
    };
  }

  const maxSupplyWei = normalizeUnitsToWei(series.unitCount);
  const denominationCents = Math.max(1, Math.round(Number(series.unitDenomination) * 100));
  const tokenName = `${series.seriesName || deal?.title || series.dealCode}`.slice(0, 80);

  const overrides = await getTxOverrides(cfg, signer);
  const tx = await factory.deployTokenSeries(
    series.seriesCode,
    tokenName,
    series.symbol,
    series.dealCode,
    Number(series.dealVersion || 1),
    maxSupplyWei,
    denominationCents,
    signer.address,
    overrides
  );
  const receipt = await tx.wait();

  const tokenAddress = await factory.getTokenBySeriesCode(series.seriesCode);
  return {
    contractAddress: tokenAddress,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    alreadyDeployed: false,
    chainId: cfg.chainId,
    network: cfg.network,
    explorerUrl: cfg.explorerUrl,
  };
}

export async function mintSeriesTokens(contractAddress, toWallet, units) {
  const cfg = requireConfig({ write: true });
  if (!ethers.isAddress(contractAddress)) throw new Error("Invalid token contract address");
  if (!ethers.isAddress(toWallet)) throw new Error("Invalid recipient wallet address");
  const signer = getSigner(cfg);
  const token = getContract(contractAddress, "AccrelithRWAToken", signer);
  const amountWei = normalizeUnitsToWei(units);
  const overrides = await getTxOverrides(cfg, signer);
  const tx = await token.mint(ethers.getAddress(toWallet), amountWei, overrides);
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    unitsMinted: formatWeiToUnits(amountWei),
    recipientWallet: ethers.getAddress(toWallet).toLowerCase(),
    chainId: cfg.chainId,
    network: cfg.network,
    explorerUrl: cfg.explorerUrl,
  };
}

export async function burnSeriesTokens(contractAddress, fromWallet, units) {
  const cfg = requireConfig({ write: true });
  if (!ethers.isAddress(contractAddress)) throw new Error("Invalid token contract address");
  if (!ethers.isAddress(fromWallet)) throw new Error("Invalid wallet address");
  const signer = getSigner(cfg);
  const token = getContract(contractAddress, "AccrelithRWAToken", signer);
  const amountWei = normalizeUnitsToWei(units);
  const tx = await token.burn(ethers.getAddress(fromWallet), amountWei);
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    unitsBurned: formatWeiToUnits(amountWei),
    chainId: cfg.chainId,
    network: cfg.network,
    explorerUrl: cfg.explorerUrl,
  };
}

export async function forcedTransferTokens(contractAddress, fromWallet, toWallet, units, reason = "") {
  const cfg = requireConfig({ write: true });
  if (!ethers.isAddress(contractAddress)) throw new Error("Invalid token contract address");
  if (!ethers.isAddress(fromWallet) || !ethers.isAddress(toWallet)) {
    throw new Error("Invalid sender or recipient wallet address");
  }
  const signer = getSigner(cfg);
  const token = getContract(contractAddress, "AccrelithRWAToken", signer);
  const amountWei = normalizeUnitsToWei(units);
  const tx = await token.forcedTransfer(
    ethers.getAddress(fromWallet),
    ethers.getAddress(toWallet),
    amountWei,
    String(reason || "Compliance transfer").slice(0, 200)
  );
  const receipt = await tx.wait();
  return {
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    unitsTransferred: formatWeiToUnits(amountWei),
    chainId: cfg.chainId,
    network: cfg.network,
    explorerUrl: cfg.explorerUrl,
  };
}

export async function pauseSeriesContract(contractAddress) {
  const cfg = requireConfig({ write: true });
  const signer = getSigner(cfg);
  const token = getContract(contractAddress, "AccrelithRWAToken", signer);
  const currentlyPaused = await token.paused();
  if (currentlyPaused) {
    return { txHash: "", alreadyPaused: true, chainId: cfg.chainId, network: cfg.network };
  }
  const tx = await token.pause();
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber, alreadyPaused: false, chainId: cfg.chainId, network: cfg.network };
}

export async function unpauseSeriesContract(contractAddress) {
  const cfg = requireConfig({ write: true });
  const signer = getSigner(cfg);
  const token = getContract(contractAddress, "AccrelithRWAToken", signer);
  const currentlyPaused = await token.paused();
  if (!currentlyPaused) {
    return { txHash: "", alreadyActive: true, chainId: cfg.chainId, network: cfg.network };
  }
  const tx = await token.unpause();
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber, alreadyActive: false, chainId: cfg.chainId, network: cfg.network };
}

export async function getOnChainTokenSnapshot(contractAddress, walletAddress = null) {
  const cfg = requireConfig({ write: false });
  if (!ethers.isAddress(contractAddress)) {
    throw new Error("Invalid contract address");
  }
  const provider = createProvider(cfg.rpcUrl, cfg.chainId);
  const token = getContract(contractAddress, "AccrelithRWAToken", provider);
  const info = await token.getSeriesInfo();

  const snapshot = {
    contractAddress: ethers.getAddress(contractAddress),
    network: cfg.network,
    chainId: cfg.chainId,
    explorerUrl: cfg.explorerUrl,
    seriesCode: info._seriesCode,
    dealCode: info._dealCode,
    dealVersion: Number(info._dealVersion),
    maxSupply: formatWeiToUnits(info._maxSupply),
    totalSupply: formatWeiToUnits(info._totalSupply),
    totalBurned: formatWeiToUnits(info._totalBurned),
    unitDenominationUsd: Number(info._unitDenominationCents) / 100,
    paused: Boolean(info._paused),
    identityRegistry: info._identityRegistry,
    walletBalance: null,
    walletVerified: null,
    walletFrozen: null,
  };

  if (walletAddress && ethers.isAddress(walletAddress)) {
    const checksummed = ethers.getAddress(walletAddress);
    const registry = getContract(info._identityRegistry, "AccrelithIdentityRegistry", provider);
    const [bal, verified, regFrozen, tokFrozen] = await Promise.all([
      token.balanceOf(checksummed),
      registry.isVerified(checksummed),
      registry.isFrozen(checksummed),
      token.frozenAccounts(checksummed),
    ]);
    snapshot.walletBalance = formatWeiToUnits(bal);
    snapshot.walletVerified = Boolean(verified);
    snapshot.walletFrozen = Boolean(regFrozen || tokFrozen);
  }

  return snapshot;
}

export async function anchorAuditRecord({ dealCode, eventType, contentHash, metadataRef = "" }) {
  const cfg = requireConfig({ write: true });
  const signer = getSigner(cfg);
  const anchor = getContract(cfg.auditAnchorAddress, "AccrelithAuditAnchor", signer);
  const hashBytes = normalizeHashToBytes32(contentHash);
  const overrides = await getTxOverrides(cfg, signer);
  const tx = await anchor.anchorRecord(
    String(dealCode || "GLOBAL").slice(0, 64),
    String(eventType || "AUDIT_RECORD").slice(0, 64),
    hashBytes,
    String(metadataRef || "").slice(0, 240),
    overrides
  );
  const receipt = await tx.wait();
  return {
    contentHash: hashBytes,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    chainId: cfg.chainId,
    network: cfg.network,
    explorerUrl: cfg.explorerUrl,
  };
}

export async function verifyAnchoredHash(contentHash) {
  const cfg = requireConfig({ write: false });
  const provider = createProvider(cfg.rpcUrl, cfg.chainId);
  const anchor = getContract(cfg.auditAnchorAddress, "AccrelithAuditAnchor", provider);
  const hashBytes = normalizeHashToBytes32(contentHash);
  const res = await anchor.verifyHash(hashBytes);
  return {
    contentHash: hashBytes,
    exists: Boolean(res.exists),
    anchoredAt: res.exists ? new Date(Number(res.anchoredAt) * 1000).toISOString() : null,
    submitter: res.exists ? res.submitter : null,
    dealCode: res.exists ? res.dealCode : "",
    eventType: res.exists ? res.eventType : "",
    metadataRef: res.exists ? res.metadataRef : "",
    network: cfg.network,
    chainId: cfg.chainId,
    explorerUrl: cfg.explorerUrl,
  };
}
