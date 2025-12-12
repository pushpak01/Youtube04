// pages/api/profile/check-nickname.js

import { ethers } from "ethers";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

// ✔ MUST use Sonic chain RPC — NOT bundler RPC
const CHAIN_RPC = process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC;
const PROFILE_CONTRACT = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;

if (!CHAIN_RPC) console.error("❌ Missing NEXT_PUBLIC_SONIC_CHAIN_RPC in .env");
if (!PROFILE_CONTRACT) console.error("❌ Missing NEXT_PUBLIC_USER_PROFILE_ADDRESS in .env");

// Initialize provider for read-only operations
const provider = new ethers.JsonRpcProvider(CHAIN_RPC);

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const { nickname, currentAddress } = req.body;

    if (!nickname || nickname.length < 3) {
      return res.status(400).json({ error: "Nickname is required" });
    }

    // Load Contract
    const contract = new ethers.Contract(
      PROFILE_CONTRACT,
      UserProfileABI.abi,
      provider
    );

    // Query blockchain: nicknameToAddress(nickname)
    let owner = await contract.nicknameToAddress(nickname);

    // Normalize address
    if (typeof owner === "string") owner = owner.toLowerCase();

    const isZero = !owner || owner === ethers.ZeroAddress.toLowerCase();
    const requester = currentAddress?.toLowerCase() || null;

    // CASE 1: Nickname not used → Available
    if (isZero) {
      return res.status(200).json({
        available: true,
        ownedByYou: false,
      });
    }

    // CASE 2: Nickname is already used by the same user → Allowed
    if (requester && owner === requester) {
      return res.status(200).json({
        available: true,
        ownedByYou: true,
      });
    }

    // CASE 3: Taken by another user → Not available
    return res.status(200).json({
      available: false,
      ownedByYou: false,
    });

  } catch (err) {
    console.error("❌ /api/profile/check-nickname error:", err);
    return res.status(500).json({
      error: err.message || "Server error",
    });
  }
}
