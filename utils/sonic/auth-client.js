// utils/sonic/auth-client.js
import {
  createSonicWallet,
  getSonicAddress,
  validateStrongPassword
} from "./auth";
import {
  storeWalletData,
  getWalletData,
  clearWalletData,
  createSession,
  getSession,
  clearSession
} from "./storage";
import { ethers } from "ethers";

class SonicAuth {
  constructor() {
    this.currentWallet = null;
    this.session = null;
  }

  /* ----------------------------------------------------------
     REGISTER
  ---------------------------------------------------------- */
  async register(username, password) {
    const strength = validateStrongPassword(password);
    if (!strength.isValid) throw new Error(strength.errors[0]);

    const { wallet, address } = await createSonicWallet(username, password);

    // Verify signature works
    const message = `Sonic Register ${Date.now()}`;
    const sig = await wallet.signMessage(message);
    const recovered = ethers.verifyMessage(message, sig);

    if (recovered.toLowerCase() !== address.toLowerCase()) {
      throw new Error("Signature verification failed");
    }

    storeWalletData({ username, address, hasPassword: true });

    this.session = createSession(address, username);
    this.currentWallet = wallet;

    return {
      success: true,
      username,
      address,
      wallet,
      session: this.session
    };
  }

  /* ----------------------------------------------------------
     LOGIN
  ---------------------------------------------------------- */
  async login(username, password) {
    const expectedAddress = await getSonicAddress(username, password);
    const stored = getWalletData();

    if (!stored || stored.address.toLowerCase() !== expectedAddress.toLowerCase()) {
      throw new Error("Invalid username or password");
    }

    const { wallet } = await createSonicWallet(username, password);

    const challenge = `Sonic Login ${Date.now()}`;
    const sig = await wallet.signMessage(challenge);
    const recovered = ethers.verifyMessage(challenge, sig);

    if (recovered.toLowerCase() !== expectedAddress.toLowerCase()) {
      throw new Error("Password incorrect");
    }

    this.currentWallet = wallet;
    this.session = createSession(expectedAddress, username);

    return {
      success: true,
      username,
      address: expectedAddress,
      wallet,
      session: this.session
    };
  }

  /* ----------------------------------------------------------
     AUTO LOGIN
  ---------------------------------------------------------- */
  async autoLogin() {
    const session = getSession();
    const stored = getWalletData();

    if (!session || !stored) return { success: false };
    if (Date.now() > session.expires) {
      clearSession();
      return { success: false };
    }

    return {
      success: true,
      username: stored.username,
      address: stored.address,
      hasPassword: false,
      session
    };
  }

  /* ----------------------------------------------------------
     SIGN MESSAGE
  ---------------------------------------------------------- */
  async signMessage(msg) {
    if (!this.currentWallet) throw new Error("Password login required");
    const sig = await this.currentWallet.signMessage(msg);
    return { success: true, signature: sig };
  }

  /* ----------------------------------------------------------
     LOGOUT
  ---------------------------------------------------------- */
  logout() {
    clearSession();
    this.currentWallet = null;
    this.session = null;
    return { success: true };
  }
}

export const sonicAuth = new SonicAuth();
