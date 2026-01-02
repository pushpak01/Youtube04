// SPDX-License-Identifier: MIT
import { ethers } from "ethers";

/* ================================================================
   ENV CONFIGURATION
================================================================ */
const ENTRY_POINT = process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS;
const FACTORY = process.env.NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS;
const PAYMASTER = process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS;
const RPC_URL = process.env.NEXT_PUBLIC_SONIC_RPC || "https://rpc.testnet.soniclabs.com";
const CHAIN_ID = 14601;

console.log("🔧 ERC4337 Config Loaded:");
console.log("   EntryPoint:", ENTRY_POINT);
console.log("   Factory:", FACTORY);
console.log("   Paymaster:", PAYMASTER);
console.log("   RPC URL:", RPC_URL);
console.log("   Chain ID:", CHAIN_ID.toString());

/* ================================================================
   PROVIDER SETUP
================================================================ */
export const sonicProvider = new ethers.JsonRpcProvider(RPC_URL);

/* ================================================================
   UTILITY FUNCTIONS
================================================================ */

/**
 * ✅ Ensure string has exactly one 0x prefix
 */
function ensureSingle0x(input) {
  if (!input || input === "0x" || input === "") {
    return "0x";
  }

  let cleaned = input;
  while (cleaned.startsWith('0x')) {
    cleaned = cleaned.slice(2);
  }

  return '0x' + cleaned;
}

/**
 * Remove 0x prefix if present
 */
function remove0x(input) {
  if (!input || input === "0x") return "";
  return input.startsWith('0x') ? input.slice(2) : input;
}

export function normalizeAddress(addr) {
  if (!addr || !ethers.isAddress(addr)) return addr;
  return ethers.getAddress(addr).toLowerCase();
}

const NORMALIZED_ENTRY_POINT = normalizeAddress(ENTRY_POINT);
const NORMALIZED_FACTORY = normalizeAddress(FACTORY);
const NORMALIZED_PAYMASTER = normalizeAddress(PAYMASTER);

console.log("✅ Normalized Addresses:");
console.log("   EntryPoint:", NORMALIZED_ENTRY_POINT);
console.log("   Factory:", NORMALIZED_FACTORY);
console.log("   Paymaster:", NORMALIZED_PAYMASTER);

/* ================================================================
   CONSTANTS & UTILITIES
================================================================ */
const FACTORY_FULL_ABI = [
  "function createAccount(address owner, uint256 salt) returns (address)",
  "function getAddress(address owner, uint256 salt) view returns (address)",
  "function getInitCode(address owner, uint256 salt) view returns (bytes memory)",
  "function accountExists(address owner, uint256 salt) view returns (bool)",
  "function sonicAccountImplementation() view returns (address)",
  "function entryPoint() view returns (address)"
];

const ENTRY_POINT_ABI = [
  "function getNonce(address sender,uint192 key) view returns (uint256)",
  "function getUserOpHash(tuple(address sender, uint256 nonce, bytes initCode, bytes callData, uint256 callGasLimit, uint256 verificationGasLimit, uint256 preVerificationGas, uint256 maxFeePerGas, uint256 maxPriorityFeePerGas, bytes paymasterAndData, bytes signature) userOp) external view returns (bytes32)",
  "function balanceOf(address account) view returns (uint256)"
];

/* ================================================================
   CORE FUNCTIONS
================================================================ */

/**
 * ✅ Consistent salt calculation with counter support
 */
function ownerSalt(owner, counter = 0) {
  const normalized = normalizeAddress(owner);
  const hash = ethers.keccak256(ethers.solidityPacked(
    ["address", "uint256"],
    [normalized, counter]
  ));
  const hashBigInt = BigInt(hash);
  return hashBigInt & 0xFFFFFFFFFFFFFFFFn;
}

/**
 * ✅ NEW: Build correct initCode for Factory
 */
