// components/profile/ProfileHeader.js - UPDATED
import { User, Share2, LogOut, Sparkles, Calendar } from 'lucide-react';

export default function ProfileHeader({ profileData, profile, isOwnProfile, onShare, onDisconnect }) {
  // Use profileData instead of profile for consistency
  const displayData = profileData || profile;

  const getJoinDate = () => {
    if (displayData?.createdAt) {
      // Handle both timestamp formats (seconds or milliseconds)
      const timestamp = Number(displayData.createdAt);
      const date = timestamp > 1000000000000 ? timestamp : timestamp * 1000;
      return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }
    return 'Unknown';
  };

  return (
    <div className="card-holographic p-8 mb-8 relative overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/20 via-purple-500/20 to-pink-500/20 rounded-3xl blur-xl group-hover:blur-2xl transition-all duration-1000"></div>
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-400 via-purple-500 to-cyan-400 animate-pulse"></div>

      <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between space-y-6 lg:space-y-0">
        <div className="flex items-center space-x-6">
          <ProfilePicture profileData={displayData} />

          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-3">
              <h1 className="text-5xl font-bold text-gradient-rainbow font-cyber">
                {displayData?.currentNickname || displayData?.nickname || 'Anonymous'}
              </h1>
              {isOwnProfile && (
                <span className="px-4 py-2 bg-cyan-500/20 text-cyan-400 text-sm font-medium rounded-full border border-cyan-400/30 shadow-neon-blue">
                  <Sparkles size={16} className="inline mr-1" />
                  You
                </span>
              )}
            </div>

            <div className="flex items-center space-x-4 mt-4">
              <div className="flex items-center space-x-2 text-gray-400">
                <Calendar size={18} className="text-cyan-400" />
                <span>Joined {getJoinDate()}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={onShare}
            className="flex items-center space-x-2 px-5 py-3 bg-gray-700/50 hover:bg-gray-600/50 border border-gray-600 rounded-xl transition-all duration-300 hover:scale-105 text-gray-300 hover:text-white hover:shadow-neon-blue group"
          >
            <Share2 size={18} className="group-hover:scale-110 transition-transform" />
            <span>Share</span>
          </button>

          {isOwnProfile && (
            <button
              onClick={onDisconnect}
              className="flex items-center space-x-2 px-5 py-3 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 rounded-xl transition-all duration-300 hover:scale-105 text-red-400 hover:text-red-300 hover:shadow-neon-pink group"
            >
              <LogOut size={18} className="group-hover:scale-110 transition-transform" />
              <span>Disconnect</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfilePicture({ profileData }) {
  const profilePictureUrl = profileData?.profilePictureUrl || profileData?.profilePicture;

  if (profilePictureUrl) {
    return (
      <div className="relative">
        <div className="relative overflow-hidden rounded-full">
          <img
            src={profilePictureUrl}
            alt="Profile"
            className="w-32 h-32 rounded-full object-cover border-4 border-cyan-400 shadow-2xl shadow-cyan-400/30 transition-all duration-500 group-hover:scale-105"
            onError={(e) => {
              console.error('Error loading profile picture:', profilePictureUrl);
              e.target.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 to-emerald-500/10 mix-blend-overlay rounded-full"></div>
        </div>
        <div className="absolute inset-0 bg-cyan-400 rounded-full blur-xl opacity-20 group-hover:opacity-30 transition-opacity duration-500 -z-10"></div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="w-32 h-32 bg-gradient-to-br from-cyan-400 to-purple-500 rounded-full flex items-center justify-center border-4 border-cyan-400 shadow-2xl shadow-cyan-400/30 group-hover:shadow-cyan-400/40 transition-all duration-500 group-hover:scale-105">
        <User size={42} className="text-white" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-br from-green-500/15 to-emerald-500/15 mix-blend-overlay rounded-full"></div>
    </div>
  );
}