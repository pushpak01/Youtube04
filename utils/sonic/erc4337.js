// utils/sonic/erc4337.js

import { ethers } from "ethers";

/* ------------------------------------------------------------------
   LOAD ENV VARIABLES (SERVER + CLIENT)
------------------------------------------------------------------ */
const ENTRY_POINT = process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS;
const FACTORY = process.env.NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS;
const PAYMASTER = process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS;
const IMPLEMENTATION = process.env.SONIC_ACCOUNT_IMPLEMENTATION; // server side only

if (!ENTRY_POINT || !FACTORY || !PAYMASTER) {
  console.warn("⚠ Missing ERC4337 environment variables.");
}

/* ------------------------------------------------------------------
   ABI IMPORTS
------------------------------------------------------------------ */
import EntryPointABI from "../../artifacts/@account-abstraction/contracts/core/EntryPoint.sol/EntryPoint.json";
import FactoryABI from "../../artifacts/contracts/SonicAccountFactory.sol/SonicAccountFactory.json";
import AccountABI from "../../artifacts/contracts/SonicAccount.sol/SonicAccount.json";

/* ------------------------------------------------------------------
   PROVIDER (Client + Server Safe)
------------------------------------------------------------------ */
export const sonicProvider = new ethers.JsonRpcProvider(
  process.env.NEXT_PUBLIC_SONIC_RPC ||
    "https://rpc.sonic.fantom.network" // fallback rpc
);

/* ------------------------------------------------------------------
   HELPERS
------------------------------------------------------------------ */
const hexlify = (v) => ethers.hexlify(v).replace(/^0x/, "").padStart(64, "0");

/**
 * Convert string → uint256 salt
 */
function stringToUint256Salt(str) {
  return ethers.toBigInt(ethers.keccak256(ethers.toUtf8Bytes(str)));
}

/**
 * Predict smart account address
 */
async function predictSmartAccountAddress(owner, salt) {
  const factory = new ethers.Contract(FACTORY, FactoryABI.abi, sonicProvider);
  return await factory.getAddress(owner, salt);
}

/**
 * Build initCode only if account is NOT deployed
 */
async function getInitCodeIfNeeded(owner, salt) {
  const predicted = await predictSmartAccountAddress(owner, salt);

  const code = await sonicProvider.getCode(predicted);
  const isDeployed = code && code !== "0x";

  if (isDeployed) return "0x";

  // factory.createAccount(owner, salt)
  const initCode = ethers.concat([
    FACTORY,
    new ethers.Interface(FactoryABI.abi).encodeFunctionData("createAccount", [
      owner,
      salt,
    ]),
  ]);

  return initCode;
}

/**
 * Build the UserOperation object
 */
async function buildUserOp({ sender, initCode, callData, paymasterAndData }) {
  // default gas values—can be overridden by bundler
  return {
    sender,
    nonce: 0,
    initCode,
    callData,
    callGasLimit: 300000,
    verificationGasLimit: 300000,
    preVerificationGas: 120000,
    maxFeePerGas: ethers.parseUnits("1", "gwei"),
    maxPriorityFeePerGas: ethers.parseUnits("0.1", "gwei"),
    paymasterAndData: paymasterAndData || "0x",
    signature: "0x",
  };
}

/**
 * Encode call to UserProfile adminCreateProfile()
 */
function encodeAdminCreateProfileCall({
  userProfileAddress,
  sonicAddress,
  storjUrl,
  nickname,
  profilePictureId,
  bio,
}) {
  const userProfile = new ethers.Interface([
    "function adminCreateProfile(address user,string storjUrl,string nickname,uint256 profilePictureId,string bio)",
  ]);

  return userProfile.encodeFunctionData("adminCreateProfile", [
    sonicAddress,
    storjUrl,
    nickname,
    profilePictureId,
    bio,
  ]);
}

/**
 * Sign UserOp hash with a private key
 */
async function signUserOpHash(userOpHash, privateKey) {
  const wallet = new ethers.Wallet(privateKey);
  return wallet.signMessage(ethers.getBytes(userOpHash));
}

/**
 * Calculate userOpHash from EntryPoint.getUserOpHash()
 */
async function getUserOpHash(userOp) {
  const entry = new ethers.Contract(ENTRY_POINT, EntryPointABI.abi, sonicProvider);
  return await entry.getUserOpHash(userOp);
}

/* ------------------------------------------------------------------
   EXPORT CLIENT API
------------------------------------------------------------------ */
export const sonicERC4337 = {
  provider: sonicProvider,

  stringToUint256Salt,
  predictSmartAccountAddress,
  getInitCodeIfNeeded,
  buildUserOp,
  encodeAdminCreateProfileCall,
  getUserOpHash,
  signUserOpHash,

  ENTRY_POINT,
  FACTORY,
  PAYMASTER,
  IMPLEMENTATION,
};