async function buildCorrectInitCode(owner, salt) {
  const normalizedOwner = normalizeAddress(owner);

  console.log("🔨 Building correct initCode for Factory...");

  // Method 1: Try to get initCode from factory directly
  try {
    const factory = new ethers.Contract(NORMALIZED_FACTORY, FACTORY_FULL_ABI, sonicProvider);
    const initCodeFromFactory = await factory.getInitCode(normalizedOwner, salt);

    console.log("✅ Got initCode from factory.getInitCode()");
    console.log("   Length:", initCodeFromFactory.length, "chars");
    console.log("   First 50 chars:", initCodeFromFactory.substring(0, 50) + "...");

    return initCodeFromFactory;
  } catch (error) {
    console.log("⚠️ factory.getInitCode failed, building manually...", error.message);
  }

  // Method 2: Build manually
  const factory = new ethers.Contract(NORMALIZED_FACTORY, FACTORY_FULL_ABI, sonicProvider);
  const createCalldata = factory.interface.encodeFunctionData("createAccount", [normalizedOwner, salt]);

  // Format MUST be: factoryAddress + createCalldata
  const factoryHex = remove0x(NORMALIZED_FACTORY);
  const calldataHex = remove0x(createCalldata);
  const initCodeNoPrefix = factoryHex + calldataHex;

  const manualInitCode = '0x' + initCodeNoPrefix;

  console.log("✅ Built initCode manually:");
  console.log("   Factory:", NORMALIZED_FACTORY);
  console.log("   Calldata:", createCalldata.substring(0, 50) + "...");
  console.log("   Total length:", manualInitCode.length, "chars");

  return manualInitCode;
}

/**
 * ✅ FIXED: Get correct smart account address
 */
async function getCorrectSmartAccountAddress(owner, counter = 0) {
  const normalizedOwner = normalizeAddress(owner);
  const salt = ownerSalt(normalizedOwner, counter);

  console.log("🎯 Getting smart account address from Factory...");
  console.log("   Owner:", normalizedOwner);
  console.log("   Salt:", salt.toString());
  console.log("   Counter:", counter);

  try {
    const factory = new ethers.Contract(NORMALIZED_FACTORY, FACTORY_FULL_ABI, sonicProvider);

    // Method 1: Use factory's getAddress function (most reliable)
    const address = await factory.getAddress(normalizedOwner, salt);

    if (address === ethers.ZeroAddress) {
      console.warn("⚠️ Factory returned zero address, calculating manually...");

      // Method 2: Manual CREATE2 calculation
      // First, get the initCode that factory would use
      const initCode = await buildCorrectInitCode(owner, salt);
      const initCodeHash = ethers.keccak256(initCode);

      // Calculate CREATE2 address
      const create2Hash = ethers.keccak256(
        ethers.solidityPacked(
          ["bytes1", "address", "bytes32", "bytes32"],
          ["0xFF", NORMALIZED_FACTORY, ethers.toBeHex(salt, 32), initCodeHash]
        )
      );

      const manualAddress = ethers.getAddress(ethers.dataSlice(create2Hash, 12));
      console.log("✅ Manual CREATE2 address:", manualAddress);
      return normalizeAddress(manualAddress);
    }

    console.log("✅ Factory returned address:", address);
    return normalizeAddress(address);

  } catch (error) {
    console.error("❌ Factory.getAddress failed:", error.message);

    // Fallback: Try to call EntryPoint's getSenderAddress
    console.log("🔄 Falling back to EntryPoint.getSenderAddress...");

    // First, build the initCode correctly
    const initCode = await buildCorrectInitCode(owner, salt);

    const entryPoint = new ethers.Contract(
      NORMALIZED_ENTRY_POINT,
      ['function getSenderAddress(bytes) view returns (address)'],
      sonicProvider
    );

    try {
      const address = await entryPoint.getSenderAddress.staticCall(initCode);
      console.log("✅ EntryPoint returned direct:", address);
      return normalizeAddress(address);
    } catch (epError) {
      if (epError.data && epError.data.startsWith('0x6ca7b806')) {
        const correctAddress = '0x' + epError.data.slice(34);
        console.log("✅ Extracted from EntryPoint error:", correctAddress);
        return normalizeAddress(correctAddress);
      }
      throw new Error(`Cannot determine smart account address: ${epError.message}`);
    }
  }
}

/**
 * ✅ FIXED: Get initCode with counter support
 */
