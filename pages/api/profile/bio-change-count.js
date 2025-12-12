// pages/api/profile/bio-change-count.js

import { ethers } from "ethers";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const PROFILE = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;
// MUST be the real Sonic RPC, not your bundler:
const RPC = process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC;

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      return res.status(405).json({
        success: false,
        error: "Method Not Allowed",
      });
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

    // RPC provider
    const provider = new ethers.JsonRpcProvider(RPC);

    // Contract instance
    const contract = new ethers.Contract(PROFILE, UserProfileABI.abi, provider);

    // Call function from UserProfile.sol:
    //   function getBioChangeCount(address user) external view returns (uint256)
    const count = await contract.getBioChangeCount(walletAddress);

    return res.status(200).json({
      success: true,
      walletAddress,
      bioChangeCount: Number(count),
    });

  } catch (err) {
    console.error("❌ bio-change-count error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server Error",
    });
  }
}
