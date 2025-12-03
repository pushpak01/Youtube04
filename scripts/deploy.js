// scripts/deploy.js - OPTIMIZED VERSION
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// Helper function to safely serialize BigInt values
function safeStringify(obj, indent = 2) {
  const replacer = (key, value) => {
    if (typeof value === 'bigint') {
      return value.toString();
    }
    return value;
  };
  return JSON.stringify(obj, replacer, indent);
}

async function main() {
  console.log("🚀 Starting UserProfile contract deployment...");

  const [deployer] = await ethers.getSigners();
  console.log("📝 Deployer:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("💰 Balance:", ethers.formatEther(balance), "SONIC");

  if (balance === 0n) {
    throw new Error("❌ Insufficient balance for deployment");
  }

  // SIMPLIFIED: Use exact contract name from your file
  const contractName = "UserProfile";
  console.log(`📄 Deploying contract: ${contractName}`);

  try {
    const ContractFactory = await ethers.getContractFactory(contractName);

    // Deploy the contract
    console.log("🛠️ Deploying...");
    const contract = await ContractFactory.deploy();

    console.log("📮 Tx hash:", contract.deploymentTransaction().hash);
    console.log("⏳ Waiting for deployment...");

    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    console.log("✅ Contract deployed!");
    console.log("📌 Address:", contractAddress);

    // Wait for confirmations
    const receipt = await contract.deploymentTransaction().wait(2);
    console.log("✅ Confirmed in block:", receipt.blockNumber);
    console.log("⛽ Gas used:", receipt.gasUsed.toString());

    // Save deployment info
    const deploymentInfo = {
      network: network.name,
      chainId: (await ethers.provider.getNetwork()).chainId.toString(),
      contractName: contractName,
      contractAddress: contractAddress,
      deployer: deployer.address,
      transactionHash: contract.deploymentTransaction().hash,
      blockNumber: receipt.blockNumber.toString(),
      timestamp: new Date().toISOString(),
      gasUsed: receipt.gasUsed.toString()
    };

    // Save to deployments directory
    const deploymentsDir = path.join(__dirname, '..', 'deployments');
    if (!fs.existsSync(deploymentsDir)) {
      fs.mkdirSync(deploymentsDir, { recursive: true });
    }

    // Create network-specific directory
    const networkDir = path.join(deploymentsDir, network.name);
    if (!fs.existsSync(networkDir)) {
      fs.mkdirSync(networkDir, { recursive: true });
    }

    // Save deployment file
    const deploymentFile = path.join(networkDir, 'UserProfile.json');
    fs.writeFileSync(deploymentFile, safeStringify(deploymentInfo, 2));
    console.log("💾 Deployment info saved to:", deploymentFile);

    // Also save a latest reference
    const latestFile = path.join(deploymentsDir, 'latest-deployment.json');
    fs.writeFileSync(latestFile, safeStringify({
      ...deploymentInfo,
      deploymentFile: deploymentFile
    }, 2));

    console.log("\n🎉 DEPLOYMENT SUCCESSFUL!");
    console.log("=".repeat(50));
    console.log("📋 NEXT STEPS:");
    console.log(`1. Add to .env.local:`);
    console.log(`   PROFILE_CONTRACT_ADDRESS=${contractAddress}`);
    console.log("");
    console.log("2. Verify contract:");
    console.log(`   npx hardhat verify --network sonic-testnet ${contractAddress}`);
    console.log("");
    console.log("3. Test the contract functions");
    console.log("=".repeat(50));

    return { contractAddress, contractName };

  } catch (error) {
    console.error("❌ Deployment failed:", error.message);

    // More specific error handling
    if (error.message.includes("contract name") || error.message.includes("not found")) {
      console.log("\n🔍 Available contracts in artifacts/contracts/:");
      const contractsDir = path.join(__dirname, '..', 'artifacts', 'contracts');
      if (fs.existsSync(contractsDir)) {
        const files = fs.readdirSync(contractsDir);
        files.forEach(file => {
          if (file.endsWith('.sol')) {
            console.log(`   - ${file.replace('.sol', '')}`);
          }
        });
      }
    }

    throw error;
  }
}

// Execute deployment
main()
  .then(({ contractAddress, contractName }) => {
    console.log(`\n✨ ${contractName} deployed to: ${contractAddress}`);
  })
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });