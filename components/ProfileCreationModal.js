// components/ProfileCreationModal.js
import { useState, useEffect } from "react";
import {
  X,
  User,
  Check,
  XCircle,
  AlertCircle,
  Shield,
  Eye,
  EyeOff
} from "lucide-react";

import { useSonicWallet } from "../context/SonicWalletContext";
import { validateStrongPassword } from "../utils/sonic/auth";

const FIXED_PROFILE_PICTURES = [
  { id: 1, url: "/profile-pics/SATHISH.jpg", name: "Sathish" },
  { id: 2, url: "/profile-pics/VEERA.jpg", name: "Veera" },
  { id: 3, url: "/profile-pics/DILLI.jpg", name: "Dilli" },
  { id: 4, url: "/profile-pics/ROSHITH.jpg", name: "Roshith" },
  { id: 5, url: "/profile-pics/PUSHPAK.jpg", name: "Pushpak" },
];

export default function ProfileCreationModal() {
  const {
    isAuthenticated,
    userInfo,
    login,
    register,
    createProfileGasless,
    refreshSmartAccountAndProfile,
    showProfileModal,
    closeProfileModal
  } = useSonicWallet();

  // --------------------------------------------------------
  // FORM STATE
  // --------------------------------------------------------
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");

  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [selectedProfilePicture, setSelectedProfilePicture] = useState(1);

  const [isNicknameAvailable, setIsNicknameAvailable] = useState(null);
  const [nicknameError, setNicknameError] = useState("");
  const [isCheckingNickname, setIsCheckingNickname] = useState(false);

  const [isLoading, setIsLoading] = useState(false);

  // --------------------------------------------------------
  // PREFILL USERNAME
  // --------------------------------------------------------
  useEffect(() => {
    if (userInfo?.username) {
      setUsername(userInfo.username);
    }
  }, [userInfo?.username]);

  // --------------------------------------------------------
  // NICKNAME CHECK (debounced)
  // --------------------------------------------------------
  useEffect(() => {
    let mounted = true;

    const checkNickname = async () => {
      if (!nickname || nickname.length < 3) {
        setIsNicknameAvailable(null);
        setNicknameError("");
        return;
      }

      setIsCheckingNickname(true);
      setNicknameError("");

      try {
        const resp = await fetch("/api/profile/check-nickname", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nickname,
            currentAddress: userInfo?.address || null
          })
        });

        const j = await resp.json();
        if (!mounted) return;

        if (j.error) {
          setNicknameError(j.error);
          setIsNicknameAvailable(false);
        } else {
          setIsNicknameAvailable(j.available || j.ownedByYou);
        }
      } catch (e) {
        if (mounted) {
          setNicknameError("Nickname check failed");
          setIsNicknameAvailable(null);
        }
      } finally {
        if (mounted) setIsCheckingNickname(false);
      }
    };

    const timer = setTimeout(checkNickname, 450);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [nickname, userInfo?.address]);

  // --------------------------------------------------------
  // RESET FORM
  // --------------------------------------------------------
  const resetForm = () => {
    setPassword("");
    setConfirmPassword("");
    setUsername(userInfo?.username || "");
    setNickname("");
    setBio("");
    setSelectedProfilePicture(1);
    setError("");
    setPasswordError("");
    setIsNicknameAvailable(null);
  };

  const handleClose = () => {
    if (isLoading) {
      if (!confirm("Profile creation is in progress. Cancel?")) return;
    }
    closeProfileModal();
    resetForm();
  };

  // --------------------------------------------------------
  // UPLOAD PROFILE JSON → STORJ
  // --------------------------------------------------------
  const uploadProfileToStorj = async (profileData) => {
    const filename = `profiles/${profileData.sonicAddress}/profile.json`;

    const resp = await fetch("/api/storj/upload-json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, data: profileData })
    });

    if (!resp.ok) {
      const j = await resp.json().catch(() => ({ error: "upload failed" }));
      throw new Error(j.error || "Failed to upload profile data");
    }

    const j = await resp.json();
    return j.fileUrl;
  };

  // --------------------------------------------------------
  // SUBMIT (COMPLETE CREATE PROFILE)
  // --------------------------------------------------------
  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError("");
    setPasswordError("");

    // -------------------------------
    // BASIC VALIDATION
    // -------------------------------
    if (!username || username.length < 3) {
      setError("Username must be at least 3 characters");
      return;
    }

    if (!password) {
      setPasswordError("Password is required");
      return;
    }

    if (password !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }

    const strength = validateStrongPassword(password);
    if (!strength.isValid) {
      setPasswordError(strength.errors[0] || "Weak password");
      return;
    }

    if (!nickname || nickname.length < 3) {
      setError("Nickname must be at least 3 characters");
      return;
    }

    if (isNicknameAvailable === false) {
      setError("Nickname is already taken");
      return;
    }

    setIsLoading(true);

    try {
      // --------------------------------------
      // 1) LOGIN → If fails, REGISTER
      // --------------------------------------
      let authenticated = false;

      const loginRes = await login(username, password);
      if (loginRes && loginRes.success) {
        authenticated = true;
      } else {
        const reg = await register(username, password);
        if (!reg || !reg.success) {
          throw new Error(reg?.error || "Registration failed");
        }
        authenticated = true;
      }

      if (!authenticated) throw new Error("Authentication failed");

      // --------------------------------------
      // 2) Prepare profile JSON
      // --------------------------------------
      const profileData = {
        nickname,
        profilePictureId: selectedProfilePicture,
        bio,
        socialLinks: {},
        watchHistory: [],
        totalRewardsEarned: "0",
        preferences: { autoplay: true, quality: "1080p" },
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sonicAddress: userInfo?.address,
        sonicUsername: username
      };

      // --------------------------------------
      // 3) Upload profile JSON → STORJ
      // --------------------------------------
      const storjUrl = await uploadProfileToStorj(profileData);

      // --------------------------------------
      // 4) Call GASLESS profile creation
      // --------------------------------------
      const createRes = await createProfileGasless({
        username,
        password,
        storjUrl,
        nickname,
        bio,
        profilePictureId: selectedProfilePicture
      });

      if (!createRes || !createRes.success) {
        throw new Error(createRes.error || "Gasless profile creation failed");
      }

      // --------------------------------------
      // 5) Refresh smart account + profile
      // --------------------------------------
      await refreshSmartAccountAndProfile(userInfo?.address);

      // --------------------------------------
      // 6) Emit event to other components
      // --------------------------------------
      window.dispatchEvent(
        new CustomEvent("profileCreated", {
          detail: {
            userOpHash: createRes.userOpHash || null,
            smartAccount: createRes.smartAccount || null,
            walletAddress: userInfo?.address,
            gasless: true,
            transactionHash: createRes.transactionHash || null
          }
        })
      );

      // --------------------------------------
      // 7) Close modal + reset
      // --------------------------------------
      resetForm();
      closeProfileModal();

    } catch (err) {
      console.error("Profile create error:", err);
      setError(err?.message || "Failed to create profile");
    } finally {
      setIsLoading(false);
    }
  };

  // --------------------------------------------------------
  // UI — show only when open
  // --------------------------------------------------------
  if (!showProfileModal) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 transition-opacity animate-fadeIn">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto transform transition-all duration-300 scale-100">

        {/* HEADER */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Create Your Profile</h2>
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="p-2 hover:bg-gray-800 rounded-full"
          >
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        {/* SONIC CREDENTIALS */}
        <div className="mb-4 p-3 bg-blue-500/5 border border-blue-500/20 rounded-lg">
          <div className="flex items-center space-x-2 mb-3">
            <Shield size={16} className="text-blue-400" />
            <p className="text-blue-300 text-sm">Sonic Credentials</p>
          </div>

          {/* Username */}
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Sonic username"
            className="w-full px-3 py-2 mb-3 bg-gray-800 border border-gray-600 rounded-lg text-white"
            disabled={isLoading}
          />

          {/* Password */}
          <div className="relative mb-3">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError("");
              }}
              placeholder="Enter password"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white pr-10"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Confirm Password */}
          <div className="relative">
            <input
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white pr-10"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2"
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {passwordError && (
            <p className="text-red-400 text-xs mt-1">{passwordError}</p>
          )}
        </div>

        {/* NICKNAME */}
        <div className="mb-4">
          <label className="block mb-2 text-sm font-medium text-white">
            Nickname
          </label>
          <div className="relative">
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Your public nickname"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white"
              disabled={isLoading}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {isCheckingNickname ? (
                <div className="w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
              ) : isNicknameAvailable === true ? (
                <Check size={16} className="text-green-400" />
              ) : isNicknameAvailable === false ? (
                <XCircle size={16} className="text-red-400" />
              ) : null}
            </div>
          </div>

          {nicknameError && (
            <p className="text-red-400 text-xs mt-1">{nicknameError}</p>
          )}
        </div>

        {/* PROFILE PICTURE */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-white mb-2">
            Profile Picture
          </label>

          <div className="grid grid-cols-3 gap-3">
            {FIXED_PROFILE_PICTURES.map((pic) => (
              <button
                type="button"
                key={pic.id}
                onClick={() => setSelectedProfilePicture(pic.id)}
                className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                  selectedProfilePicture === pic.id
                    ? "border-purple-500 scale-105"
                    : "border-gray-600 hover:border-gray-400"
                }`}
              >
                <img src={pic.url} className="object-cover w-full h-full" />
                {selectedProfilePicture === pic.id && (
                  <div className="absolute inset-0 bg-purple-500/20 flex items-center justify-center">
                    <Check size={20} className="text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* BIO */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-white mb-2">
            Bio (optional)
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={150}
            placeholder="Tell something about yourself..."
            className="w-full h-24 p-3 bg-gray-800 border border-gray-600 rounded-lg text-white resize-none"
          />
          <div className="text-right text-xs text-gray-400 mt-1">
            {bio.length}/150
          </div>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg mb-4">
            <div className="flex items-start space-x-2">
              <AlertCircle className="text-red-400" />
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          </div>
        )}

        {/* SUBMIT BUTTON */}
        <button
          onClick={handleSubmit}
          disabled={
            isLoading ||
            isCheckingNickname ||
            isNicknameAvailable === false
          }
          className="w-full py-3 mb-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg text-white font-semibold hover:scale-105 transition-transform disabled:opacity-50 flex items-center justify-center space-x-2"
        >
          {isLoading ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Creating Profile...</span>
            </>
          ) : (
            <span>Create Profile</span>
          )}
        </button>

        {/* CANCEL */}
        <button
          onClick={handleClose}
          disabled={isLoading}
          className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
