// pages/api/profile/get.js

import { ethers } from "ethers";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const RPC = process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC;
const CONTRACT = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;

const provider = new ethers.JsonRpcProvider(RPC);

export default async function handler(req, res) {
  try {
    if (req.method !== "POST")
      return res.status(405).json({ error: "Method not allowed" });

    const { walletAddress } = req.body;

    if (!walletAddress)
      return res.status(400).json({ error: "walletAddress required" });

    const contract = new ethers.Contract(CONTRACT, UserProfileABI.abi, provider);

    const exists = await contract.hasUserProfile(walletAddress);

    if (!exists) {
      return res.status(200).json({
        exists: false,
        profileData: null,
        message: "Profile does not exist",
      });
    }

    const raw = await contract.getUserProfile(walletAddress);

    const onchain = {
      storjUrl: raw.storjUrl,
      nickname: raw.nickname,
      profilePictureId: Number(raw.profilePictureId),
      bio: raw.bio,
      createdAt: Number(raw.createdAt),
      updatedAt: Number(raw.updatedAt),
      nicknameChanges: Number(raw.nicknameChanges),
      bioChanges: Number(raw.bioChanges),
    };

    let storj = null;
    try {
      if (onchain.storjUrl.startsWith("http")) {
        const r = await fetch(onchain.storjUrl);
        storj = await r.json();
      }
    } catch (e) {
      console.warn("Storj load failed", e);
    }

    return res.status(200).json({
      exists: true,
      profileData: { onchain, storj },
    });

  } catch (err) {
    console.error("❌ /api/profile/get error:", err);
    res.status(500).json({ error: err.message });
  }
}