async function getInitCodeIfNeeded(owner, counter = 0) {
  const normalizedOwner = normalizeAddress(owner);
  const salt = ownerSalt(normalizedOwner, counter);

  console.log("\n🔍 Checking if account needs deployment...");
  console.log("   Counter:", counter);
  console.log("   Salt:", salt.toString());

  // First check if account already exists via factory
  try {
    const factory = new ethers.Contract(NORMALIZED_FACTORY, FACTORY_FULL_ABI, sonicProvider);
    const exists = await factory.accountExists(normalizedOwner, salt);

    if (exists) {
      console.log("📦 Account already deployed (factory confirms)");
      return { initCode: "0x", salt: salt, counter: counter };
    }
  } catch (error) {
    console.log("⚠️ Could not check via factory.accountExists:", error.message);
  }

  // Fallback: Check code at address
  const predictedAddress = await getCorrectSmartAccountAddress(owner, counter);
  const code = await sonicProvider.getCode(predictedAddress);

  if (code !== "0x" && code.length > 2) {
    console.log("📦 Account already deployed (code exists)");
    return { initCode: "0x", salt: salt, counter: counter };
  }

  console.log("🏗️ Account needs deployment");

  // Get the correct initCode
  const initCode = await buildCorrectInitCode(owner, salt);

  // Verify initCode format
  console.log("🔍 Verifying initCode format:");

  // Check it starts with factory address
  if (!initCode.toLowerCase().startsWith(NORMALIZED_FACTORY.toLowerCase())) {
    console.error("❌ initCode does not start with factory address!");
    console.error("   Expected start:", NORMALIZED_FACTORY.toLowerCase());
    console.error("   Actual start:", initCode.substring(0, 42).toLowerCase());
    throw new Error("Invalid initCode format");
  }

  console.log("✅ initCode format verified");
  console.log("   Factory address matches:", initCode.substring(0, 42).toLowerCase() === NORMALIZED_FACTORY.toLowerCase());

  return { initCode, salt, counter };
}

/**
 * ✅ Build UserOp with paymaster placeholder - FIXED FOR SONIC
 */
