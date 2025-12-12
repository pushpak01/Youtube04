// pages/api/profile/update-bio.js

import { ethers } from "ethers";
import { sonicAuthServer } from "../../../server/sonic-auth-server";
import { sonicERC4337 } from "../../../utils/sonic/erc4337";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const RPC = process.env.NEXT_PUBLIC_SONIC_BUNDLER_URL;
const ENTRY = process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS;
const PROFILE = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;
const PAYMASTER = process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS;
const CHAIN_RPC = process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC; // MUST be defined

export default async function handler(req, res) {
  try {
    if (req.method !== "POST")
      return res.status(405).json({ success: false, error: "Method not allowed" });

    const { username, password, newBio } = req.body;

    // -----------------------------
    // 1) Validate input
    //------------------------------
    if (!username || !password || newBio === undefined) {
      return res.status(400).json({
        success: false,
        error: "Missing username, password or newBio",
      });
    }

    if (newBio.length > 150) {
      return res.status(400).json({
        success: false,
        error: "Bio exceeds 150 character limit",
      });
    }

    // -----------------------------
    // 2) Derive deterministic EO owner wallet
    //------------------------------
    const derived = sonicAuthServer.deriveWalletFromCreds(username, password);

    if (!derived.privateKey)
      return res.status(400).json({
        success: false,
        error: "Invalid Sonic credentials",
      });

    const ownerWallet = new ethers.Wallet(derived.privateKey);
    const owner = derived.address;

    // -----------------------------
    // 3) Predict Smart Account Address
    //------------------------------
    const salt = sonicERC4337.stringToSalt(owner);
    const smartAccount = await sonicERC4337.predictAddress(owner, salt);

    // -----------------------------
    // 4) Encode updateBio() function call
    //------------------------------
    const iface = new ethers.Interface(UserProfileABI.abi);
    const callData = iface.encodeFunctionData("updateBio", [newBio]);

    // -----------------------------
    // 5) Ensure account deployment (initCode if required)
    //------------------------------
    const initCode = await sonicERC4337.getInitCode(owner, salt);

    // -----------------------------
    // 6) Build gasless UserOperation
    //------------------------------
    const userOp = await sonicERC4337.buildUserOp({
      sender: smartAccount,
      initCode,
      callData,
      ownerWallet,
      paymaster: PAYMASTER,
    });

    // -----------------------------
    // 7) Send UO → Bundler
    //------------------------------
    const bundler = new ethers.JsonRpcProvider(RPC);

    const userOpHash = await bundler.send("eth_sendUserOperation", [
      userOp,
      ENTRY,
    ]);

    return res.status(200).json({
      success: true,
      action: "bio_update_submitted",
      newBio,
      userOpHash,
      smartAccount,
    });

  } catch (err) {
    console.error("❌ update-bio error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}
