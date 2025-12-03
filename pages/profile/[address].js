// pages/profile/[address].js - UPDATED VERSION
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import { useWallet } from '../../context/WalletContext';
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
  const { walletAddress, disconnectWallet, isConnected } = useWallet();

  const [profile, setProfile] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    console.log('🔄 Profile page mounted with address:', address);
    if (address) {
      loadProfile();
    } else {
      console.log('❌ No address parameter found');
      setLoading(false);
    }
  }, [address]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('📡 Loading profile for address:', address);

      // Add a small loading delay for better UX
      await new Promise(resolve => setTimeout(resolve, 500));

      const response = await fetch('/api/profile/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress: address })
      });

      console.log('📡 API Response status:', response.status);

      const data = await response.json();
      console.log('📡 API Response data:', data);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load profile');
      }

      if (!data.exists) {
        setError('Profile not found. This address has not created a profile yet.');
        setProfile(null);
        setProfileData(null);
        return;
      }

      if (data.error) {
        setError(data.error);
        return;
      }

      // Handle the profile data structure
      console.log('✅ Profile data received:', data);

      // Set both profile and profileData for compatibility
      setProfile(data.profile);
      setProfileData(data.profile); // Use the same data for both

    } catch (error) {
      console.error('❌ Error loading profile:', error);
      setError('Failed to load profile: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    disconnectWallet();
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
          title: `${profileData?.currentNickname || 'Anonymous'} Profile`,
          text: `Check out ${profileData?.currentNickname || 'Anonymous'}'s profile on SonicVision`,
          url: window.location.href,
        });
      } catch (err) {
        console.log('Error sharing:', err);
        copyAddress();
      }
    } else {
      copyAddress();
    }
  };

  const isOwnProfile = isConnected && walletAddress?.toLowerCase() === address?.toLowerCase();

  // Show loading state
  if (loading) {
    return <LoadingState />;
  }

  // Show error state
  if (error) {
    return <ErrorState error={error} router={router} />;
  }

  // Show profile not found state
  if (!profile && !error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-dark-800 text-white relative">
        <ParticleBackground />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-cyan-400 mb-4">Profile Not Found</h2>
            <p className="text-gray-400 mb-6">This wallet address has not created a profile yet.</p>
            <button
              onClick={() => router.push('/')}
              className="px-6 py-3 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors"
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show profile content
  return (
    <div className="min-h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-dark-800 text-white relative">
      <ParticleBackground />
      <div className="cyber-grid opacity-20 pointer-events-none fixed inset-0"></div>
      <div className="animated-gradient-bg fixed inset-0 z-0"></div>

      <div className="relative z-10">
        <div className="max-w-7xl mx-auto p-6">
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
            walletAddress={isOwnProfile ? walletAddress : address}
          />
        </div>
      </div>

      <DisconnectModal
        isOpen={showDisconnectModal}
        onClose={() => setShowDisconnectModal(false)}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}