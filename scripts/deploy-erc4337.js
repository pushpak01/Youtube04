const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Starting ERC-4337 deployment on Sonic Testnet...");

  const [deployer] = await ethers.getSigners();
  console.log("📝 Sonic Deployer:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("💰 Sonic Balance:", ethers.formatEther(balance), "S tokens");

  // 1. Deploy EntryPoint (ERC-4337 Standard) to Sonic
  console.log("\n📦 Deploying EntryPoint to Sonic...");
  const EntryPoint = await ethers.getContractFactory("EntryPoint");
  const entryPoint = await EntryPoint.deploy();
  await entryPoint.waitForDeployment();
  const entryPointAddress = await entryPoint.getAddress();
  console.log("✅ Sonic EntryPoint deployed:", entryPointAddress);

  // 2. Deploy SonicAccountFactory to Sonic
  console.log("\n📦 Deploying SonicAccountFactory to Sonic...");
  const SonicAccountFactory = await ethers.getContractFactory("SonicAccountFactory");
  const sonicAccountFactory = await SonicAccountFactory.deploy(entryPointAddress);
  await sonicAccountFactory.waitForDeployment();
  const sonicAccountFactoryAddress = await sonicAccountFactory.getAddress();
  console.log("✅ SonicAccountFactory deployed:", sonicAccountFactoryAddress);

  // 3. Deploy SonicPaymaster to Sonic
  console.log("\n📦 Deploying SonicPaymaster to Sonic...");
  const SonicPaymaster = await ethers.getContractFactory("SonicPaymaster");
  const sonicPaymaster = await SonicPaymaster.deploy(entryPointAddress, deployer.address);
  await sonicPaymaster.waitForDeployment();
  const sonicPaymasterAddress = await sonicPaymaster.getAddress();
  console.log("✅ SonicPaymaster deployed:", sonicPaymasterAddress);

  // 4. Deposit initial S tokens to SonicPaymaster for gas sponsorship
  console.log("\n💰 Depositing S tokens to SonicPaymaster...");
  const depositAmount = ethers.parseEther("0.1"); // 0.1 S tokens
  const depositTx = await sonicPaymaster.deposit({ value: depositAmount });
  await depositTx.wait();
  console.log(`✅ Deposited ${ethers.formatEther(depositAmount)} S tokens to SonicPaymaster`);

  // 5. Whitelist UserProfile contract with SonicPaymaster (optional)
  const userProfileAddress = process.env.PROFILE_CONTRACT_ADDRESS;
  if (userProfileAddress && userProfileAddress !== "0x0000000000000000000000000000000000000000") {
    console.log("\n⚙️ Configuring SonicPaymaster...");
    await sonicPaymaster.whitelistContract(userProfileAddress);
    console.log("✅ Whitelisted UserProfile on Sonic:", userProfileAddress);
  }

  // Save deployment info
  const network = await ethers.provider.getNetwork();
  const deploymentInfo = {
    network: "sonicTestnet",
    chainId: network.chainId.toString(),
    chainName: "Sonic Testnet",
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    sonicNativeToken: "S",
    contracts: {
      entryPoint: entryPointAddress,
      sonicAccountFactory: sonicAccountFactoryAddress,
      sonicPaymaster: sonicPaymasterAddress,
      userProfile: userProfileAddress || "Not set in env"
    },
    config: {
      paymasterDeposit: ethers.formatEther(depositAmount) + " S tokens",
      maxGasPerUserOp: "500000",
      maxValuePerUserOp: "0.01 S tokens"
    }
  };

  // Save to file
  const deploymentsDir = path.join(__dirname, '..', 'deployments');
  const networkDir = path.join(deploymentsDir, network.name);

  if (!fs.existsSync(networkDir)) {
    fs.mkdirSync(networkDir, { recursive: true });
  }

  const deploymentFile = path.join(networkDir, 'sonic-erc4337-deployment.json');
  fs.writeFileSync(deploymentFile, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n💾 Sonic deployment info saved to:", deploymentFile);

  // Generate .env.local updates
  console.log("\n📝 UPDATE YOUR .env.local FILE:");
  console.log("=".repeat(50));
  console.log(`# Sonic ERC-4337 Deployment`);
  console.log(`SONIC_ENTRY_POINT_ADDRESS="${entryPointAddress}"`);
  console.log(`SONIC_ACCOUNT_FACTORY_ADDRESS="${sonicAccountFactoryAddress}"`);
  console.log(`SONIC_PAYMASTER_ADDRESS="${sonicPaymasterAddress}"`);
  console.log(`# Optional: UserProfile contract (if deployed separately)`);
  console.log(`# SONIC_USER_PROFILE_ADDRESS="${userProfileAddress || ''}"`);
  console.log("=".repeat(50));

  console.log("\n🎉 SONIC ERC-4337 DEPLOYMENT COMPLETE!");
  console.log("=".repeat(50));
  console.log("📋 SONIC-SPECIFIC NEXT STEPS:");
  console.log("");
  console.log("1. ✅ Fund SonicPaymaster with S tokens:");
  console.log(`   Address: ${sonicPaymasterAddress}`);
  console.log(`   Network: Sonic Testnet (Chain ID: 14601)`);
  console.log(`   Token: S (native Sonic token)`);
  console.log("");
  console.log("2. ✅ Update frontend configuration:");
  console.log(`   Update utils/sonic/crypto.js with new addresses`);
  console.log(`   Update components to use Sonic-specific contracts`);
  console.log("");
  console.log("3. 🔍 Verify contracts on Sonicscan:");
  console.log(`   npx hardhat verify --network sonicTestnet ${entryPointAddress}`);
  console.log(`   npx hardhat verify --network sonicTestnet ${sonicAccountFactoryAddress} ${entryPointAddress}`);
  console.log(`   npx hardhat verify --network sonicTestnet ${sonicPaymasterAddress} "${entryPointAddress}" "${deployer.address}"`);
  console.log("");
  console.log("4. 🧪 Test Sonic Smart Accounts:");
  console.log(`   Use scripts/test-sonic-account.js`);
  console.log(`   Test password-based wallet creation`);
  console.log(`   Test gas sponsorship with SonicPaymaster`);
  console.log("=".repeat(50));

  return deploymentInfo;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Sonic deployment failed:", error);
    process.exit(1);
  });