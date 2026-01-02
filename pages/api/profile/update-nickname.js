// pages/api/profile/update-nickname.js

import { ethers } from "ethers";
import { sonicAuthServer } from "../../../server/sonic-auth-server";
import { sonicERC4337 } from "../../../utils/sonic/erc4337";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

// Environment variables
const BUNDLER_RPC = process.env.NEXT_PUBLIC_SONIC_BUNDLER_URL || "http://localhost:4337/";
const ENTRY_POINT = sonicERC4337.normalizeAddress(process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS);
const USER_PROFILE = sonicERC4337.normalizeAddress(process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS);
const PAYMASTER = sonicERC4337.normalizeAddress(process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS);

console.log("🔧 Update Nickname API Config:");
console.log("   BUNDLER_RPC:", BUNDLER_RPC);
console.log("   ENTRY_POINT:", ENTRY_POINT);
console.log("   USER_PROFILE:", USER_PROFILE);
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
   MAIN HANDLER
================================================================ */
export default async function handler(req, res) {
  console.log("\n" + "=".repeat(80));
  console.log("🚀 UPDATE NICKNAME - GASLESS");
  console.log("=".repeat(80));

  let userOp = null;
  let initCode = null;
  let derived = null;
  let hashToSign = null;
  let smartAccount = null;

  try {
    if (req.method !== "POST") {
      return res.status(405).json({
        success: false,
        error: "Method not allowed"
      });
    }

    const { username, password, newNickname } = req.body;

    console.log("📥 Request data:", { username, newNickname });

    if (!username || !password || !newNickname) {
      return res.status(400).json({
        success: false,
        error: "Missing username, password, or newNickname",
      });
    }

    // 1) Validate nickname format off-chain
    if (newNickname.length < 3 || newNickname.length > 20) {
      return res.status(400).json({
        success: false,
        error: "Nickname must be 3–20 characters",
      });
    }

    /* 2️⃣ DERIVE OWNER WALLET */
    console.log("\n👤 Step 1: Deriving owner wallet...");
    derived = sonicAuthServer.deriveWalletFromCreds(username, password);
    const ownerWallet = new ethers.Wallet(derived.privateKey);
    const owner = sonicERC4337.normalizeAddress(ownerWallet.address);
    console.log("✅ Owner wallet:", owner);

    /* 3️⃣ GET CORRECT SMART ACCOUNT */
    console.log("\n🏦 Step 2: Getting correct smart account from EntryPoint...");
    smartAccount = await sonicERC4337.getCorrectSmartAccountAddress(owner);
    console.log("✅ SMART ACCOUNT:", smartAccount);

    /* 4️⃣ CHECK NICKNAME AVAILABILITY */
    console.log("\n🔍 Step 3: Checking nickname availability...");

    // Use provider to check contract
    const provider = sonicERC4337.getProvider();
    const profileContract = new ethers.Contract(USER_PROFILE, UserProfileABI.abi, provider);

    try {
      // Check if nickname exists using nicknameExists function
      const exists = await profileContract.nicknameExists(newNickname);
      if (exists) {
        return res.status(400).json({
          success: false,
          error: "Nickname already taken",
        });
      }
      console.log("✅ Nickname is available");
    } catch (error) {
      console.log("⚠️ Could not check nickname availability:", error.message);
    }

    /* 5️⃣ ENCODE UPDATE NICKNAME CALL */
    console.log("\n📝 Step 4: Encoding updateNickname call...");
    const profileIface = new ethers.Interface(UserProfileABI.abi);
    const profileCall = profileIface.encodeFunctionData("updateNickname", [newNickname]);
    console.log("✅ Profile call encoded");

    /* 6️⃣ WRAP INTO EXECUTE */
    console.log("\n🔧 Step 5: Wrapping into execute()...");
    const accountIface = new ethers.Interface([
      "function execute(address dest,uint256 value,bytes func)"
    ]);

    const callData = accountIface.encodeFunctionData("execute", [
      USER_PROFILE,
      0n,
      profileCall
    ]);
    console.log("✅ CallData prepared");

    /* 7️⃣ GET INITCODE */
    console.log("\n⚡ Step 6: Getting initCode...");
    initCode = await sonicERC4337.getInitCodeIfNeeded(owner);

    if (initCode === "0x") {
      console.log("📦 Account already deployed");
    } else {
      console.log("🏗️ Account needs deployment");
      console.log("   initCode length:", initCode.length, "chars");
    }

    /* 8️⃣ BUILD INITIAL USEROP */
    console.log("\n🏗️ Step 7: Building initial UserOp...");
    userOp = await sonicERC4337.buildUserOp({
      owner: owner,
      initCode: initCode,
      callData: callData
    });

    console.log("\n📋 Initial UserOp built:");
    console.log("   Sender:", userOp.sender);
    console.log("   Match?", userOp.sender === smartAccount ? "✅ YES" : "❌ NO");
    console.log("   Has initCode:", userOp.initCode !== "0x");

    if (userOp.sender !== smartAccount) {
      throw new Error(`UserOp sender mismatch!`);
    }

    /* 9️⃣ GET USEROP HASH FOR SIGNATURES */
    console.log("\n🔢 Step 8: Getting UserOp hash for signatures...");
    hashToSign = await sonicERC4337.getUserOpHash(userOp);
    console.log("✅ UserOp hash:", hashToSign);

    /* 🔟 ADD PAYMASTER SIGNATURE */
    console.log("\n🔑 Step 9: Adding paymaster signature...");

    const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;

    if (DEPLOYER_PRIVATE_KEY) {
      try {
        const paymasterOwner = new ethers.Wallet(DEPLOYER_PRIVATE_KEY);
        console.log("   Paymaster owner:", paymasterOwner.address);

        // Use signingKey.sign for raw ECDSA
        const signatureObj = await paymasterOwner.signingKey.sign(hashToSign);
        const paymasterSignature = signatureObj.serialized;

        console.log("   ✅ Paymaster signature generated");
        console.log("   🔍 Signature details:");
        console.log("      Length:", paymasterSignature.length, "chars");
        console.log("      v value:", signatureObj.v, "(should be 27 or 28)");

        // Verify recovery works
        const recovered = ethers.recoverAddress(hashToSign, paymasterSignature);
        console.log("      Recovered address:", recovered);
        console.log("      Matches paymaster owner?", recovered.toLowerCase() === paymasterOwner.address.toLowerCase());

        if (recovered.toLowerCase() !== paymasterOwner.address.toLowerCase()) {
          throw new Error("Signature recovery test failed!");
        }

        userOp = sonicERC4337.updateUserOpWithPaymasterSignature(userOp, hashToSign, paymasterSignature);
        console.log("✅ Paymaster signature added to UserOp");

      } catch (signError) {
        console.log("❌ Failed to get paymaster signature:", signError.message);
        console.log("   Using placeholder (will likely fail)");
      }
    } else {
      console.log("❌ DEPLOYER_PRIVATE_KEY not found in .env");
      console.log("   Using placeholder signature");
    }

    /* 1️⃣1️⃣ ADD USER SIGNATURE */
    console.log("\n✍️  Step 10: Adding user signature...");

    const userSignature = await sonicERC4337.signUserOpHash(hashToSign, derived.privateKey);
    userOp.signature = userSignature;

    console.log("✅ User signature added");
    console.log("   Signature length:", userOp.signature.length, "chars");

    // Verify signature
    const recovered = ethers.recoverAddress(hashToSign, userSignature);
    console.log("🔍 User signature verification:");
    console.log("   Recovered:", recovered);
    console.log("   Expected:", ownerWallet.address);
    console.log("   Match?", recovered.toLowerCase() === ownerWallet.address.toLowerCase() ? "✅ YES" : "❌ NO");

    if (recovered.toLowerCase() !== ownerWallet.address.toLowerCase()) {
      throw new Error("User signature does not recover to owner!");
    }

    /* 1️⃣2️⃣ CHECK PAYMASTER DEPOSIT */
    console.log("\n💰 Step 11: Checking paymaster deposit...");
    await sonicERC4337.checkPaymasterDeposit();

    /* 1️⃣3️⃣ SEND TO BUNDLER */
    console.log("\n📤 Step 12: Sending to bundler...");
    console.log("   Bundler URL:", BUNDLER_RPC);

    // Validate Sonic gas compliance
    validateSonicGasParams(userOp);

    const bundler = new ethers.JsonRpcProvider(BUNDLER_RPC);
    const serializedOp = serializeUserOp(userOp);

    // Check bundler
    console.log("\n🔌 Checking bundler connection...");
    try {
      const chainId = await bundler.send("eth_chainId", []);
      console.log("   Bundler chainId:", parseInt(chainId));

      const supportedEPs = await bundler.send("eth_supportedEntryPoints", []);
      const supportsOurEP = supportedEPs.some(ep =>
        sonicERC4337.normalizeAddress(ep) === ENTRY_POINT
      );
      console.log("   Bundler supports our EntryPoint?", supportsOurEP ? "✅ YES" : "❌ NO");
    } catch (connError) {
      console.log("   ❌ Bundler connection failed:", connError.message);
      throw new Error(`Bundler connection failed: ${connError.message}`);
    }

    /* 1️⃣4️⃣ ESTIMATE GAS */
    console.log("\n" + "-".repeat(40));
    console.log("13. ESTIMATE GAS");
    console.log("-".repeat(40));

    const estimateResult = await debugBundlerCall(bundler, "eth_estimateUserOperationGas", [
      serializedOp,
      ENTRY_POINT
    ]);

    if (!estimateResult.success) {
      console.log("⚠️ Gas estimation failed, but continuing anyway...");
    }

    /* 1️⃣5️⃣ SEND USER OPERATION */
    console.log("\n" + "-".repeat(40));
    console.log("14. SEND USER OPERATION");
    console.log("-".repeat(40));

    console.log("🔍 Final UserOp check:");
    console.log("   Sender:", userOp.sender);
    console.log("   Has paymaster signature?", userOp.paymasterAndData.length > 100 ? "✅ YES" : "❌ NO");
    console.log("   Has user signature?", userOp.signature.length > 100 ? "✅ YES" : "❌ NO");

    const sendResult = await debugBundlerCall(bundler, "eth_sendUserOperation", [
      serializedOp,
      ENTRY_POINT
    ]);

    if (!sendResult.success) {
      console.log("\n❌ UserOp rejected by bundler");
      throw new Error(`Bundler rejected UserOp: ${sendResult.error?.message || "Unknown error"}`);
    }

    const userOpHash = sendResult.result;
    console.log("\n✅ UserOp accepted by bundler!");
    console.log("   UserOp Hash:", userOpHash);

    /* 1️⃣6️⃣ WAIT FOR RECEIPT */
    console.log("\n" + "-".repeat(40));
    console.log("15. WAITING FOR RECEIPT");
    console.log("-".repeat(40));

    console.log("⏳ Polling for receipt...");

    let receipt = null;
    let transactionHash = null;
    const maxAttempts = 20;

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
            console.log("🎉 SUCCESS! NICKNAME UPDATED GASLESSLY!");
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
        newNickname: newNickname,
        blockNumber: receipt.receipt?.blockNumber,
        message: receipt.success ?
          "Nickname updated successfully with gas sponsorship" :
          "Nickname update failed"
      });
    } else {
      console.log("\n⚠️ UserOp accepted but not yet executed");

      return res.status(200).json({
        success: true,
        userOpHash: userOpHash,
        smartAccount: smartAccount,
        newNickname: newNickname,
        message: "Nickname update submitted. Transaction pending.",
        note: "Check back in 15-30 seconds"
      });
    }

  } catch (err) {
    console.error("\n" + "❌".repeat(20));
    console.error("❌ UPDATE-NICKNAME ERROR");
    console.error("❌".repeat(20));
    console.error("Message:", err.message);
    console.error("Stack:", err.stack);

    return res.status(500).json({
      success: false,
      error: err.message,
      details: err.toString().substring(0, 500),
      debug: {
        smartAccount: smartAccount || "unknown",
        hasInitCode: !!initCode,
        hasPaymasterSignature: userOp?.paymasterAndData?.length > 100,
        hasUserSignature: userOp?.signature?.length > 100
      }
    });
  }
}