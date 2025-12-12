// pages/api/profile/update-nickname.js

import { ethers } from "ethers";
import { sonicAuthServer } from "../../../server/sonic-auth-server";
import { sonicERC4337 } from "../../../utils/sonic/erc4337";
import UserProfileABI from "../../../artifacts/contracts/UserProfile.sol/UserProfile.json";

const RPC = process.env.NEXT_PUBLIC_SONIC_BUNDLER_URL;
const ENTRY = process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS;
const PROFILE = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS;
const PAYMASTER = process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS;

/**
 * GASLESS updateNickname(newNickname)
 * Signed using Sonic deterministic EO owner's private key
 */
export default async function handler(req, res) {
  try {
    if (req.method !== "POST")
      return res.status(405).json({ success: false, error: "Method not allowed" });

    const { username, password, newNickname } = req.body;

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

    // 2) Derive deterministic EO Owner wallet
    const derived = sonicAuthServer.deriveWalletFromCreds(username, password);
    const ownerWallet = new ethers.Wallet(derived.privateKey);
    const owner = derived.address;

    // 3) Predict smart account
    const salt = sonicERC4337.stringToSalt(owner);
    const smartAccount = await sonicERC4337.predictAddress(owner, salt);

    // 4) Check nickname availability
    const rpc = new ethers.JsonRpcProvider(process.env.NEXT_PUBLIC_SONIC_CHAIN_RPC);
    const contract = new ethers.Contract(PROFILE, UserProfileABI.abi, rpc);

    const exists = await contract.nicknameToAddress(newNickname);
    if (exists !== ethers.ZeroAddress) {
      return res.status(400).json({
        success: false,
        error: "Nickname already taken",
      });
    }

    // 5) Encode updateNickname call
    const iface = new ethers.Interface(UserProfileABI.abi);
    const callData = iface.encodeFunctionData("updateNickname", [newNickname]);

    // 6) InitCode: ensure smart account exists
    const initCode = await sonicERC4337.getInitCode(owner, salt);

    // 7) Build the userOperation
    const userOp = await sonicERC4337.buildUserOp({
      sender: smartAccount,
      initCode,
      callData,
      ownerWallet,
      paymaster: PAYMASTER,
    });

    // 8) Send UserOp → bundler
    const bundler = new ethers.JsonRpcProvider(RPC);
    const userOpHash = await bundler.send("eth_sendUserOperation", [
      userOp,
      ENTRY,
    ]);

    return res.status(200).json({
      success: true,
      action: "nickname_update_submitted",
      newNickname,
      userOpHash,
      smartAccount,
    });

  } catch (err) {
    console.error("❌ update-nickname error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}
