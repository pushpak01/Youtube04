#!/usr/bin/env node

const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Starting UserProfile contract deployment...\n");

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  const provider = hre.ethers.provider;

  console.log("📋 Deployment Details:");
  console.log(`   Network: ${hre.network.name}`);
  console.log(`   Deployer: ${deployer.address}`);

  // Get balance using provider
  const balance = await provider.getBalance(deployer.address);
  console.log(`   Balance: ${hre.ethers.formatEther(balance)} S\n`);

  // Check if already deployed
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  const networkName = hre.network.name;
  const deploymentFile = path.join(deploymentsDir, networkName, "UserProfile.json");

  if (fs.existsSync(deploymentFile)) {
    const existingDeployment = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
    console.log(`⚠️  UserProfile already deployed on ${networkName}:`);
    console.log(`   Address: ${existingDeployment.address}`);
    console.log(`   Transaction: ${existingDeployment.transactionHash}`);
    console.log(`   Block: ${existingDeployment.blockNumber}`);

    const confirm = await askConfirmation("Do you want to deploy a new contract?");
    if (!confirm) {
      console.log("✅ Deployment cancelled.");
      return;
    }
  }

  // Create deployments directory if it doesn't exist
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const networkDir = path.join(deploymentsDir, networkName);
  if (!fs.existsSync(networkDir)) {
    fs.mkdirSync(networkDir, { recursive: true });
  }

  // Deploy UserProfile contract
  console.log("📦 Compiling UserProfile contract...");
  const UserProfile = await hre.ethers.getContractFactory("UserProfile");

  console.log("🚀 Deploying UserProfile contract...");
  const userProfile = await UserProfile.deploy();

  console.log("⏳ Waiting for deployment confirmation...");
  await userProfile.waitForDeployment();

  const address = await userProfile.getAddress();
  const tx = userProfile.deploymentTransaction();
  const receipt = await tx.wait();

  console.log("\n✅ UserProfile contract deployed successfully!");
  console.log("📋 Contract Details:");
  console.log(`   Address: ${address}`);
  console.log(`   Transaction Hash: ${tx.hash}`);
  console.log(`   Block Number: ${receipt.blockNumber}`);
  console.log(`   Gas Used: ${receipt.gasUsed.toString()}`);

  // Save deployment info
  const deploymentInfo = {
    contractName: "UserProfile",
    address: address,
    transactionHash: tx.hash,
    blockNumber: receipt.blockNumber,
    deployer: deployer.address,
    network: networkName,
    timestamp: Date.now(),
    chainId: Number((await provider.getNetwork()).chainId),
    abi: JSON.parse(UserProfile.interface.formatJson()) // Convert to JSON first
  };

  // Save to network-specific file
  fs.writeFileSync(
    deploymentFile,
    JSON.stringify(deploymentInfo, null, 2)
  );

  // Save to latest deployment file
  fs.writeFileSync(
    path.join(deploymentsDir, "latest-deployment.json"),
    JSON.stringify({
      ...deploymentInfo,
      deployedAt: new Date().toISOString()
    }, null, 2)
  );

  console.log("\n💾 Deployment info saved:");
  console.log(`   ${deploymentFile}`);
  console.log(`   ${path.join(deploymentsDir, "latest-deployment.json")}`);

  // Generate environment file updates
  generateEnvUpdates(address, networkName);

  // Post-deployment checks
  await postDeploymentChecks(userProfile, address, provider);
}

function generateEnvUpdates(address, networkName) {
  console.log("\n📝 Environment variable updates needed:");
  console.log("=".repeat(50));

  if (networkName === "sonicTestnet") {
    console.log(`Add to your .env file:\n`);
    console.log(`PROFILE_CONTRACT_ADDRESS=${address}`);
    console.log(`NEXT_PUBLIC_USER_PROFILE_ADDRESS=${address}`);
  }

  console.log(`\nFor API configuration:\n`);
  console.log(`const PROFILE_CONTRACT_ADDRESS = "${address}";`);
  console.log("\n=".repeat(50));
}

async function postDeploymentChecks(contract, address, provider) {
  console.log("\n🔍 Running post-deployment checks...");

  try {
    // Check contract owner
    const owner = await contract.owner();
    console.log(`   ✅ Contract owner: ${owner}`);

    // Check constants
    const maxNicknameChanges = await contract.MAX_NICKNAME_CHANGES();
    console.log(`   ✅ MAX_NICKNAME_CHANGES: ${Number(maxNicknameChanges)}`);

    const maxBioChanges = await contract.MAX_BIO_CHANGES();
    console.log(`   ✅ MAX_BIO_CHANGES: ${Number(maxBioChanges)}`);

    const maxNicknameLength = await contract.MAX_NICKNAME_LENGTH();
    console.log(`   ✅ MAX_NICKNAME_LENGTH: ${Number(maxNicknameLength)}`);

    const maxProfilePictures = await contract.MAX_PROFILE_PICTURES();
    console.log(`   ✅ MAX_PROFILE_PICTURES: ${Number(maxProfilePictures)}`);

    // Check contract code
    const code = await provider.getCode(address);
    console.log(`   ✅ Contract code size: ${code.length} bytes`);

    console.log("\n✅ All post-deployment checks passed!");

  } catch (error) {
    console.log("⚠️  Some post-deployment checks failed:", error.message);
  }
}

async function askConfirmation(question) {
  const readline = require('readline').createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    readline.question(`${question} (y/N): `, (answer) => {
      readline.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

// Run deployment
main()
  .then(() => {
    console.log("\n🎉 Deployment script completed successfully!");
    console.log("Next steps:");
    console.log("1. Update your .env file with the new contract address");
    console.log("2. Restart your application if needed");
    console.log("3. Test the contract with a sample transaction");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);

    // Provide helpful error messages
    if (error.message.includes("insufficient funds")) {
      console.log("\n💡 Solution: Fund your deployer account with testnet SONIC tokens");
      console.log("   Get testnet tokens from: https://faucet.soniclabs.com/");
    } else if (error.message.includes("network")) {
      console.log("\n💡 Solution: Check your network configuration in hardhat.config.js");
    } else if (error.message.includes("nonce")) {
      console.log("\n💡 Solution: Wait a moment and try again, or reset your nonce");
    } else if (error.message.includes("gas")) {
      console.log("\n💡 Solution: Increase gas limit or gas price in hardhat.config.js");
    }

    process.exit(1);
  });