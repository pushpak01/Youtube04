// scripts/deploy-fixed-paymaster.js
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 ===== DEPLOYING CORRECTED SONIC PAYMASTER =====\n");

  // Configuration
  const ENTRY_POINT = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";
  const FACTORY = "0xB57b26dF27834372C5332Ddb22003B0e14e4898e";

  console.log("📋 Configuration:");
  console.log("   EntryPoint:", ENTRY_POINT);
  console.log("   Factory:", FACTORY);
  console.log();

  // Get deployer
  const [deployer] = await hre.ethers.getSigners();
  console.log("👤 Deployer:", deployer.address);
  console.log("💰 Balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)), "ETH");
  console.log();

  // Step 1: Compile to ensure contract is correct
  console.log("🔧 Step 1: Compiling contract...");
  try {
    await hre.run("compile");
    console.log("✅ Compilation successful");
  } catch (error) {
    console.log("❌ Compilation failed:", error.message);
    return;
  }

  // Step 2: Deploy
  console.log("\n📦 Step 2: Deploying SonicPaymaster...");
  const SonicPaymaster = await hre.ethers.getContractFactory("SonicPaymaster");

  console.log("   Deploying with constructor args:", { ENTRY_POINT, FACTORY });
  const paymaster = await SonicPaymaster.deploy(ENTRY_POINT, FACTORY);
  await paymaster.waitForDeployment();

  const paymasterAddress = await paymaster.getAddress();
  console.log("✅ SonicPaymaster deployed to:", paymasterAddress);
  console.log("   Transaction hash:", paymaster.deploymentTransaction()?.hash);
  console.log();

  // Step 3: Verify bytecode has correct functions
  console.log("🔍 Step 3: Verifying bytecode...");
  const code = await hre.ethers.provider.getCode(paymasterAddress);

  const requiredFunctions = {
    "_validatePaymasterUserOp": "ee219423",
    "_postOp": "183bb085",
    "entryPoint": "a6af9565",
    "owner": "8da5cb5b",
    "trustedFactory": "b269f0c2"
  };

  console.log("   Code size:", (code.length - 2) / 2, "bytes");
  console.log("   Function verification:");

  let allPresent = true;
  for (const [func, selector] of Object.entries(requiredFunctions)) {
    const present = code.includes(selector);
    console.log(`     0x${selector}: ${func} ${present ? "✅" : "❌"}`);
    if (!present) allPresent = false;
  }

  if (!allPresent) {
    console.log("\n❌ MISSING REQUIRED FUNCTIONS!");
    console.log("   The deployed contract is not a valid ERC-4337 paymaster.");
    console.log("   Check your SonicPaymaster.sol file.");
    return;
  }

  console.log("\n🎉 All required functions present!");

  // Step 4: Verify contract state
  console.log("\n📊 Step 4: Verifying contract state...");
  const entryPoint = await paymaster.entryPoint();
  const owner = await paymaster.owner();
  const trustedFactoryAddr = await paymaster.trustedFactory();

  console.log("   EntryPoint:", entryPoint);
  console.log("   Owner:", owner);
  console.log("   Trusted Factory:", trustedFactoryAddr);
  console.log("   All matches:",
    entryPoint.toLowerCase() === ENTRY_POINT.toLowerCase() &&
    owner.toLowerCase() === deployer.address.toLowerCase() &&
    trustedFactoryAddr.toLowerCase() === FACTORY.toLowerCase()
    ? "✅" : "❌"
  );

  // Step 5: Add deposit
  console.log("\n💰 Step 5: Adding deposit...");
  const depositAmount = hre.ethers.parseEther("0.5");
  console.log(`   Adding ${hre.ethers.formatEther(depositAmount)} ETH...`);

  const depositTx = await paymaster.addDeposit({ value: depositAmount });
  await depositTx.wait();

  const deposit = await paymaster.getDeposit();
  console.log(`✅ Deposit added: ${hre.ethers.formatEther(deposit)} ETH`);
  console.log("   Transaction hash:", depositTx.hash);

  // Step 6: Update environment files
  console.log("\n📝 Step 6: Updating environment files...");

  const envFiles = [
    path.join(__dirname, "../.env.local"),
    path.join(__dirname, "../.env")
  ];

  for (const envFile of envFiles) {
    if (fs.existsSync(envFile)) {
      try {
        let content = fs.readFileSync(envFile, "utf8");

        // Replace all paymaster addresses
        const lines = content.split("\n");
        const updatedLines = lines.map(line => {
          if (line.startsWith("SONIC_PAYMASTER_ADDRESS=")) {
            return `SONIC_PAYMASTER_ADDRESS=${paymasterAddress}`;
          }
          if (line.startsWith("NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS=")) {
            return `NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS=${paymasterAddress}`;
          }
          return line;
        });

        fs.writeFileSync(envFile, updatedLines.join("\n"));
        console.log(`✅ Updated: ${path.basename(envFile)}`);
      } catch (error) {
        console.log(`❌ Could not update ${envFile}: ${error.message}`);
      }
    }
  }

  // Step 7: Create verification script
  console.log("\n🔧 Step 7: Creating verification script...");
  const verifyScript = `// scripts/verify-deployment.js
const { ethers } = require("ethers");

async function verify() {
  const provider = new ethers.JsonRpcProvider("https://rpc.testnet.soniclabs.com");
  const address = "${paymasterAddress}";
  const ENTRY_POINT = "${ENTRY_POINT}";
  const FACTORY = "${FACTORY}";

  console.log("🔍 Verifying SonicPaymaster deployment...\\n");

  // 1. Check bytecode
  const code = await provider.getCode(address);
  console.log("📊 Bytecode Analysis:");
  console.log("   Contract deployed:", code !== "0x" ? "✅ YES" : "❌ NO");
  console.log("   Code size:", (code.length - 2) / 2, "bytes");

  // 2. Check required functions
  const requiredFunctions = [
    { name: "_validatePaymasterUserOp", selector: "ee219423" },
    { name: "_postOp", selector: "183bb085" },
    { name: "entryPoint()", selector: "a6af9565" },
    { name: "owner()", selector: "8da5cb5b" },
    { name: "trustedFactory", selector: "b269f0c2" },
    { name: "addDeposit()", selector: "b0d691fe" }
  ];

  console.log("\\n🔑 Function Verification:");
  requiredFunctions.forEach(func => {
    const present = code.includes(func.selector);
    console.log(\`   \${func.name}: \${present ? "✅ Present" : "❌ Missing"} (0x\${func.selector})\`);
  });

  // 3. Check contract state via ABI calls
  console.log("\\n📊 Contract State Verification:");

  const abi = [
    "function entryPoint() view returns (address)",
    "function owner() view returns (address)",
    "function trustedFactory() view returns (address)",
    "function getDeposit() view returns (uint256)"
  ];

  try {
    const contract = new ethers.Contract(address, abi, provider);

    const [entryPointAddr, ownerAddr, factoryAddr, deposit] = await Promise.all([
      contract.entryPoint(),
      contract.owner(),
      contract.trustedFactory(),
      contract.getDeposit()
    ]);

    console.log(\`   EntryPoint: \${entryPointAddr}\`);
    console.log(\`     Expected: \${ENTRY_POINT}\`);
    console.log(\`     Match: \${entryPointAddr.toLowerCase() === ENTRY_POINT.toLowerCase() ? "✅" : "❌"}\`);

    console.log(\`\\n   Owner: \${ownerAddr}\`);

    console.log(\`\\n   Trusted Factory: \${factoryAddr}\`);
    console.log(\`     Expected: \${FACTORY}\`);
    console.log(\`     Match: \${factoryAddr.toLowerCase() === FACTORY.toLowerCase() ? "✅" : "❌"}\`);

    console.log(\`\\n   Deposit: \${ethers.formatEther(deposit)} ETH\`);
    console.log(\`     Status: \${deposit > 0 ? "✅ Has deposit" : "❌ No deposit"}\`);

  } catch (error) {
    console.log(\`   ❌ Could not read contract state: \${error.message}\`);
  }

  // 4. Final verdict
  console.log("\\n" + "=".repeat(50));
  const hasValidate = code.includes("ee219423");
  const hasPostOp = code.includes("183bb085");

  if (hasValidate && hasPostOp) {
    console.log("🎉 SUCCESS: Valid ERC-4337 Paymaster deployed!");
    console.log("🚀 Ready for gasless transactions!");
  } else {
    console.log("❌ FAILURE: Not a valid ERC-4337 Paymaster!");
    console.log("   Missing critical functions.");
  }
  console.log("=".repeat(50));
}

verify().catch(console.error);`;

  fs.writeFileSync(
    path.join(__dirname, "verify-deployment.js"),
    verifyScript
  );
  console.log("✅ Created: scripts/verify-deployment.js");

  // Final summary
  console.log("\n" + "=".repeat(60));
  console.log("🎉 DEPLOYMENT COMPLETE!");
  console.log("=".repeat(60));
  console.log("\n📋 NEW PAYMASTER ADDRESS:");
  console.log(`   ${paymasterAddress}`);
  console.log("\n🚀 NEXT STEPS:");
  console.log("   1. Run verification: node scripts/verify-deployment.js");
  console.log("   2. Restart Next.js dev server (important!)");
  console.log("   3. Test gasless profile creation");
  console.log("\n⚠️  IMPORTANT: Old paymaster is broken and should not be used.");
  console.log("   Make sure ALL references use the new address above.");
}

main().catch(console.error);