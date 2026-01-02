const { ethers } = require("hardhat");

async function main() {
  const ENTRY_POINT = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";

  console.log("🚀 Deploying SonicAccount (implementation)");
  console.log("🔗 EntryPoint:", ENTRY_POINT);

  const SonicAccount = await ethers.getContractFactory("SonicAccount");
  const accountImpl = await SonicAccount.deploy(ENTRY_POINT);

  await accountImpl.waitForDeployment();

  const address = await accountImpl.getAddress();
  console.log("✅ SonicAccount implementation deployed at:", address);

  console.log("\n📌 SAVE THIS:");
  console.log("SONIC_ACCOUNT_IMPLEMENTATION=", address);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
