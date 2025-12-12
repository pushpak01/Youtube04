// pages/api/profile/check.js

import { ethers } from "ethers";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const RPC = process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC;
const CONTRACT = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;

// SINGLETON PROVIDER
const provider = new ethers.JsonRpcProvider(RPC);

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const { walletAddress } = req.body;

    if (!walletAddress || walletAddress.length !== 42) {
      return res.status(400).json({ error: "walletAddress required" });
    }

    console.log("🔍 Checking profile on-chain for:", walletAddress);

    const contract = new ethers.Contract(CONTRACT, UserProfileABI.abi, provider);

    /* ------------------------------------------------------------------
       1) CHECK IF PROFILE EXISTS
    ------------------------------------------------------------------ */
    const exists = await contract.hasUserProfile(walletAddress);

    if (!exists) {
      console.log("ℹ️ No profile found for", walletAddress);

      return res.status(200).json({
        exists: false,
        profile: null,
        walletAddress,
      });
    }

    /* ------------------------------------------------------------------
       2) LOAD FULL ON-CHAIN PROFILE STRUCT
    ------------------------------------------------------------------ */
    const rawProfile = await contract.getUserProfile(walletAddress);

    const profile = {
      storjUrl: rawProfile.storjUrl,
      nickname: rawProfile.nickname,
      profilePictureId: Number(rawProfile.profilePictureId),
      bio: rawProfile.bio,
      createdAt: Number(rawProfile.createdAt),
      updatedAt: Number(rawProfile.updatedAt),
      nicknameChanges: Number(rawProfile.nicknameChanges),
      bioChanges: Number(rawProfile.bioChanges),
    };

    console.log("✅ Profile exists. Returning:", profile);

    /* ------------------------------------------------------------------
       3) RETURN PROFILE DATA
    ------------------------------------------------------------------ */
    return res.status(200).json({
      exists: true,
      profile,
      walletAddress,
    });

  } catch (err) {
    console.error("❌ /api/profile/check error:", err);
    return res.status(500).json({
      error: err.message || "Internal server error",
    });
  }
}
