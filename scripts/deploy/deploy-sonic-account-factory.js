// scripts/deploy/deploy-sonic-account-factory.js

const { ethers } = require("hardhat");
const fs = require("fs");

const DEPLOY_DIR = "./deployments/sonicTestnet";

async function main() {
  console.log("🚀 Deploying SonicAccount implementation + Factory");

  const ENTRY_POINT = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538"; // your existing EP

  // --------------------------------------------------------------------------
  // 1. Deploy SonicAccount implementation
  // --------------------------------------------------------------------------
  console.log("📦 Deploying SonicAccount implementation...");

  const SonicAccount = await ethers.getContractFactory("SonicAccount");
  const sonicAccountImpl = await SonicAccount.deploy(ENTRY_POINT);

  await sonicAccountImpl.waitForDeployment();

  console.log("   ✔ SonicAccount implementation deployed at:", sonicAccountImpl.target);

  // --------------------------------------------------------------------------
  // 2. Deploy SonicAccountFactory
  // --------------------------------------------------------------------------
  console.log("🏭 Deploying SonicAccountFactory...");

  const SonicAccountFactory = await ethers.getContractFactory(
    "SonicAccountFactory"
  );

  const factory = await SonicAccountFactory.deploy(ENTRY_POINT);

  await factory.waitForDeployment();

  console.log("   ✔ SonicAccountFactory deployed at:", factory.target);

  // --------------------------------------------------------------------------
  // 3. Save deployment artifacts
  // --------------------------------------------------------------------------
  if (!fs.existsSync(DEPLOY_DIR)) fs.mkdirSync(DEPLOY_DIR, { recursive: true });

  const output = {
    entryPoint: ENTRY_POINT,
    sonicAccountImplementation: sonicAccountImpl.target,
    sonicAccountFactory: factory.target,
    chainId: 14601,
    network: "sonic-testnet",
  };

  fs.writeFileSync(
    `${DEPLOY_DIR}/sonic-erc4337-deployment.json`,
    JSON.stringify(output, null, 2)
  );

  console.log("💾 Saved deployment file:", `${DEPLOY_DIR}/sonic-erc4337-deployment.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
