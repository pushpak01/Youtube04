// scripts/check-entrypoint.js
const { ethers } = require("hardhat");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://rpc.testnet.soniclabs.com");

  // Universal EntryPoint address
  const universalAddress = "0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789";

  // Check code
  const code = await provider.getCode(universalAddress);
  console.log("Code length:", code.length);

  if (code.length > 2) {
    console.log("✅ EntryPoint IS deployed at:", universalAddress);

    // Get some details
    const entryPoint = new ethers.Contract(
      universalAddress,
      ["function getDepositInfo(address) view returns (uint112,uint256,uint256,uint256)"],
      provider
    );

    // Check if it's working
    try {
      const deposit = await entryPoint.getDepositInfo("0x0000000000000000000000000000000000000000");
      console.log("✅ EntryPoint is functional!");
    } catch (e) {
      console.log("⚠️  Address has code but might not be EntryPoint");
    }
  } else {
    console.log("❌ EntryPoint NOT deployed at universal address");
  }
}

main();