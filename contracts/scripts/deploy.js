const fs = require("fs");
const path = require("path");
const hre = require("hardhat");
const { exportAbis } = require("./exportAbis");

const EXPLORER_BY_CHAIN = {
  137: "https://polygonscan.com",
  80002: "https://amoy.polygonscan.com",
  84532: "https://sepolia.basescan.org",
  8453: "https://basescan.org",
  11155111: "https://sepolia.etherscan.io",
  31337: "",
};

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();
  const chainId = Number(network.chainId);
  const networkName = hre.network.name;

  console.log(`\nDeploying Accrelith contracts to "${networkName}" (chainId: ${chainId})`);
  console.log(`Deployer: ${deployer.address}`);
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`Balance : ${hre.ethers.formatEther(balance)} native token\n`);

  // Compute reliable EIP-1559 fees (Polygon Amoy requires >= 25-30 gwei priority tip)
  const feeData = await hre.ethers.provider.getFeeData();
  const isPolygon = chainId === 80002 || chainId === 137;
  let txOverrides = {};
  if (isPolygon) {
    const minPriority = hre.ethers.parseUnits("35", "gwei");
    const minMaxFee = hre.ethers.parseUnits("75", "gwei");
    const priority =
      feeData.maxPriorityFeePerGas && feeData.maxPriorityFeePerGas > minPriority
        ? feeData.maxPriorityFeePerGas
        : minPriority;
    const maxFee =
      feeData.maxFeePerGas && feeData.maxFeePerGas > minMaxFee
        ? feeData.maxFeePerGas
        : minMaxFee;
    txOverrides = { maxPriorityFeePerGas: priority, maxFeePerGas: maxFee };
    console.log(
      `Gas fees: maxPriorityFee=${hre.ethers.formatUnits(priority, "gwei")} gwei, maxFee=${hre.ethers.formatUnits(maxFee, "gwei")} gwei\n`
    );
  }

  let nextNonce = await hre.ethers.provider.getTransactionCount(deployer.address, "latest");

  // 1. Identity Registry (ERC-3643-style KYC allowlist)
  const IdentityRegistry = await hre.ethers.getContractFactory("AccrelithIdentityRegistry");
  const identityRegistry = await IdentityRegistry.deploy(deployer.address, {
    ...txOverrides,
    nonce: nextNonce++,
  });
  console.log(`IdentityRegistry tx : ${identityRegistry.deploymentTransaction().hash}`);
  await identityRegistry.waitForDeployment();
  const identityRegistryAddress = await identityRegistry.getAddress();
  console.log(`AccrelithIdentityRegistry : ${identityRegistryAddress}`);

  // 2. Token Series Factory
  const TokenFactory = await hre.ethers.getContractFactory("AccrelithTokenFactory");
  const tokenFactory = await TokenFactory.deploy(identityRegistryAddress, deployer.address, {
    ...txOverrides,
    nonce: nextNonce++,
  });
  console.log(`TokenFactory tx     : ${tokenFactory.deploymentTransaction().hash}`);
  await tokenFactory.waitForDeployment();
  const tokenFactoryAddress = await tokenFactory.getAddress();
  console.log(`AccrelithTokenFactory     : ${tokenFactoryAddress}`);

  // 3. Audit Anchor Registry
  const AuditAnchor = await hre.ethers.getContractFactory("AccrelithAuditAnchor");
  const auditAnchor = await AuditAnchor.deploy(deployer.address, {
    ...txOverrides,
    nonce: nextNonce++,
  });
  console.log(`AuditAnchor tx      : ${auditAnchor.deploymentTransaction().hash}`);
  await auditAnchor.waitForDeployment();
  const auditAnchorAddress = await auditAnchor.getAddress();
  console.log(`AccrelithAuditAnchor      : ${auditAnchorAddress}`);

  // Save deployment manifest
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  const explorerUrl = EXPLORER_BY_CHAIN[chainId] ?? "";
  const manifest = {
    network: networkName,
    chainId,
    deployer: deployer.address,
    explorerUrl,
    deployedAt: new Date().toISOString(),
    contracts: {
      identityRegistry: identityRegistryAddress,
      tokenFactory: tokenFactoryAddress,
      auditAnchor: auditAnchorAddress,
    },
  };
  const manifestPath = path.join(deploymentsDir, `${networkName}.json`);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`\nSaved manifest -> contracts/deployments/${networkName}.json`);

  // Export ABIs to backend
  exportAbis();

  console.log("\nAdd these values to backend/.env:");
  console.log(`BLOCKCHAIN_ENABLED=true`);
  console.log(`BLOCKCHAIN_NETWORK=${networkName}`);
  console.log(`BLOCKCHAIN_CHAIN_ID=${chainId}`);
  console.log(`BLOCKCHAIN_IDENTITY_REGISTRY_ADDRESS=${identityRegistryAddress}`);
  console.log(`BLOCKCHAIN_TOKEN_FACTORY_ADDRESS=${tokenFactoryAddress}`);
  console.log(`BLOCKCHAIN_AUDIT_ANCHOR_ADDRESS=${auditAnchorAddress}`);
  if (explorerUrl) {
    console.log(`BLOCKCHAIN_EXPLORER_URL=${explorerUrl}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
