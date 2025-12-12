// context/SonicWalletContext.js

import { createContext, useContext, useState, useEffect } from "react";
import { sonicAuth } from "../utils/sonic/auth-client";
import { sonicERC4337 } from "../utils/sonic/erc4337";

const SonicWalletContext = createContext();

export function SonicWalletProvider({ children }) {
  /* ---------------------------------------------------------
     GLOBAL STATES
  --------------------------------------------------------- */
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [userInfo, setUserInfo] = useState(null);       // { username, address, hasPassword }
  const [smartAccount, setSmartAccount] = useState(null);
  const [hasProfile, setHasProfile] = useState(false);

  /* ---------------------------
     AUTH MODAL
  ---------------------------- */
  const [showAuthModal, setShowAuthModal] = useState(false);

  /* ---------------------------
     PROFILE CREATION MODAL
  ---------------------------- */
  const [showProfileModal, setShowProfileModal] = useState(false);

  /* ---------------------------------------------------------
     AUTO LOGIN (on browser load)
  --------------------------------------------------------- */
  useEffect(() => {
    (async () => {
      const session = await sonicAuth.autoLogin();
      if (session.success) {
        setIsAuthenticated(true);
        setUserInfo({
          address: session.address,
          username: session.username,
          hasPassword: session.hasPassword
        });

        await refreshSmartAccountAndProfile(session.address);
      }
      setIsLoading(false);
    })();
  }, []);

  /* ---------------------------------------------------------
     REGISTER
  --------------------------------------------------------- */
  const register = async (username, password) => {
    setIsLoading(true);
    try {
      const result = await sonicAuth.register(username, password);

      if (!result.success) {
        return { success: false, error: "Registration failed" };
      }

      setIsAuthenticated(true);
      setUserInfo({
        username,
        address: result.address,
        hasPassword: true
      });

      setSmartAccount(null);
      setHasProfile(false);

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setIsLoading(false);
    }
  };

  /* ---------------------------------------------------------
     LOGIN
  --------------------------------------------------------- */
  const login = async (username, password) => {
    setIsLoading(true);
    try {
      const result = await sonicAuth.login(username, password);

      if (!result.success) {
        return { success: false, error: result.error || "Invalid login" };
      }

      setIsAuthenticated(true);
      setUserInfo({
        username,
        address: result.address,
        hasPassword: true
      });

      await refreshSmartAccountAndProfile(result.address);

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setIsLoading(false);
    }
  };

  /* ---------------------------------------------------------
     REFRESH SMART ACCOUNT + PROFILE INFO
  --------------------------------------------------------- */
  const refreshSmartAccountAndProfile = async (ownerAddress) => {
    if (!ownerAddress) return;

    const saltSeed = `sonic-youtube:${ownerAddress}:${ownerAddress}`;
    const salt = sonicERC4337.stringToUint256Salt(saltSeed);

    const predictedSA = await sonicERC4337.predictSmartAccountAddress(
      ownerAddress,
      salt
    );

    setSmartAccount(predictedSA);

    // Check profile onchain
    const resp = await fetch("/api/profile/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: predictedSA })
    });

    const json = await resp.json();
    setHasProfile(json.exists);
  };

  /* ---------------------------------------------------------
     CHECK PROFILE EXISTS
  --------------------------------------------------------- */
  const checkProfileExists = async () => {
    if (!userInfo?.address) return false;

    const saltSeed = `sonic-youtube:${userInfo.address}:${userInfo.address}`;
    const salt = sonicERC4337.stringToUint256Salt(saltSeed);

    const predictedSA = await sonicERC4337.predictSmartAccountAddress(
      userInfo.address,
      salt
    );

    const resp = await fetch("/api/profile/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: predictedSA })
    });

    const json = await resp.json();
    return json.exists;
  };

  /* ---------------------------------------------------------
     GASLESS PROFILE CREATION
  --------------------------------------------------------- */
  const createProfileGasless = async (data) => {
    const resp = await fetch("/api/profile/create-gasless", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    return resp.json();
  };

  /* ---------------------------------------------------------
     LOGOUT
  --------------------------------------------------------- */
  const logout = () => {
    sonicAuth.logout();
    setIsAuthenticated(false);
    setUserInfo(null);
    setSmartAccount(null);
    setHasProfile(false);
    setShowProfileModal(false);
  };

  /* ---------------------------------------------------------
     OPEN/CLOSE MODALS
  --------------------------------------------------------- */
  const openAuthModal = () => setShowAuthModal(true);
  const closeAuthModal = () => setShowAuthModal(false);

  const openProfileModal = () => setShowProfileModal(true);
  const closeProfileModal = () => setShowProfileModal(false);

  /* ---------------------------------------------------------
     AUTO OPEN PROFILE CREATION (Option C)
  --------------------------------------------------------- */
  useEffect(() => {
    if (isAuthenticated && userInfo?.address && !hasProfile) {
      // Delay for hydration safety
      setTimeout(() => {
        setShowProfileModal(true);
      }, 400);
    }
  }, [isAuthenticated, userInfo, hasProfile]);

  /* ---------------------------------------------------------
     CONTEXT VALUE
  --------------------------------------------------------- */
  return (
    <SonicWalletContext.Provider
      value={{
        isLoading,
        isAuthenticated,
        userInfo,
        smartAccount,
        hasProfile,

        register,
        login,
        logout,

        checkProfileExists,
        refreshSmartAccountAndProfile,
        createProfileGasless,

        showAuthModal,
        openAuthModal,
        closeAuthModal,

        showProfileModal,
        openProfileModal,
        closeProfileModal
      }}
    >
      {children}
    </SonicWalletContext.Provider>
  );
}

export const useSonicWallet = () => useContext(SonicWalletContext);
