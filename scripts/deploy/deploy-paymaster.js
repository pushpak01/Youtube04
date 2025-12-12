// scripts/deploy/deploy-paymaster.js

const fs = require("fs");
const path = require("path");

async function main() {
  console.log("===============================================");
  console.log("🚀 Deploying SonicPaymaster to Sonic Testnet");
  console.log("===============================================");

  const ENTRY_POINT =
    process.env.SONIC_ENTRY_POINT_ADDRESS ||
    "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";

  console.log("🔧 Using EntryPoint:", ENTRY_POINT);

  const [deployer] = await ethers.getSigners();
  console.log("👤 Deployer:", deployer.address);

  // ✅ FIX for Ethers v6
  const balance = await deployer.provider.getBalance(deployer.address);
  console.log("💰 Balance:", ethers.formatEther(balance), "S");

  if (balance < ethers.parseEther("0.05")) {
    console.log("❌ ERROR: Deployer wallet has insufficient funds!");
    console.log("   Please fund it with Sonic testnet tokens.");
    return;
  }

  console.log("\n📦 Deploying SonicPaymaster...");

  const Paymaster = await ethers.getContractFactory("SonicPaymaster");
  const paymaster = await Paymaster.deploy(ENTRY_POINT, deployer.address);

  await paymaster.waitForDeployment();
  const paymasterAddress = await paymaster.getAddress();

  console.log("===============================================");
  console.log("🎉 SonicPaymaster deployed successfully!");
  console.log("🏦 Paymaster Address:", paymasterAddress);
  console.log("===============================================");

  // Save deployment artifact
  const deploymentsDir = path.join(
    __dirname,
    "../../deployments/sonicTestnet"
  );
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentFile = path.join(
    deploymentsDir,
    "sonic-paymaster.json"
  );

  fs.writeFileSync(
    deploymentFile,
    JSON.stringify(
      {
        paymaster: paymasterAddress,
        entryPoint: ENTRY_POINT,
        authorizedSigner: deployer.address,
        network: "sonicTestnet",
        chainId: 14601,
        timestamp: new Date().toISOString(),
      },
      null,
      2
    )
  );

  console.log("📁 Deployment saved to:", deploymentFile);

  console.log("\n🔧 Add this to your .env:");
  console.log("-------------------------------------------");
  console.log(`SONIC_PAYMASTER_ADDRESS=${paymasterAddress}`);
  console.log(
    `NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS=${paymasterAddress}`
  );
  console.log("-------------------------------------------");

  console.log("\n🔥 Deployment completed!");
}

main().catch((err) => {
  console.error("❌ Deployment Error:", err);
  process.exitCode = 1;
});
