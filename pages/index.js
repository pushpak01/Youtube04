// pages/index.js

import Head from "next/head";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";

// NEW — SonicWallet
import { useSonicWallet } from "../context/SonicWalletContext";

// Components
import NeonHeader from "../components/layout/NeonHeader";
import CategoriesBar from "../components/layout/CategoriesBar";
import ParticleBackground from "../components/ui/ParticleBackground";
import HeroSection from "../components/sections/HeroSection";
import VideoGrid from "../components/sections/VideoGrid";
import ProfileCreationModal from "../components/ProfileCreationModal";

// Hooks
import useMobileDetection from "../components/hooks/useMobileDetection";

export default function UltraSonicVision() {
  const router = useRouter();
  const { isMobile } = useMobileDetection();

  // NEW — from SonicWalletContext
  const {
    isAuthenticated,
    userInfo,
    smartAccount,
    checkProfileExists,
  } = useSonicWallet();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const sonicAddress = userInfo?.address || null;

  /* -------------------------------------------------------------
      AUTO LOAD USER PROFILE
  ------------------------------------------------------------- */
  useEffect(() => {
    if (isAuthenticated && smartAccount) {
      loadUserProfile();
    } else {
      setUserProfile(null);
    }
  }, [isAuthenticated, smartAccount]);

  /* -------------------------------------------------------------
      LOAD USER PROFILE (FIXED FOR NEW ARCHITECTURE)
  ------------------------------------------------------------- */
  const loadUserProfile = async () => {
    try {
      if (!smartAccount) return;
      setProfileLoading(true);

      console.log("🔍 Loading profile for smart account:", smartAccount);

      // NEW — checkProfileExists returns **boolean**
      const exists = await checkProfileExists();

      if (!exists) {
        console.log("ℹ️ No profile found for this user");
        setUserProfile(null);
        return;
      }

      // Fetch the full profile from backend
      const response = await fetch("/api/profile/get", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: smartAccount }),
      });

      if (!response.ok) {
        console.error("❌ Failed to fetch profile data");
        setUserProfile(null);
        return;
      }

      const { profileData } = await response.json();

      console.log("📋 Profile Data Loaded:", profileData);
      setUserProfile(profileData);
    } catch (err) {
      console.error("❌ loadUserProfile error:", err);
      setUserProfile(null);
    } finally {
      setProfileLoading(false);
    }
  };

  /* -------------------------------------------------------------
      LISTEN FOR PROFILE CREATED EVENT
  ------------------------------------------------------------- */
  useEffect(() => {
    const onCreated = (event) => {
      console.log("🎉 Profile Created Event:", event.detail);
      loadUserProfile();
    };

    window.addEventListener("profileCreated", onCreated);
    return () => window.removeEventListener("profileCreated", onCreated);
  }, []);

  /* -------------------------------------------------------------
      UI RENDER
  ------------------------------------------------------------- */
  return (
    <div className="min-h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-dark-800 text-white overflow-x-hidden">
      <Head>
        <title>SonicVision — Next Gen Decentralized Media</title>
        <meta
          name="description"
          content="Experience the future of decentralized video content on Sonic Blockchain"
        />
      </Head>

      {/* Visual FX */}
      <ParticleBackground />
      <div className="fixed inset-0 cyber-grid opacity-20 pointer-events-none z-1"></div>

      {/* Header */}
      <NeonHeader
        isMobile={isMobile}
        router={router}
        onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
        userProfile={userProfile}
        profileLoading={profileLoading}
        sonicAddress={sonicAddress}
        sonicUsername={userInfo?.username}
      />

      {/* Main Content */}
      <div className="relative z-10">
        <main className={`transition-all duration-500 ${isMobile ? "pb-24" : ""}`}>
          <CategoriesBar isMobile={isMobile} />
          <HeroSection />
          <VideoGrid isMobile={isMobile} router={router} />
        </main>
      </div>

      {/* Profile Creation Modal */}
      <ProfileCreationModal />
    </div>
  );
}
