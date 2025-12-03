// components/profile/tabs/RewardsTab.js
import { Coins, Video } from 'lucide-react';

export default function RewardsTab({ profileData }) {
  const totalRewards = profileData?.totalRewardsEarned || '0';

  return (
    <div>
      <h3 className="text-2xl font-bold mb-8 flex items-center space-x-3 text-green-400">
        <Coins size={24} />
        <span>Rewards Earned</span>
      </h3>

      <div className="grid grid-cols-1 gap-6">
        <TotalRewardsCard totalRewards={totalRewards} />
      </div>

      {profileData?.watchHistory && profileData.watchHistory.length > 0 && (
        <RecentRewardsList watchHistory={profileData.watchHistory} />
      )}
    </div>
  );
}

function TotalRewardsCard({ totalRewards }) {
  return (
    <div className="card-holographic p-8 bg-gradient-to-br from-green-500/10 to-emerald-500/10 border-green-400/30">
      <div className="flex items-center space-x-6 mb-4">
        <div className="p-4 bg-green-500/20 rounded-2xl">
          <Coins size={32} className="text-green-400" />
        </div>
        <div>
          <div className="text-gray-400 text-lg mb-2">Total Rewards Earned</div>
          <div className="text-4xl font-bold text-green-400">
            {totalRewards} S
          </div>
        </div>
      </div>
      <div className="text-gray-400 text-sm">
        Total rewards earned from watching videos on SonicVision
      </div>
    </div>
  );
}

function RecentRewardsList({ watchHistory }) {
  return (
    <div className="mt-8">
      <h4 className="text-xl font-bold mb-6 text-cyan-400">Recent Rewards</h4>
      <div className="space-y-4">
        {watchHistory.slice(0, 5).map((watch, index) => (
          <RewardItem key={index} watch={watch} />
        ))}
      </div>
    </div>
  );
}

function RewardItem({ watch }) {
  return (
    <div className="flex items-center justify-between p-5 bg-gray-700/30 rounded-2xl border border-gray-600/30 hover:border-green-400/30 transition-all duration-300">
      <div className="flex items-center space-x-4">
        <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center">
          <Video size={20} className="text-green-400" />
        </div>
        <div>
          <div className="font-semibold text-white">Video #{watch.videoId}</div>
          <div className="text-sm text-gray-400">
            {new Date(watch.watchedAt * 1000).toLocaleDateString()}
          </div>
        </div>
      </div>
      <div className="text-green-400 font-bold text-xl">
        +{watch.rewardsEarned} S
      </div>
    </div>
  );
}