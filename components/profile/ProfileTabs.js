// components/profile/ProfileTabs.js
import { Eye, Video, Megaphone, Film, Coins, Wallet } from 'lucide-react';

const tabs = [
  { id: 'overview', label: 'Overview', icon: Eye },
  { id: 'activity', label: 'Activity', icon: Video },
  { id: 'advertisement', label: 'Advertisement', icon: Megaphone },
  { id: 'creator', label: 'Creator', icon: Film },
  { id: 'rewards', label: 'Rewards', icon: Coins },
  { id: 'wallet', label: 'Wallet', icon: Wallet }
];

export default function ProfileTabs({ activeTab, onTabChange }) {
  return (
    <div className="card-holographic p-2 mb-6">
      <div className="flex space-x-1">
        {tabs.map(tab => {
          const IconComponent = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 py-4 px-4 rounded-xl text-sm font-medium transition-all duration-300 flex items-center justify-center space-x-2 ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-cyan-500 to-purple-500 text-white shadow-lg shadow-cyan-500/25'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
              }`}
            >
              <IconComponent size={16} />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}