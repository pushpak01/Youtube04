// Simple version - just deploy
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  const entryPointAddress = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";
  const factoryAddress = "0x03A506777EC4E971e75BC1ea8fe83f1bA78dB904"; // Your newly deployed factory

  console.log("🚀 Deploying SonicPaymaster...");
  console.log(`EntryPoint: ${entryPointAddress}`);
  console.log(`Trusted Factory: ${factoryAddress}`);

  const SonicPaymaster = await hre.ethers.getContractFactory("SonicPaymaster");
  const paymaster = await SonicPaymaster.deploy(entryPointAddress, factoryAddress);

  await paymaster.waitForDeployment();
  const paymasterAddress = await paymaster.getAddress();

  console.log(`✅ SonicPaymaster deployed at: ${paymasterAddress}`);
  console.log(`📌 SONIC_PAYMASTER_ADDRESS=${paymasterAddress}`);
}

main().catch(console.error);