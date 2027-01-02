const fs = require("fs");
const path = require("path");

const CONTRACT_NAMES = [
  "AccrelithIdentityRegistry",
  "AccrelithRWAToken",
  "AccrelithTokenFactory",
  "AccrelithAuditAnchor",
];

function exportAbis() {
  const artifactsDir = path.join(__dirname, "..", "artifacts", "contracts");
  const outDir = path.join(__dirname, "..", "..", "backend", "contracts", "abis");
  fs.mkdirSync(outDir, { recursive: true });

  for (const name of CONTRACT_NAMES) {
    const artifactPath = path.join(artifactsDir, `${name}.sol`, `${name}.json`);
    if (!fs.existsSync(artifactPath)) {
      throw new Error(`Artifact not found: ${artifactPath}. Run "npm run compile" first.`);
    }
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    const targetPath = path.join(outDir, `${name}.json`);
    fs.writeFileSync(
      targetPath,
      JSON.stringify({ contractName: name, abi: artifact.abi }, null, 2) + "\n"
    );
    console.log(`Exported ABI -> backend/contracts/abis/${name}.json`);
  }
}

if (require.main === module) {
  exportAbis();
}

module.exports = { exportAbis };
