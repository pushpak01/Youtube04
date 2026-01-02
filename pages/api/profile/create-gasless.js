import { ethers } from "ethers";
import { sonicAuthServer } from "../../../server/sonic-auth-server";
import { sonicERC4337 } from "../../../utils/sonic/erc4337";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

/* ================================================================
   ENVIRONMENT VARIABLES & NORMALIZATION
================================================================ */
const BUNDLER_RPC = process.env.NEXT_PUBLIC_SONIC_BUNDLER_URL || "http://localhost:4337/";

function normalizeAddress(addr) {
  if (!addr || !ethers.isAddress(addr)) return addr;
  return ethers.getAddress(addr).toLowerCase();
}

const ENTRY_POINT = normalizeAddress(process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS);
const USER_PROFILE = normalizeAddress(process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS);
const FACTORY = normalizeAddress(process.env.NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS);
const PAYMASTER = normalizeAddress(process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS);
const NORMALIZED_PAYMASTER = sonicERC4337.normalizeAddress(process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS);

console.log("🔧 API Environment (Normalized):");
console.log("   BUNDLER_RPC:", BUNDLER_RPC);
console.log("   ENTRY_POINT:", ENTRY_POINT);
console.log("   USER_PROFILE:", USER_PROFILE);
console.log("   FACTORY:", FACTORY);
console.log("   PAYMASTER:", PAYMASTER);

/* ================================================================
   BIGINT SAFE SERIALIZER
================================================================ */
function serializeUserOp(op) {
  const ensureHex = (value) => {
    if (typeof value !== 'string') return value;
    if (value === '0x' || value === '') return '0x';

    let cleaned = value;
    while (cleaned.startsWith('0x')) {
      cleaned = cleaned.slice(2);
    }

    return '0x' + cleaned;
  };

  return {
    sender: op.sender,
    nonce: ethers.toBeHex(op.nonce),
    initCode: ensureHex(op.initCode),
    callData: ensureHex(op.callData),
    callGasLimit: ethers.toBeHex(op.callGasLimit),
    verificationGasLimit: ethers.toBeHex(op.verificationGasLimit),
    preVerificationGas: ethers.toBeHex(op.preVerificationGas),
    maxFeePerGas: ethers.toBeHex(op.maxFeePerGas),
    maxPriorityFeePerGas: ethers.toBeHex(op.maxPriorityFeePerGas),
    paymasterAndData: ensureHex(op.paymasterAndData),
    signature: ensureHex(op.signature)
  };
}

/* ================================================================
   DEBUG BUNDLER CALL
================================================================ */
async function debugBundlerCall(bundler, method, params) {
  console.log(`\n📞 Calling bundler: ${method}`);

  try {
    const result = await bundler.send(method, params);
    console.log(`✅ ${method} success`);
    return { success: true, result };
  } catch (error) {
    console.log(`❌ ${method} failed:`, error.message);

    if (error.error?.data) {
      console.log("🔍 Error data:", error.error.data);
    }

    return { success: false, error };
  }
}

/* ================================================================
   SONIC GAS VALIDATION
================================================================ */
function validateSonicGasParams(userOp) {
  console.log("\n🔬 Validating Sonic testnet gas compliance...");

  let isValid = true;

  // Check if we have EIP-1559 format
  if (!userOp.maxFeePerGas || !userOp.maxPriorityFeePerGas) {
    console.log("❌ Missing EIP-1559 gas fields");
    return false;
  }

  // Check priority fee is 1 wei
  if (userOp.maxPriorityFeePerGas !== 1n) {
    console.log(`❌ Priority fee should be 1 wei, got ${userOp.maxPriorityFeePerGas} wei`);
    isValid = false;
  } else {
    console.log("✅ Priority fee = 1 wei");
  }

  // Check base fee (maxFeePerGas - priorityFee)
  const baseFee = userOp.maxFeePerGas - userOp.maxPriorityFeePerGas;
  const baseFeeGwei = Number(ethers.formatUnits(baseFee, "gwei"));

  // Sonic requires minimum 50 GWei base fee + 10% buffer = 55 GWei
  const minBaseFeeGwei = 55;

  if (baseFeeGwei < minBaseFeeGwei) {
    console.log(`❌ Base fee ${baseFeeGwei.toFixed(2)} gwei < minimum ${minBaseFeeGwei} gwei (50 + 10% buffer)`);
    isValid = false;
  } else {
    console.log(`✅ Base fee ${baseFeeGwei.toFixed(2)} gwei >= minimum ${minBaseFeeGwei} gwei`);
  }

  if (isValid) {
    console.log("✅ UserOp gas parameters comply with Sonic testnet requirements");
  } else {
    console.warn("⚠️ UserOp may be rejected as 'underpriced' by Sonic bundler");
  }

  return isValid;
}

