// scripts/deploy/simple-factory.js
const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Deploying SIMPLE SonicAccountFactory");

  // Get addresses
  const IMPLEMENTATION = process.env.SONIC_ACCOUNT_IMPLEMENTATION || "0x712Ab3b7841Ca355f7e88906c198b590CD37A29b";
  const ENTRY_POINT = process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS || "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";

  console.log("Implementation:", IMPLEMENTATION);
  console.log("Entry Point:", ENTRY_POINT);

  // Deploy the factory
  const Factory = await ethers.getContractFactory("SonicAccountFactory");
  const factory = await Factory.deploy(IMPLEMENTATION, ENTRY_POINT);

  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();

  console.log("\n✅ Factory deployed to:", factoryAddress);

  // Test it
  console.log("\n🧪 Testing factory...");

  // Test 1: Get implementation and entry point
  const impl = await factory.sonicAccountImplementation();
  const ep = await factory.entryPoint();
  console.log("Implementation check:", impl === IMPLEMENTATION ? "✅" : "❌");
  console.log("EntryPoint check:", ep === ENTRY_POINT ? "✅" : "❌");

  // Test 2: Test getAddress with direct call (bypassing potential bugs)
  const testOwner = "0x1234567890123456789012345678901234567890";
  const testSalt = 123;

  console.log("\n📊 Testing getAddress function...");

  // Test via contract (might be buggy)
  try {
    const predicted = await factory.getAddress(testOwner, testSalt);
    console.log("Contract call result:", predicted);
    console.log("Is factory address?", predicted === factoryAddress);
  } catch (e) {
    console.log("Contract call error:", e.message);
  }

  // Test via direct call
  const provider = factory.runner.provider;
  const iface = factory.interface;
  const callData = iface.encodeFunctionData("getAddress", [testOwner, testSalt]);

  const directResult = await provider.call({
    to: factoryAddress,
    data: callData
  });

  const directAddress = "0x" + directResult.substring(26);
  console.log("Direct call result:", directAddress);
  console.log("Is factory address?", directAddress === factoryAddress);

  console.log("\n📋 UPDATE YOUR .env FILE:");
  console.log("NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS=" + factoryAddress);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});