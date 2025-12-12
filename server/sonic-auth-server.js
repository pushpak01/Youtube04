// server/sonic-auth-server.js

import crypto from "crypto";
import { ethers } from "ethers";

/**
 * Server-side deterministic wallet derivation.
 * This MUST match client-side derive function exactly.
 *
 * username + password → salt → sha256 → privateKey → wallet
 */
function deriveWalletFromCreds(username, password) {
  if (!username || !password) {
    throw new Error("Missing username or password");
  }

  const seed = `${username}:${password}`;
  const hash = crypto.createHash("sha256").update(seed).digest("hex");

  // MUST be 32 bytes for a valid private key
  const privateKey = "0x" + hash;
  const wallet = new ethers.Wallet(privateKey);

  return {
    privateKey,
    address: wallet.address,
  };
}

/**
 * Export as a namespace-like object
 */
export const sonicAuthServer = {
  deriveWalletFromCreds,
};
