// components/layout/NeonHeader.js
import { useState } from "react";
import Link from "next/link";
import { Search, Mic, Video, Bell, User, Wallet, LogOut, Rocket } from "lucide-react";
import { useSonicWallet } from "../../context/SonicWalletContext";

export default function NeonHeader({
  isMobile,
  onSidebarToggle,
  router,
  userProfile,
  profileLoading,
  sonicAddress,
  sonicUsername,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const {
    isAuthenticated,
    hasProfile,
    openAuthModal,
    openProfileModal,
    logout,
  } = useSonicWallet();

  const profilePicture =
    userProfile?.profilePictureUrl || userProfile?.profilePicture || userProfile?.profileImage || null;

  const handleSearch = (e) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <header className="flex items-center justify-between px-6 py-4 bg-dark-900 bg-opacity-90 backdrop-blur-4xl border-b border-cyan-400/20 sticky top-0 z-50 shadow-neon-blue">
      <div className="flex items-center space-x-3 cursor-pointer group" onClick={() => router.push("/")}>
        <div className="relative">
          <div className="w-12 h-12 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-2xl flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-500 shadow-neon-blue animate-float">
            <Rocket size={28} className="text-white" />
          </div>
          <div className="absolute -inset-1 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-2xl blur opacity-30 group-hover:opacity-70 transition-opacity duration-300" />
        </div>

        {!isMobile && (
          <div className="flex flex-col">
            <span className="text-2xl font-bold text-gradient-rainbow animate-gradient-flow">SonicVision</span>
            <span className="text-xs text-cyan-400 -mt-1 animate-pulse">Decentralized Media</span>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className="flex items-center justify-center flex-1 max-w-2xl mx-8">
          <div className="flex items-center space-x-3 w-full">
            <div className={`flex-1 relative transition-all duration-500 ${isSearchFocused ? "scale-105" : ""}`}>
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-2xl blur opacity-30 animate-pulse" />
              <form onSubmit={handleSearch} className="relative w-full">
                <div className="flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => setIsSearchFocused(false)}
                    placeholder="Explore decentralized universe..."
                    className="w-full px-6 py-4 bg-dark-800 border-2 border-cyan-400/50 rounded-2xl text-white pr-16 text-lg shadow-inner-neon"
                  />
                  <button
                    type="submit"
                    className="absolute right-2 p-3 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-xl hover:scale-110 hover:rotate-12 shadow-neon-blue"
                    aria-label="Search"
                  >
                    <Search size={20} className="text-white" />
                  </button>
                </div>
              </form>
            </div>

            <button className="p-4 hover:bg-cyan-400/10 rounded-2xl hover:scale-110 group relative neon-border">
              <Mic size={22} className="text-cyan-400" />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center space-x-3">
        {!isMobile && (
          <>
            <button className="p-3 hover:bg-purple-400/10 rounded-2xl hover:scale-110 group neon-border">
              <Video size={22} className="text-purple-400" />
            </button>
            <button className="p-3 hover:bg-pink-400/10 rounded-2xl hover:scale-110 group relative neon-border">
              <Bell size={22} className="text-pink-400" />
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-400 rounded-full animate-bounce" />
            </button>
          </>
        )}

        {/* AUTH / PROFILE */}
        {!isAuthenticated && (
          <button
            onClick={() => openAuthModal()}
            className="px-6 py-3 bg-gradient-to-r from-cyan-400 to-purple-500 text-white font-bold rounded-2xl hover:scale-105 shadow-lg flex items-center space-x-2"
          >
            <Wallet size={18} />
            <span>Connect Wallet</span>
          </button>
        )}

        {isAuthenticated && !hasProfile && (
          <button
            onClick={() => openProfileModal()}
            className="px-6 py-3 bg-gradient-to-r from-green-400 to-blue-500 text-white font-bold rounded-2xl hover:scale-105 shadow-lg flex items-center space-x-2"
          >
            <User size={18} />
            <span>Create Profile</span>
          </button>
        )}

        {isAuthenticated && hasProfile && (
          <Link href={`/profile/${sonicAddress}`} className="p-1 hover:scale-110 group relative cursor-pointer">
            <div className="absolute -inset-1 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-full blur opacity-30 group-hover:opacity-70" />
            {profileLoading ? (
              <div className="w-10 h-10 bg-gray-600 rounded-full flex items-center justify-center border-2 border-cyan-400 relative animate-pulse">
                <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : profilePicture ? (
              <img src={profilePicture} alt="Profile" className="w-10 h-10 rounded-full object-cover border-2 border-cyan-400 shadow-neon-blue relative" />
            ) : (
              <div className="w-10 h-10 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-full flex items-center justify-center border-2 border-cyan-400 shadow-neon-blue relative">
                <User size={18} className="text-white" />
              </div>
            )}
          </Link>
        )}

        {isAuthenticated && (
          <button onClick={() => logout()} className="p-3 hover:bg-red-500/20 rounded-2xl hover:scale-110 group neon-border flex items-center" title="Logout">
            <LogOut size={20} className="text-red-400" />
          </button>
        )}
      </div>
    </header>
  );
}