async function buildUserOp({ owner, initCode, callData, salt, counter = 0 }) {
  const normalizedOwner = normalizeAddress(owner);

  console.log("\n🔧 Building UserOp:");
  console.log("   Owner:", normalizedOwner);
  console.log("   Has initCode:", initCode !== "0x" && initCode !== "");
  console.log("   Counter:", counter);

  // CRITICAL: If we have initCode, it MUST start with factory address
  if (initCode && initCode !== "0x" && initCode !== "") {
    if (!initCode.toLowerCase().startsWith(NORMALIZED_FACTORY.toLowerCase())) {
      console.error("❌ FATAL: initCode does not start with factory address!");
      console.error("   Factory:", NORMALIZED_FACTORY);
      console.error("   initCode start:", initCode.substring(0, 42));
      throw new Error("Invalid initCode: must start with factory address");
    }
    console.log("✅ initCode format validated");
  }

  // Get the sender address
  const sender = await getCorrectSmartAccountAddress(owner, counter);
  console.log("   Sender (predicted):", sender);

  // Validate sender is not zero
  if (sender === ethers.ZeroAddress || sender === "0x0000000000000000000000000000000000000000") {
    console.error("❌ SENDER IS ZERO ADDRESS - Cannot proceed!");
    console.error("   This means factory CREATE2 calculation failed.");
    throw new Error("Smart account address is zero");
  }

  // Get nonce - FIXED VERSION
  console.log("\n🔢 Getting nonce for sender:", sender);
  const epIface = new ethers.Interface(ENTRY_POINT_ABI);

  let nonce;
  try {
    const nonceData = epIface.encodeFunctionData("getNonce", [sender, 0]);
    const nonceBytes = await sonicProvider.call({
      to: NORMALIZED_ENTRY_POINT,
      data: nonceData
    });

    if (nonceBytes === '0x') {
      console.log("⚠️ Empty nonce response, using 0");
      nonce = 0n;
    } else {
      nonce = BigInt(nonceBytes);
      console.log("✅ Got nonce from EntryPoint:", nonce.toString());
    }
  } catch (nonceError) {
    console.log("❌ Failed to get nonce:", nonceError.message);
    console.log("   Using nonce 0");
    nonce = 0n;
  }

  // ✅ FIXED: Use Sonic MINIMUM gas prices (55 GWei + 1 wei)
  console.log("\n⛽ SONIC GAS PRICE CALCULATION:");
  console.log("   Sonic requirements:");
  console.log("   - Minimum base fee: 50 GWei");
  console.log("   - 10% buffer required: +5 GWei");
  console.log("   - Total minimum: 55 GWei");
  console.log("   - Priority fee: 1 wei");

  // Try to get current gas price
  let currentGasPriceGwei = 0;
  try {
    const gasPriceHex = await sonicProvider.send("eth_gasPrice", []);
    const currentGasPrice = BigInt(gasPriceHex);
    currentGasPriceGwei = Number(ethers.formatUnits(currentGasPrice, "gwei"));
    console.log(`   Current eth_gasPrice: ${currentGasPriceGwei.toFixed(2)} gwei`);
  } catch (error) {
    console.log("   Could not fetch gas price:", error.message);
  }

  // Sonic minimum: 50 GWei base fee + 10% buffer = 55 GWei
  const SONIC_MIN_BASE_FEE_GWEI = 55;

  // Priority fee is always 1 wei for Sonic
  const maxPriorityFeePerGas = 1n; // 1 wei

  let baseFeeToUse;
  if (currentGasPriceGwei >= SONIC_MIN_BASE_FEE_GWEI) {
    console.log(`   ✅ Current gas price (${currentGasPriceGwei.toFixed(2)} gwei) meets Sonic minimum`);
    baseFeeToUse = ethers.parseUnits(currentGasPriceGwei.toFixed(0), "gwei");
  } else {
    console.log(`   ⚠️ Current gas price (${currentGasPriceGwei.toFixed(2)} gwei) < Sonic minimum ${SONIC_MIN_BASE_FEE_GWEI} gwei`);
    console.log(`   🎯 Using Sonic minimum: ${SONIC_MIN_BASE_FEE_GWEI} gwei`);
    baseFeeToUse = ethers.parseUnits(SONIC_MIN_BASE_FEE_GWEI.toString(), "gwei");
  }

  const maxFeePerGas = baseFeeToUse + maxPriorityFeePerGas;

  console.log("\n   ✅ Final gas settings for Sonic:");
  console.log(`   Base fee (with buffer): ${ethers.formatUnits(baseFeeToUse, "gwei")} gwei`);
  console.log(`   maxFeePerGas: ${ethers.formatUnits(maxFeePerGas, "gwei")} gwei`);
  console.log(`   maxPriorityFeePerGas: ${maxPriorityFeePerGas.toString()} wei (1 wei)`);
  console.log(`   Transaction type: 2 (EIP-1559)`);

  // Gas limits
  const hasInitCode = initCode && initCode !== "0x" && initCode !== "";

  const gasLimits = {
    callGasLimit: hasInitCode ? 4000000n : 1000000n,        // 4M for deployment
    verificationGasLimit: hasInitCode ? 3000000n : 1500000n, // 3M for validation
    preVerificationGas: hasInitCode ? 500000n : 200000n      // 500k pre-verification
  };

  console.log("\n📊 Gas limits:");
  console.log("   callGasLimit:", gasLimits.callGasLimit.toString());
  console.log("   verificationGasLimit:", gasLimits.verificationGasLimit.toString());
  console.log("   preVerificationGas:", gasLimits.preVerificationGas.toString());

  // Ensure single 0x
  const finalInitCode = ensureSingle0x(initCode);
  const finalCallData = ensureSingle0x(callData);

  // PAYMASTER WITH PLACEHOLDER (will be replaced with real signature)
  // Format: paymasterAddress + validUntil + validAfter + signature
  const validUntil = Math.floor(Date.now() / 1000) + 3600;
  const validAfter = Math.floor(Date.now() / 1000);

  const validUntilHex = ethers.toBeHex(validUntil).slice(2).padStart(12, '0');
  const validAfterHex = ethers.toBeHex(validAfter).slice(2).padStart(12, '0');
  const placeholderSig = '00'.repeat(65); // 65 bytes of zeros

  const paymasterAndData = NORMALIZED_PAYMASTER + validUntilHex + validAfterHex + placeholderSig;

  console.log("\n💰 Paymaster placeholder:");
  console.log("   Address:", NORMALIZED_PAYMASTER);
  console.log("   Will add signature later");

  return {
    sender: sender,
    nonce: nonce,
    initCode: finalInitCode,
    callData: finalCallData,
    callGasLimit: gasLimits.callGasLimit,
    verificationGasLimit: gasLimits.verificationGasLimit,
    preVerificationGas: gasLimits.preVerificationGas,
    maxFeePerGas: maxFeePerGas,
    maxPriorityFeePerGas: maxPriorityFeePerGas,
    paymasterAndData: paymasterAndData,
    signature: "0x",
    __debug: { salt, counter }
  };
}

/**
 * ✅ FIXED: Get UserOp hash from EntryPoint
 */
