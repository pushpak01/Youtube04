const { ethers } = require("hardhat");

async function main() {
  const IMPLEMENTATION = process.env.SONIC_ACCOUNT_IMPLEMENTATION;
  const ENTRY_POINT = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";

  if (!IMPLEMENTATION) {
    throw new Error("Missing SONIC_ACCOUNT_IMPLEMENTATION env var");
  }

  console.log("🚀 Deploying SonicAccountFactory");
  console.log("🧩 Implementation:", IMPLEMENTATION);
  console.log("🔗 EntryPoint:", ENTRY_POINT);

  // Use fully qualified name to resolve the ambiguity
  const Factory = await ethers.getContractFactory("contracts/SonicAccountFactory.sol:SonicAccountFactory");
  const factory = await Factory.deploy(IMPLEMENTATION, ENTRY_POINT);

  await factory.waitForDeployment();

  const address = await factory.getAddress();
  console.log("✅ Factory deployed at:", address);

  console.log("\n📌 SAVE THIS:");
  console.log("SONIC_ACCOUNT_FACTORY_ADDRESS=", address);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});