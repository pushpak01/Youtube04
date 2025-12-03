// components/profile/tabs/ActivityTab.js
import { Video, Coins } from 'lucide-react';

export default function ActivityTab({ profileData, isOwnProfile }) {
  if (!profileData?.watchHistory || profileData.watchHistory.length === 0) {
    return <EmptyActivityState isOwnProfile={isOwnProfile} />;
  }

  return (
    <div>
      <h3 className="text-2xl font-bold mb-8 flex items-center space-x-3 text-blue-400">
        <Video size={24} />
        <span>Watch History</span>
      </h3>

      <div className="space-y-4">
        {profileData.watchHistory.map((watch, index) => (
          <WatchHistoryItem key={index} watch={watch} />
        ))}
      </div>
    </div>
  );
}

function WatchHistoryItem({ watch }) {
  return (
    <div className="flex items-center justify-between p-6 bg-gray-700/30 rounded-2xl border border-gray-600/30 hover:border-blue-400/30 transition-all duration-300 group hover:scale-[1.02]">
      <div className="flex items-center space-x-4">
        <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-lg">
          <Video size={28} className="text-white" />
        </div>
        <div>
          <div className="font-bold text-white text-xl">Video #{watch.videoId}</div>
          <div className="text-gray-400">
            Watched on {new Date(watch.watchedAt * 1000).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </div>
        </div>
      </div>
      <div className="text-right">
        <div className="text-green-400 font-bold text-2xl flex items-center space-x-2 justify-end">
          <Coins size={24} />
          <span>+{watch.rewardsEarned} S</span>
        </div>
        <div className="text-sm text-gray-400 mt-1">Rewards Earned</div>
      </div>
    </div>
  );
}

function EmptyActivityState({ isOwnProfile }) {
  return (
    <div className="text-center py-16">
      <div className="w-24 h-24 bg-gray-700/50 rounded-full flex items-center justify-center mx-auto mb-6 border border-gray-600">
        <Video size={40} className="text-gray-500" />
      </div>
      <h4 className="text-2xl font-bold text-white mb-3">No Activity Yet</h4>
      <p className="text-gray-400 max-w-md mx-auto text-lg">
        {isOwnProfile
          ? "You haven't watched any videos yet. Start exploring content to earn rewards!"
          : "This user hasn't watched any videos yet."
        }
      </p>
    </div>
  );
}