/* ================================================================
   ✅ FIXED: Helper to add paymaster signature and get final hash
================================================================ */
async function addPaymasterSignatureAndGetFinalHash(userOp, initialHash) {
  console.log("\n🔑 Adding paymaster signature and calculating final hash...");

  const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;

  if (!DEPLOYER_PRIVATE_KEY) {
    throw new Error("DEPLOYER_PRIVATE_KEY not found in .env");
  }

  const paymasterOwner = new ethers.Wallet(DEPLOYER_PRIVATE_KEY);
  console.log("   Paymaster owner:", paymasterOwner.address);

  // Paymaster signs the INITIAL hash (with placeholder paymaster)
  console.log("   Paymaster signing initial hash:", initialHash.substring(0, 50) + "...");

  const signatureObj = await paymasterOwner.signingKey.sign(initialHash);
  const paymasterSignature = signatureObj.serialized;

  console.log("   ✅ Paymaster signature generated");
  console.log("      Length:", paymasterSignature.length, "chars");
  console.log("      v value:", signatureObj.v, "(should be 27 or 28)");

  // Verify paymaster signature immediately
  const recovered = ethers.recoverAddress(initialHash, paymasterSignature);
  console.log("   🔍 Paymaster signature verification:");
  console.log("      Recovered:", recovered);
  console.log("      Expected:", paymasterOwner.address);
  console.log("      Match?", recovered.toLowerCase() === paymasterOwner.address.toLowerCase() ? "✅ YES" : "❌ NO");

  if (recovered.toLowerCase() !== paymasterOwner.address.toLowerCase()) {
    throw new Error("Paymaster signature does not recover to paymaster owner!");
  }

  // Add paymaster signature to UserOp
  const validUntil = Math.floor(Date.now() / 1000) + 3600;
  const validAfter = Math.floor(Date.now() / 1000);

  const validUntilHex = ethers.toBeHex(validUntil).slice(2).padStart(12, '0');
  const validAfterHex = ethers.toBeHex(validAfter).slice(2).padStart(12, '0');

  const sigHex = paymasterSignature.startsWith('0x') ? paymasterSignature.slice(2) : paymasterSignature;
  const paymasterAndData = NORMALIZED_PAYMASTER + validUntilHex + validAfterHex + sigHex;

  console.log("   Paymaster data built:");
  console.log("      Length:", paymasterAndData.length, "chars (should be 196)");
  console.log("      Format: address(42) + validUntil(12) + validAfter(12) + signature(130)");

  const updatedUserOp = {
    ...userOp,
    paymasterAndData: paymasterAndData
  };

  // ✅ CRITICAL: Get FINAL hash (with REAL paymaster signature)
  console.log("   Calculating FINAL UserOp hash (with real paymaster)...");
  const finalHash = await sonicERC4337.getUserOpHash(updatedUserOp);

  console.log("   🔍 Hash comparison:");
  console.log("      Initial hash (placeholder):", initialHash);
  console.log("      Final hash (real sig):", finalHash);
  console.log("      Different?", initialHash !== finalHash ? "✅ YES (correct)" : "❌ NO (problem!)");

  return {
    userOp: updatedUserOp,
    userOpHash: finalHash,
    paymasterSignature: paymasterSignature
  };
}