async function getUserOpHash(userOp) {
  console.log("\n🔢 Getting UserOp Hash from EntryPoint...");

  const epIface = new ethers.Interface(ENTRY_POINT_ABI);

  // ✅ CRITICAL FIX: Include ALL fields EXCEPT signature
  const userOpForHash = {
    ...userOp,
    signature: "0x"  // Always empty for hash calculation
  };

  const hashData = epIface.encodeFunctionData("getUserOpHash", [[
    userOpForHash.sender,
    userOpForHash.nonce,
    userOpForHash.initCode,
    userOpForHash.callData,
    userOpForHash.callGasLimit,
    userOpForHash.verificationGasLimit,
    userOpForHash.preVerificationGas,
    userOpForHash.maxFeePerGas,
    userOpForHash.maxPriorityFeePerGas,
    userOpForHash.paymasterAndData,  // ✅ Includes REAL paymaster data
    userOpForHash.signature
  ]]);

  const hashBytes = await sonicProvider.call({
    to: NORMALIZED_ENTRY_POINT,
    data: hashData
  });

  if (hashBytes === '0x') {
    throw new Error('Empty hash response');
  }

  console.log("✅ EntryPoint hash:", hashBytes);
  return hashBytes;
}

/**
 * ✅ FIXED: Update UserOp with paymaster signature AND recalc hash
 */
async function updateUserOpWithPaymasterSignatureAndHash(userOp, paymasterSignature) {
  console.log("\n🔑 Adding paymaster signature and recalculating hash...");

  const validUntil = Math.floor(Date.now() / 1000) + 3600;
  const validAfter = Math.floor(Date.now() / 1000);

  const validUntilHex = ethers.toBeHex(validUntil).slice(2).padStart(12, '0');
  const validAfterHex = ethers.toBeHex(validAfter).slice(2).padStart(12, '0');

  // Remove 0x from signature if present
  const sigHex = paymasterSignature.startsWith('0x') ? paymasterSignature.slice(2) : paymasterSignature;

  const paymasterAndData = NORMALIZED_PAYMASTER + validUntilHex + validAfterHex + sigHex;

  console.log("   Paymaster signature length:", sigHex.length, "chars");
  console.log("   Total paymaster data length:", paymasterAndData.length, "chars");

  // Create updated UserOp with real paymaster
  const updatedUserOp = {
    ...userOp,
    paymasterAndData: paymasterAndData
  };

  // ✅ CRITICAL: Get hash AFTER adding paymaster signature
  const finalHash = await getUserOpHash(updatedUserOp);

  console.log("✅ Paymaster added and hash recalculated");
  return {
    userOp: updatedUserOp,
    userOpHash: finalHash
  };
}

/**
 * ✅ Sign with v=27/28 - FIXED VERSION (USE ONLY Method 2)
 */
async function signUserOpHash(userOpHash, privateKey) {
  console.log("\n✍️  Signing UserOp Hash:");
  console.log("   Hash:", userOpHash.substring(0, 50) + "...");

  const wallet = new ethers.Wallet(privateKey);

  // ✅ ONLY USE Method 2 (signingKey.sign) - we know it works
  const signatureObj = await wallet.signingKey.sign(userOpHash);
  const signature = signatureObj.serialized;

  console.log("✅ Generated signature:", signature.length, "chars");
  console.log("   v value:", signatureObj.v, "(should be 27 or 28)");

  // Verify
  const recovered = ethers.recoverAddress(userOpHash, signature);
  console.log("🔍 Recovered:", recovered);
  console.log("   Expected:", wallet.address);
  console.log("   Match?", recovered.toLowerCase() === wallet.address.toLowerCase() ? "✅ YES" : "❌ NO");

  if (recovered.toLowerCase() !== wallet.address.toLowerCase()) {
    throw new Error("Signature verification failed! Check v value.");
  }

  return signature;
}

/**
 * Check paymaster deposit
 */
async function checkPaymasterDeposit() {
  console.log("\n💰 Checking paymaster deposit...");

  try {
    const epIface = new ethers.Interface(ENTRY_POINT_ABI);

    const balanceData = epIface.encodeFunctionData("balanceOf", [NORMALIZED_PAYMASTER]);
    const balanceBytes = await sonicProvider.call({
      to: NORMALIZED_ENTRY_POINT,
      data: balanceData
    });

    if (balanceBytes !== '0x' && balanceBytes.length >= 66) {
      const deposit = BigInt(balanceBytes);
      console.log("   Paymaster deposit:", ethers.formatEther(deposit), "SONIC");

      const MIN_DEPOSIT = ethers.parseEther("0.5");
      if (deposit >= MIN_DEPOSIT) {
        console.log("   ✅ Deposit sufficient");
      } else {
        console.log(`   ⚠️  Low deposit: ${ethers.formatEther(deposit)} SONIC`);
      }
    }

  } catch (error) {
    console.log("   ❌ Error:", error.message);
  }
}

