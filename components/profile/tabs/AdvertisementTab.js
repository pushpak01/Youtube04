// components/profile/tabs/AdvertisementTab.js
import { Megaphone, Coins } from 'lucide-react';

export default function AdvertisementTab() {
  return (
    <div>
      <h3 className="text-2xl font-bold mb-8 flex items-center space-x-3 text-blue-400">
        <Megaphone size={24} />
        <span>Advertisement Dashboard</span>
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <StatCard
          icon={Megaphone}
          label="Active Campaigns"
          value="3"
          color="blue"
          description="Currently running ad campaigns"
        />
        <StatCard
          icon={Coins}
          label="Ad Budget"
          value="1,250 S"
          color="purple"
          description="Total advertising budget"
        />
      </div>

      <AdvertisingFeatures />
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, description }) {
  const colorClasses = {
    blue: 'from-blue-500/10 to-cyan-500/10 border-blue-400/30',
    purple: 'from-purple-500/10 to-pink-500/10 border-purple-400/30'
  };

  const iconColors = {
    blue: 'bg-blue-500/20 text-blue-400',
    purple: 'bg-purple-500/20 text-purple-400'
  };

  return (
    <div className={`card-holographic p-6 bg-gradient-to-br ${colorClasses[color]}`}>
      <div className="flex items-center space-x-4 mb-4">
        <div className={`p-3 rounded-xl ${iconColors[color]}`}>
          <Icon size={24} />
        </div>
        <div>
          <div className="text-gray-400 text-sm">{label}</div>
          <div className={`text-2xl font-bold text-${color}-400`}>{value}</div>
        </div>
      </div>
      <div className="text-gray-400 text-sm">
        {description}
      </div>
    </div>
  );
}

function AdvertisingFeatures() {
  const features = [
    {
      title: 'Create Campaign',
      description: 'Launch new advertising campaigns'
    },
    {
      title: 'Audience Targeting',
      description: 'Reach your target demographics'
    },
    {
      title: 'Performance Analytics',
      description: 'Track campaign performance'
    },
    {
      title: 'Budget Management',
      description: 'Manage your advertising budget'
    }
  ];

  return (
    <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
      <h4 className="text-xl font-bold mb-4 text-cyan-400">Advertising Features</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((feature, index) => (
          <div key={index} className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
            <h5 className="font-semibold text-white mb-2">{feature.title}</h5>
            <p className="text-gray-400 text-sm">{feature.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}