/* ================================================================
   ✅ FIXED: MAIN HANDLER - CORRECT SIGNING ORDER
================================================================ */
export default async function handler(req, res) {
  console.log("\n" + "=".repeat(80));
  console.log("🚀 CREATE GASLESS PROFILE - WITH PAYMASTER SIGNATURE (FIXED)");
  console.log("=".repeat(80));

  let userOp = null;
  let initCode = null;
  let derived = null;
  let initialHash = null;
  let finalHash = null;
  let smartAccount = null;
  let counter = 0;
  let salt = null;

  try {
    const { username, password, storjUrl, nickname, bio, profilePictureId } = req.body;
    console.log("📥 Request data:", {
      username,
      nickname,
      storjUrl: storjUrl?.substring(0, 50) + "..."
    });

    if (!username || !password || !storjUrl || !nickname) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields"
      });
    }

    /* 1️⃣ DERIVE OWNER WALLET */
    console.log("\n👤 Step 1: Deriving owner wallet...");
    derived = sonicAuthServer.deriveWalletFromCreds(username, password);
    const ownerWallet = new ethers.Wallet(derived.privateKey);
    const owner = sonicERC4337.normalizeAddress(ownerWallet.address);
    console.log("✅ Owner wallet:", owner);
    console.log("   Private key (first 16 chars):", derived.privateKey.substring(0, 20) + "...");

    /* 1.5️⃣ TEST FACTORY CONNECTION FIRST */
    console.log("\n🧪 Step 1.5: Testing factory connection...");
    const factoryTest = await sonicERC4337.testFactoryConnection(owner, counter);

    if (!factoryTest.success) {
      throw new Error(`Factory connection failed: ${factoryTest.error}`);
    }

    // Check if address is zero
    if (factoryTest.predictedAddress === ethers.ZeroAddress) {
      console.error("❌ FACTORY IS RETURNING ZERO ADDRESS!");
      throw new Error("Factory cannot determine smart account address");
    }

    console.log("✅ Factory connection test passed!");

    /* 2️⃣ CHECK SMART ACCOUNT STATE */
    console.log("\n🔍 Step 2: Debugging smart account state...");

    smartAccount = factoryTest.predictedAddress;
    console.log("✅ Smart account:", smartAccount);

    // Check smart account code
    const accountCode = await sonicERC4337.getProvider().getCode(smartAccount);
    console.log("✅ Smart account code exists:", accountCode !== "0x");
    console.log("   Code length:", accountCode.length, "chars");

    // Try to get nonce directly
    const epIface = new ethers.Interface([
      "function getNonce(address sender,uint192 key) view returns (uint256)"
    ]);
    const nonceData = epIface.encodeFunctionData("getNonce", [smartAccount, 0]);
    const nonceBytes = await sonicERC4337.getProvider().call({
      to: ENTRY_POINT,
      data: nonceData
    });
    const actualNonce = nonceBytes === '0x' ? 0n : BigInt(nonceBytes);
    console.log("✅ Actual nonce from EntryPoint:", actualNonce.toString());

    // Check if account is initialized
    const accountABI = [
      "function owner() view returns (address)",
      "function entryPoint() view returns (address)",
      "function getNonce() view returns (uint256)"
    ];

    const account = new ethers.Contract(smartAccount, accountABI, sonicERC4337.getProvider());

    try {
      const accountOwner = await account.owner();
      console.log("✅ Smart account owner:", accountOwner);
      console.log("   Matches our owner?", accountOwner.toLowerCase() === owner.toLowerCase());

      const accountEntryPoint = await account.entryPoint();
      console.log("✅ Smart account entryPoint:", accountEntryPoint);
      console.log("   Matches our EntryPoint?", accountEntryPoint.toLowerCase() === ENTRY_POINT.toLowerCase());

      const accountNonce = await account.getNonce();
      console.log("✅ Smart account getNonce():", accountNonce.toString());

      if (accountOwner === ethers.ZeroAddress || accountEntryPoint === ethers.ZeroAddress) {
        console.error("❌ SMART ACCOUNT NOT PROPERLY INITIALIZED!");
        console.error("   Owner or EntryPoint is zero address");
        console.error("   Need to deploy a new account");

        // Find unused salt
        console.log("\n🔄 Looking for unused salt...");
        const unusedSalt = await sonicERC4337.findUnusedSalt(owner);
        console.log("✅ Found unused salt:");
        console.log("   Counter:", unusedSalt.counter);
        console.log("   Salt:", unusedSalt.salt.toString());
        console.log("   Address:", unusedSalt.address);

        smartAccount = unusedSalt.address;
        salt = unusedSalt.salt;
        counter = unusedSalt.counter;

        // Get initCode for new deployment
        const initCodeResult = await sonicERC4337.getInitCodeIfNeeded(owner, counter);
        initCode = initCodeResult.initCode;

        console.log("🔄 Will deploy new account at:", smartAccount);
      }

    } catch (accountError) {
      console.log("⚠️ Could not call smart account functions:", accountError.message);
      console.log("   This means the account is likely not properly initialized");
      console.log("   or uses a different ABI.");

      // Find unused salt
      console.log("\n🔄 Looking for unused salt...");
      const unusedSalt = await sonicERC4337.findUnusedSalt(owner);
      console.log("✅ Found unused salt:");
      console.log("   Counter:", unusedSalt.counter);
      console.log("   Salt:", unusedSalt.salt.toString());
      console.log("   Address:", unusedSalt.address);

      smartAccount = unusedSalt.address;
      salt = unusedSalt.salt;
      counter = unusedSalt.counter;

      // Get initCode for new deployment
      const initCodeResult = await sonicERC4337.getInitCodeIfNeeded(owner, counter);
      initCode = initCodeResult.initCode;
    }

    /* 2.5️⃣ TEST SMART ACCOUNT INTERFACE */
    console.log("\n🔧 Step 2.5: Testing smart account interface...");

    // Try different common smart account function signatures
    const testIface = new ethers.Interface([
      "function execute(address dest,uint256 value,bytes func)"
    ]);

    const testCallData = testIface.encodeFunctionData("execute", [
      "0x0000000000000000000000000000000000000000",
      0n,
      "0x"
    ]);

    console.log("Test execute calldata:", testCallData.substring(0, 50) + "...");

    // Try to call it (static call)
    try {
      const result = await sonicERC4337.getProvider().call({
        to: smartAccount,
        data: testCallData
      });
      console.log("✅ Smart account accepts execute() call");
      console.log("   Result:", result.substring(0, 50) + "...");
    } catch (executeError) {
      console.log("❌ Smart account rejected execute() call");
      console.log("   Error:", executeError.message);

      // Try alternative signature
      const altIface = new ethers.Interface([
        "function execute(address to, uint256 value, bytes memory data)"
      ]);

      const altCallData = altIface.encodeFunctionData("execute", [
        "0x0000000000000000000000000000000000000000",
        0n,
        "0x"
      ]);

      try {
        const altResult = await sonicERC4337.getProvider().call({
          to: smartAccount,
          data: altCallData
        });
        console.log("✅ Smart account accepts alternative execute() signature");
      } catch (altError) {
        console.log("❌ Smart account also rejects alternative signature");
      }
    }

    /* 3️⃣ ENCODE PROFILE CREATION */
    console.log("\n📝 Step 3: Encoding createProfile call...");
    const profileIface = new ethers.Interface(UserProfileABI.abi);
    const profileCall = profileIface.encodeFunctionData("createProfile", [
      storjUrl,
      nickname,
      profilePictureId || "default",
      bio || ""
    ]);
    console.log("✅ Profile call encoded");

    /* 4️⃣ WRAP INTO EXECUTE */
    console.log("\n🔧 Step 4: Wrapping into execute()...");
    const accountIface = new ethers.Interface([
      "function execute(address dest,uint256 value,bytes func)"
    ]);

    const callData = accountIface.encodeFunctionData("execute", [
      USER_PROFILE,
      0n,
      profileCall
    ]);
    console.log("✅ CallData prepared");

    /* 5️⃣ GET INITCODE (if not already got) */
    if (!initCode) {
      console.log("\n⚡ Step 5: Getting initCode...");
      const initCodeResult = await sonicERC4337.getInitCodeIfNeeded(owner, counter);
      initCode = initCodeResult.initCode;
      salt = initCodeResult.salt;

      if (initCode === "0x") {
        console.log("📦 Account already deployed");
      } else {
        console.log("🏗️ Account needs deployment");
        console.log("   initCode length:", initCode.length, "chars");
      }
    }

    /* 6️⃣ BUILD INITIAL USEROP (with placeholder paymaster) */
    console.log("\n🏗️ Step 6: Building initial UserOp...");
    userOp = await sonicERC4337.buildUserOp({
      owner: owner,
      initCode: initCode,
      callData: callData,
      salt: salt,
      counter: counter
    });

    console.log("\n📋 Initial UserOp built:");
    console.log("   Sender:", userOp.sender);
    console.log("   Match?", userOp.sender === smartAccount ? "✅ YES" : "❌ NO");
    console.log("   Has initCode:", userOp.initCode !== "0x");
    console.log("   Has placeholder paymaster:", userOp.paymasterAndData.length > 100 ? "✅ YES" : "❌ NO");

    if (userOp.sender === ethers.ZeroAddress || userOp.sender === "0x0000000000000000000000000000000000000000") {
      console.error("❌ CRITICAL: UserOp.sender is zero address!");
      console.error("   Using smartAccount from earlier:", smartAccount);
      userOp.sender = smartAccount;
    }

    /* 7️⃣ GET INITIAL USEROP HASH (with placeholder paymaster) */
    console.log("\n🔢 Step 7: Getting initial UserOp hash (for paymaster signing)...");
    initialHash = await sonicERC4337.getUserOpHash(userOp);
    console.log("✅ Initial hash (with placeholder paymaster):", initialHash);

    /* 8️⃣ ADD PAYMASTER SIGNATURE AND GET FINAL HASH */
    console.log("\n🔑 Step 8: Adding paymaster signature and getting final hash...");
    const paymasterResult = await addPaymasterSignatureAndGetFinalHash(userOp, initialHash);
    userOp = paymasterResult.userOp;
    finalHash = paymasterResult.userOpHash;

    console.log("✅ Final hash (with real paymaster):", finalHash);

    /* 9️⃣ ADD USER SIGNATURE (signs FINAL hash) */
    console.log("\n✍️  Step 9: Adding user signature (signing FINAL hash)...");

    console.log("   🔍 Signing details:");
    console.log("   Hash to sign (final):", finalHash.substring(0, 50) + "...");
    console.log("   Signing with owner wallet:", ownerWallet.address);
    console.log("   Owner private key valid?", derived.privateKey.length === 66 ? "✅ YES" : "❌ NO");

    // ✅ CRITICAL: Sign the FINAL hash (with real paymaster)
    const userSignature = await sonicERC4337.signUserOpHash(finalHash, derived.privateKey);
    userOp.signature = userSignature;

    console.log("✅ User signature added");
    console.log("   Signature length:", userOp.signature.length, "chars");

    // 🔍 VERIFY USER SIGNATURE IMMEDIATELY
    console.log("\n🔍 User signature verification:");
    const recoveredUser = ethers.recoverAddress(finalHash, userSignature);
    console.log("   Recovered from signature:", recoveredUser);
    console.log("   Expected owner:", ownerWallet.address);
    console.log("   Match?", recoveredUser.toLowerCase() === ownerWallet.address.toLowerCase() ? "✅ YES" : "❌ NO");

    if (recoveredUser.toLowerCase() !== ownerWallet.address.toLowerCase()) {
      console.error("❌ FATAL: User signature verification failed!");
      throw new Error("User signature does not recover to owner!");
    }

    // Debug storage
    userOp.__debug = {
      initialHash,
      finalHash,
      owner: ownerWallet.address,
      smartAccount: smartAccount,
      counter: counter,
      timestamp: Date.now()
    };

    /* 🔟 CHECK PAYMASTER DEPOSIT */
    console.log("\n💰 Step 10: Checking paymaster deposit...");
    await sonicERC4337.checkPaymasterDeposit();

    /* 1️⃣1️⃣ SEND TO BUNDLER */
    console.log("\n📤 Step 11: Sending to bundler...");
    console.log("   Bundler URL:", BUNDLER_RPC);

    // Validate Sonic gas
    validateSonicGasParams(userOp);

    const bundler = new ethers.JsonRpcProvider(BUNDLER_RPC);
    const serializedOp = serializeUserOp(userOp);

    // Check bundler connection
    console.log("\n🔌 Checking bundler connection...");
    try {
      const chainId = await bundler.send("eth_chainId", []);
      console.log("   Bundler chainId:", parseInt(chainId), "(should be 14601)");

      const supportedEPs = await bundler.send("eth_supportedEntryPoints", []);
      const supportsOurEP = supportedEPs.some(ep =>
        sonicERC4337.normalizeAddress(ep) === ENTRY_POINT
      );
      console.log("   Bundler supports our EntryPoint?", supportsOurEP ? "✅ YES" : "❌ NO");

      if (!supportsOurEP) {
        console.error("   Supported EntryPoints:", supportedEPs);
        throw new Error(`Bundler does not support our EntryPoint: ${ENTRY_POINT}`);
      }
    } catch (connError) {
      console.log("   ❌ Bundler connection failed:", connError.message);
      throw new Error(`Bundler connection failed: ${connError.message}`);
    }

    /* 1️⃣2️⃣ ESTIMATE GAS */
    console.log("\n" + "-".repeat(40));
    console.log("12. ESTIMATE GAS");
    console.log("-".repeat(40));

    const estimateResult = await debugBundlerCall(bundler, "eth_estimateUserOperationGas", [
      serializedOp,
      ENTRY_POINT
    ]);

    if (!estimateResult.success) {
      console.log("⚠️ Gas estimation failed, but continuing anyway...");
    }

    /* 1️⃣3️⃣ SEND USER OPERATION */
    console.log("\n" + "-".repeat(40));
    console.log("13. SEND USER OPERATION");
    console.log("-".repeat(40));

    console.log("🔍 Final UserOp check:");
    console.log("   Sender:", userOp.sender);
    console.log("   Has paymaster signature?", userOp.paymasterAndData.length > 100 ? "✅ YES" : "❌ NO");
    console.log("   Has user signature?", userOp.signature.length > 100 ? "✅ YES" : "❌ NO");
    console.log("   User signed final hash? ✅ YES (fixed)");

    const sendResult = await debugBundlerCall(bundler, "eth_sendUserOperation", [
      serializedOp,
      ENTRY_POINT
    ]);

    if (!sendResult.success) {
      console.log("\n❌ UserOp rejected by bundler");

      /* TEST WITHOUT PAYMASTER */
      console.log("\n🧪 Testing without paymaster...");

      const testUserOp = {
        ...userOp,
        paymasterAndData: "0x", // No paymaster
        signature: "0x" // Clear signature
      };

      // Re-sign without paymaster
      const testHash = await sonicERC4337.getUserOpHash(testUserOp);
      const testSignature = await sonicERC4337.signUserOpHash(testHash, derived.privateKey);
      testUserOp.signature = testSignature;

      console.log("Test UserOp sender:", testUserOp.sender);
      console.log("Has paymaster?", testUserOp.paymasterAndData !== "0x");

      // Try to send
      try {
        const testResult = await debugBundlerCall(bundler, "eth_sendUserOperation", [
          serializeUserOp(testUserOp),
          ENTRY_POINT
        ]);

        if (testResult.success) {
          console.log("✅ UserOp works WITHOUT paymaster!");
          console.log("   Issue is with paymaster validation");
        } else {
          console.log("❌ UserOp also fails without paymaster");
          console.log("   Issue is with smart account validation");
        }
      } catch (testError) {
        console.log("Test failed:", testError.message);
      }

      throw new Error(`Bundler rejected UserOp: ${sendResult.error?.message || "Unknown error"}`);
    }

    const userOpHash = sendResult.result;
    console.log("\n✅ UserOp accepted by bundler!");
    console.log("   UserOp Hash:", userOpHash);
    console.log("   Note: Bundler hash should match our final hash:", finalHash.substring(0, 20) + "...");

    /* 1️⃣4️⃣ WAIT FOR RECEIPT */
    console.log("\n" + "-".repeat(40));
    console.log("14. WAITING FOR RECEIPT");
    console.log("-".repeat(40));

    console.log("⏳ Polling for receipt...");

    let receipt = null;
    let transactionHash = null;
    const maxAttempts = 30;

    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));

      try {
        const opReceipt = await bundler.send("eth_getUserOperationReceipt", [userOpHash]);
        if (opReceipt) {
          receipt = opReceipt;
          transactionHash = opReceipt.receipt?.transactionHash;
          console.log("\n✅ Receipt received!");
          console.log("   Transaction Hash:", transactionHash);
          console.log("   Success:", receipt.success);

          if (receipt.success) {
            console.log("\n" + "🎉".repeat(20));
            console.log("🎉 SUCCESS! PROFILE CREATED GASLESSLY!");
            console.log("🎉".repeat(20));
          }
          break;
        }
      } catch (e) {
        // Not found yet
      }

      if (i % 5 === 0) {
        console.log(`   ...${i + 1}/${maxAttempts} seconds`);
      }
    }

    if (receipt && transactionHash) {
      return res.status(200).json({
        success: receipt.success,
        userOpHash: userOpHash,
        transactionHash: transactionHash,
        smartAccount: smartAccount,
        blockNumber: receipt.receipt?.blockNumber,
        message: receipt.success ?
          "Profile created successfully with gas sponsorship" :
          "Profile creation failed"
      });
    } else {
      console.log("\n⚠️ UserOp accepted but not yet executed");

      return res.status(200).json({
        success: true,
        userOpHash: userOpHash,
        smartAccount: smartAccount,
        message: "Profile creation submitted. Transaction pending.",
        note: "Check back in 15-30 seconds"
      });
    }

  } catch (err) {
    console.error("\n" + "❌".repeat(20));
    console.error("❌ CREATE-GASLESS ERROR");
    console.error("❌".repeat(20));
    console.error("Message:", err.message);
    console.error("Stack:", err.stack);

    // Enhanced error details
    const errorDetails = {
      smartAccount: smartAccount || "unknown",
      owner: derived?.address || "unknown",
      hasInitCode: !!initCode,
      hasPaymasterSignature: userOp?.paymasterAndData?.length > 100,
      hasUserSignature: userOp?.signature?.length > 100,
      initialHash: initialHash?.substring(0, 20) + "...",
      finalHash: finalHash?.substring(0, 20) + "...",
      hashesDifferent: initialHash && finalHash && initialHash !== finalHash,
      counter: counter
    };

    console.error("📊 Error details:", errorDetails);

    return res.status(500).json({
      success: false,
      error: err.message,
      details: err.toString().substring(0, 500),
      debug: errorDetails
    });
  }
}