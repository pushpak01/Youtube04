import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import { useSonicWallet } from '../../context/SonicWalletContext';

import ParticleBackground from '../../components/ui/ParticleBackground';
import ProfileHeader from '../../components/profile/ProfileHeader';
import ProfileTabs from '../../components/profile/ProfileTabs';
import TabContent from '../../components/profile/TabContent';
import DisconnectModal from '../../components/profile/DisconnectModal';
import LoadingState from '../../components/profile/LoadingState';
import ErrorState from '../../components/profile/ErrorState';

export default function ProfilePage() {
  const router = useRouter();
  const { address } = router.query;

  const {
    isAuthenticated,
    userInfo,
    logout
  } = useSonicWallet();

  const [profile, setProfile] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // NEW: Smart account address (NOT EOA)
  const currentUserAddress = userInfo?.smartAccountAddress || null;

  useEffect(() => {
    console.log('🔄 Profile page mounted with address:', address);
    if (address) {
      loadProfile();
    } else {
      setLoading(false);
    }
  }, [address]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError('');

      await new Promise(res => setTimeout(res, 400));

      const response = await fetch('/api/profile/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress: address }) // ALWAYS smart account
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Failed to load profile');

      if (!data.exists) {
        setError('Profile not found for this address.');
        setProfile(null);
        setProfileData(null);
        return;
      }

      setProfile(data.profile);
      setProfileData(data.profile);

    } catch (err) {
      console.error('❌ Load profile error:', err);
      setError('Failed to load profile: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    logout();
    setShowDisconnectModal(false);
    router.push('/');
  };

  const copyAddress = async () => {
    if (address) {
      await navigator.clipboard.writeText(address);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    }
  };

  const shareProfile = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profileData?.currentNickname || 'User'} Profile`,
          text: `Check this SonicVision profile`,
          url: window.location.href
        });
      } catch (err) {
        copyAddress();
      }
    } else {
      copyAddress();
    }
  };

  // IMPORTANT — OWN PROFILE CHECK MUST USE SMART ACCOUNT
  const isOwnProfile =
    isAuthenticated &&
    currentUserAddress &&
    currentUserAddress.toLowerCase() === address?.toLowerCase();

  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} router={router} />;

  if (!profile) {
    return (
      <div className="min-h-screen bg-dark-900 text-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl text-cyan-400">Profile Not Found</h2>
          <p className="text-gray-400 mt-2">
            This smart account has not created a profile yet.
          </p>
          <button
            onClick={() => router.push("/")}
            className="mt-6 px-6 py-3 bg-cyan-600 hover:bg-cyan-700 rounded-lg"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-900 text-white relative">
      <ParticleBackground />

      <div className="relative z-10 max-w-7xl mx-auto p-6">
        <ProfileHeader
          profileData={profileData}
          profile={profile}
          isOwnProfile={isOwnProfile}
          onShare={shareProfile}
          onDisconnect={() => setShowDisconnectModal(true)}
        />

        <ProfileTabs activeTab={activeTab} onTabChange={setActiveTab} />

        <TabContent
          activeTab={activeTab}
          profileData={profileData}
          address={address}
          isOwnProfile={isOwnProfile}
          copiedAddress={copiedAddress}
          onCopyAddress={copyAddress}
          walletAddress={address} // ALWAYS smart account
        />
      </div>

      <DisconnectModal
        isOpen={showDisconnectModal}
        onClose={() => setShowDisconnectModal(false)}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}
