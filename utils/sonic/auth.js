// utils/sonic/auth.js
import { pbkdf2 } from "@noble/hashes/pbkdf2";
import { sha256 } from "@noble/hashes/sha256";
import { utf8ToBytes, bytesToHex } from "@noble/hashes/utils";
import { ethers } from "ethers";

/* ----------------------------------------------------------
   OPTION A — STRONG PASSWORD VALIDATION
---------------------------------------------------------- */
export function validateStrongPassword(password) {
  const errors = [];

  if (password.length < 12) errors.push("Must be at least 12 characters");
  if (!/[A-Z]/.test(password)) errors.push("Must include an uppercase letter");
  if (!/[a-z]/.test(password)) errors.push("Must include a lowercase letter");
  if (!/[0-9]/.test(password)) errors.push("Must include a number");
  if (!/[^A-Za-z0-9]/.test(password)) errors.push("Must include a special symbol");

  return {
    isValid: errors.length === 0,
    errors
  };
}

/* ----------------------------------------------------------
   DERIVE PRIVATE KEY (DETERMINISTIC)
---------------------------------------------------------- */
export async function deriveSonicPrivateKey(username, password) {
  if (!username || !password) throw new Error("Missing username/password");

  const seed = `sonic:${username}:${password}:chain-14601:v1`;
  const seedBytes = utf8ToBytes(seed);

  const salt = utf8ToBytes("sonic-youtube-salt-strong-v1");

  // PBKDF2 100,000 iterations
  const derived = pbkdf2(sha256, seedBytes, salt, {
    c: 100000,
    dkLen: 32,
  });

  return "0x" + bytesToHex(derived);
}

/* ----------------------------------------------------------
   CREATE WALLET
---------------------------------------------------------- */
export async function createSonicWallet(username, password) {
  const privateKey = await deriveSonicPrivateKey(username, password);
  const wallet = new ethers.Wallet(privateKey);

  return {
    wallet,
    address: wallet.address,
    privateKey
  };
}

/* ----------------------------------------------------------
   GET ADDRESS ONLY (NO PRIVATE KEY EXPOSURE)
---------------------------------------------------------- */
export async function getSonicAddress(username, password) {
  const pk = await deriveSonicPrivateKey(username, password);
  return new ethers.Wallet(pk).address;
}
