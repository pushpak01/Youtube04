// components/profile/TabContent.js
import OverviewTab from './tabs/OverviewTab';
import ActivityTab from './tabs/ActivityTab';
import AdvertisementTab from './tabs/AdvertisementTab';
import CreatorTab from './tabs/CreatorTab';
import RewardsTab from './tabs/RewardsTab';
import WalletTab from './tabs/WalletTab';

export default function TabContent({ activeTab, profileData, address, isOwnProfile, copiedAddress, onCopyAddress, walletAddress }) {
  const tabComponents = {
    overview: <OverviewTab profileData={profileData} isOwnProfile={isOwnProfile} />,
    activity: <ActivityTab profileData={profileData} isOwnProfile={isOwnProfile} />,
    advertisement: <AdvertisementTab />,
    creator: <CreatorTab walletAddress={walletAddress} />,
    rewards: <RewardsTab profileData={profileData} />,
    wallet: <WalletTab address={address} copiedAddress={copiedAddress} onCopyAddress={onCopyAddress} />
  };

  return (
    <div className="card-holographic p-8">
      {tabComponents[activeTab]}
    </div>
  );
}