/**
 * ✅ NEW: Test factory connection
 */
async function testFactoryConnection(owner, counter = 0) {
  console.log("\n🧪 TESTING FACTORY CONNECTION...");

  const normalizedOwner = normalizeAddress(owner);
  const salt = ownerSalt(normalizedOwner, counter);

  const factory = new ethers.Contract(NORMALIZED_FACTORY, FACTORY_FULL_ABI, sonicProvider);

  try {
    // Test 1: Factory exists
    const factoryCode = await sonicProvider.getCode(NORMALIZED_FACTORY);
    console.log("✅ Factory exists:", factoryCode !== "0x");

    // Test 2: Get implementation
    const impl = await factory.sonicAccountImplementation();
    console.log("✅ Implementation:", impl);
    console.log("   Implementation code:", (await sonicProvider.getCode(impl)) !== "0x" ? "Exists" : "Missing");

    // Test 3: Get entryPoint
    const ep = await factory.entryPoint();
    console.log("✅ EntryPoint:", ep);
    console.log("   Matches our ENTRY_POINT?", ep.toLowerCase() === NORMALIZED_ENTRY_POINT.toLowerCase());

    // Test 4: Get address
    const addr = await factory.getAddress(normalizedOwner, salt);
    console.log("✅ Factory.getAddress:", addr);
    console.log("   Is zero?", addr === ethers.ZeroAddress ? "❌ YES (BAD)" : "✅ NO (GOOD)");

    // Test 5: Get initCode
    const initCode = await factory.getInitCode(normalizedOwner, salt);
    console.log("✅ Factory.getInitCode length:", initCode.length);
    console.log("   Starts with factory?", initCode.toLowerCase().startsWith(NORMALIZED_FACTORY.toLowerCase()));

    // Test 6: Account exists?
    const exists = await factory.accountExists(normalizedOwner, salt);
    console.log("✅ Account exists?", exists ? "Yes" : "No");

    return {
      success: true,
      factory: NORMALIZED_FACTORY,
      implementation: impl,
      entryPoint: ep,
      predictedAddress: addr,
      initCodeLength: initCode.length,
      accountExists: exists,
      salt: salt,
      counter: counter
    };

  } catch (error) {
    console.error("❌ Factory test failed:", error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * ✅ NEW: Find unused salt
 */
async function findUnusedSalt(owner, maxAttempts = 5) {
  console.log("\n🔍 Finding unused salt...");

  const factory = new ethers.Contract(NORMALIZED_FACTORY, FACTORY_FULL_ABI, sonicProvider);

  for (let counter = 0; counter < maxAttempts; counter++) {
    const salt = ownerSalt(owner, counter);
    const predicted = await factory.getAddress(owner, salt);
    const code = await sonicProvider.getCode(predicted);

    console.log(`   Counter ${counter}: Salt=${salt}, Address=${predicted}, Has code? ${code !== "0x"}`);

    if (code === "0x" || code.length <= 2) {
      console.log(`✅ Found unused salt at counter ${counter}`);
      return { salt, address: predicted, counter };
    }
  }

  throw new Error(`Could not find unused salt after ${maxAttempts} attempts`);
}

/* ================================================================
   EXPORT
================================================================ */
export const sonicERC4337 = {
  normalizeAddress,
  getCorrectSmartAccountAddress,
  getInitCodeIfNeeded,
  buildUserOp,
  updateUserOpWithPaymasterSignatureAndHash,
  getUserOpHash,
  signUserOpHash,
  checkPaymasterDeposit,
  testFactoryConnection,
  findUnusedSalt,
  ownerSalt,
  getProvider: () => sonicProvider,
  getFactoryAddress: () => NORMALIZED_FACTORY,
  getEntryPointAddress: () => NORMALIZED_ENTRY_POINT,
  getPaymasterAddress: () => NORMALIZED_PAYMASTER,
  getChainId: () => CHAIN_ID
};