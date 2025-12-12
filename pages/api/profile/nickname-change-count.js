// pages/api/profile/nickname-change-count.js

import { ethers } from "ethers";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const PROFILE = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;
const RPC = process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC; // Must be normal chain RPC, NOT bundler

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      return res.status(405).json({ success: false, error: "Method Not Allowed" });
    }

    const { walletAddress } = req.body;

    if (!walletAddress) {
      return res.status(400).json({
        success: false,
        error: "Missing walletAddress",
      });
    }

    if (!ethers.isAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        error: "Invalid wallet address",
      });
    }

    // RPC Provider
    const provider = new ethers.JsonRpcProvider(RPC);

    // Contract instance
    const contract = new ethers.Contract(PROFILE, UserProfileABI.abi, provider);

    // Call function: getNicknameChangeCount(address)
    const count = await contract.getNicknameChangeCount(walletAddress);

    return res.status(200).json({
      success: true,
      walletAddress,
      changeCount: Number(count),
    });

  } catch (err) {
    console.error("❌ nickname-change-count error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}
