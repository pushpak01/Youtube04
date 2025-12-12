// pages/api/profile/create-gasless.js

import { ethers } from "ethers";
import { sonicAuthServer } from "../../../server/sonic-auth-server";
import { sonicERC4337 } from "../../../utils/sonic/erc4337";

import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const RPC_URL = process.env.NEXT_PUBLIC_SONIC_BUNDLER_URL;
const ENTRY_POINT = process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS;
const FACTORY = process.env.NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS;
const PAYMASTER = process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS;

/* -------------------------------------------------------------
   FIX: BigInt-safe JSON wrapper
------------------------------------------------------------- */
function sanitize(obj) {
  return JSON.parse(
    JSON.stringify(
      obj,
      (_, value) => (typeof value === "bigint" ? value.toString() : value)
    )
  );
}

export default async function handler(req, res) {
  try {
    console.log("♻️ create-gasless request:", req.body);

    const { username, password, storjUrl, nickname, profilePictureId, bio } =
      req.body;

    if (!username || !password || !storjUrl || !nickname) {
      return res.status(400).json({
        success: false,
        error: "Missing required profile fields",
      });
    }

    /* ---------------------------------------------------------
       1) DERIVE WALLET FROM USERNAME + PASSWORD
    --------------------------------------------------------- */
    const derived = await sonicAuthServer.deriveWalletFromCreds(
      username,
      password
    );

    if (!derived || !derived.privateKey) {
      return res.status(400).json({
        success: false,
        error: "Invalid username/password (wallet derivation failed)",
      });
    }

    const owner = derived.address;
    const ownerWallet = new ethers.Wallet(derived.privateKey);

    console.log("🔐 Derived wallet:", owner);

    /* ---------------------------------------------------------
       2) Predict Smart Account
    --------------------------------------------------------- */
    const saltSeed = `sonic-youtube:${owner}:${owner}`;
    const salt = sonicERC4337.stringToUint256Salt(saltSeed);

    const smartAccount = await sonicERC4337.predictSmartAccountAddress(
      owner,
      salt
    );

    console.log("🧩 Predicted Smart Account:", smartAccount);

    /* ---------------------------------------------------------
       3) Encode createProfile call
    --------------------------------------------------------- */
    const iface = new ethers.Interface(UserProfileABI.abi);

    const callData = iface.encodeFunctionData("createProfile", [
      storjUrl,
      nickname,
      profilePictureId,
      bio || "",
    ]);

    console.log("📝 Encoded callData:", callData);

    /* ---------------------------------------------------------
       4) Check if account needs deployment
    --------------------------------------------------------- */
    const initCode = await sonicERC4337.getInitCodeIfNeeded(owner, salt);

    console.log("🛠 initCode length:", initCode?.length || 0);

    /* ---------------------------------------------------------
       5) Build UserOperation
    --------------------------------------------------------- */
    const userOp = await sonicERC4337.buildUserOp({
      sender: smartAccount,
      initCode,
      callData,
      ownerWallet,
      paymaster: PAYMASTER,
    });

    console.log("📦 UserOperation built.");

    /* ---------------------------------------------------------
       6) Send UserOp to YOUR bundler
    --------------------------------------------------------- */
    const bundlerProvider = new ethers.JsonRpcProvider(RPC_URL);

    const userOpHash = await bundlerProvider.send("eth_sendUserOperation", [
      sanitize(userOp),
      ENTRY_POINT,
    ]);

    console.log("🚀 UserOp submitted:", userOpHash);

    /* ---------------------------------------------------------
       7) SUCCESS RESPONSE (BigInt-safe)
    --------------------------------------------------------- */
    return res.status(200).json({
      success: true,
      message: "Profile created gaslessly.",
      userOpHash: String(userOpHash),
      smartAccount: String(smartAccount),
      userOp: sanitize(userOp),
    });
  } catch (err) {
    console.error("❌ create-gasless error:", err);

    return res.status(500).json({
      success: false,
      error: err.message || "Server failure",
    });
  }
}
