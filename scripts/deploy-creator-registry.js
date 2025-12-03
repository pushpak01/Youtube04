const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Deploying CreatorRegistry contract...");

  const [deployer] = await ethers.getSigners();
  console.log("📝 Deploying contracts with account:", deployer.address);
  console.log("💰 Account balance:", (await deployer.provider.getBalance(deployer.address)).toString());

  // Deploy CreatorRegistry
  const CreatorRegistry = await ethers.getContractFactory("CreatorRegistry");
  const creatorRegistry = await CreatorRegistry.deploy();

  await creatorRegistry.waitForDeployment();
  const creatorRegistryAddress = await creatorRegistry.getAddress();

  console.log("✅ CreatorRegistry deployed to:", creatorRegistryAddress);

  // Save deployment info
  const deploymentInfo = {
    network: "sonic-testnet",
    contract: "CreatorRegistry",
    address: creatorRegistryAddress,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    chainId: 14601
  };

  console.log("📋 Deployment info:", JSON.stringify(deploymentInfo, null, 2));

  // Verify contract on explorer (optional)
  console.log("🔍 Waiting for block confirmation...");
  await creatorRegistry.deploymentTransaction().wait(5);

  console.log("🎉 Deployment completed successfully!");
  console.log("📜 Contract address:", creatorRegistryAddress);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });