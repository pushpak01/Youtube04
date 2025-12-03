import { useState, useEffect, useRef } from 'react';
import { X, User, Check, XCircle, AlertCircle } from 'lucide-react';
import { useWallet } from '../context/WalletContext';

// Fixed profile picture URLs
const FIXED_PROFILE_PICTURES = [
  { id: 1, url: '/profile-pics/SATHISH.JPG', name: 'Sathish' },
  { id: 2, url: '/profile-pics/VEERA.JPG', name: 'Veera' },
  { id: 3, url: '/profile-pics/DILLI.JPG', name: 'Dilli' },
  { id: 4, url: '/profile-pics/ROSHITH.JPG', name: 'Roshith' },
  { id: 5, url: '/profile-pics/PUSHPAK.JPG', name: 'Pushpak' }
];

export default function ProfileCreationModal() {
  const {
    isConnected,
    walletAddress,
    signMessage
  } = useWallet();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [nickname, setNickname] = useState('');
  const [selectedProfilePicture, setSelectedProfilePicture] = useState(1);
  const [bio, setBio] = useState('');

  // Validation state
  const [isCheckingNickname, setIsCheckingNickname] = useState(false);
  const [isNicknameAvailable, setIsNicknameAvailable] = useState(null);
  const [nicknameError, setNicknameError] = useState('');

  // Refs to prevent multiple initializations
  const hasInitializedRef = useRef(false);

  // Check if profile exists when wallet connects - ONLY ONCE
  useEffect(() => {
    if (isConnected && walletAddress && !hasInitializedRef.current) {
      console.log('🔄 Initial profile check triggered');
      checkProfileExists();
    }
  }, [isConnected, walletAddress]);

  const checkProfileExists = async () => {
    try {
      console.log('🔍 Checking if profile exists for:', walletAddress);
      const response = await fetch('/api/profile/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ walletAddress })
      });

      const { exists } = await response.json();
      console.log('📋 Profile exists:', exists);

      if (!exists && !hasInitializedRef.current) {
        console.log('🎯 Opening profile creation modal - FIRST TIME');
        hasInitializedRef.current = true;
        setIsOpen(true);
      } else {
        console.log('✅ Profile already exists or already initialized');
        setIsOpen(false);
      }
    } catch (error) {
      console.error('❌ Error checking profile:', error);
    }
  };

  // Check nickname availability
  useEffect(() => {
    const checkNicknameAvailability = async () => {
      if (nickname.length >= 3 && nickname.length <= 20) {
        setIsCheckingNickname(true);
        setNicknameError('');

        try {
          const response = await fetch('/api/profile/check-nickname', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nickname })
          });

          const { available, error } = await response.json();
          setIsNicknameAvailable(available);
          if (error) setNicknameError(error);
        } catch (error) {
          console.error('Error checking nickname:', error);
          setIsNicknameAvailable(null);
        } finally {
          setIsCheckingNickname(false);
        }
      } else {
        setIsNicknameAvailable(null);
        if (nickname.length > 0 && nickname.length < 3) {
          setNicknameError('Nickname must be at least 3 characters');
        } else if (nickname.length > 20) {
          setNicknameError('Nickname must be less than 20 characters');
        } else {
          setNicknameError('');
        }
      }
    };

    const debounceTimer = setTimeout(checkNicknameAvailability, 500);
    return () => clearTimeout(debounceTimer);
  }, [nickname]);

  const handleProfilePictureSelect = (pictureId) => {
    setSelectedProfilePicture(pictureId);
  };

  const createProfileData = async () => {
    const profileData = {
      nickname: nickname.trim(),
      profilePictureId: selectedProfilePicture,
      bio: bio.trim(),
      socialLinks: {},
      watchHistory: [],
      totalRewardsEarned: "0",
      preferences: {
        autoplay: true,
        quality: "1080p"
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const filename = `profiles/${walletAddress}/profile.json`;
    console.log('💾 Creating profile data');

    const storjResponse = await fetch('/api/storj/upload-json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: filename,
        data: profileData
      })
    });

    if (!storjResponse.ok) {
      const errorData = await storjResponse.json();
      throw new Error(errorData.error || 'Failed to upload profile data');
    }

    const { fileUrl } = await storjResponse.json();
    console.log('✅ Profile data uploaded to Storj');
    return fileUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLoading) {
      console.log('🚫 Blocking duplicate form submission');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      console.log('🚀 Starting GASLESS profile creation process...');

      // Validation
      if (!nickname.trim()) {
        throw new Error('Nickname is required');
      }

      if (nickname.length < 3 || nickname.length > 20) {
        throw new Error('Nickname must be 3-20 characters');
      }

      if (isNicknameAvailable === false) {
        throw new Error('Nickname is already taken');
      }

      if (isCheckingNickname) {
        throw new Error('Please wait while we check nickname availability');
      }

      // Validate bio length
      if (bio.length > 150) {
        throw new Error('Bio must be 150 characters or less');
      }

      console.log('✅ All validations passed');

      // Create profile data on Storj
      console.log('📦 Creating profile data on Storj...');
      const storjProfileUrl = await createProfileData();

      // User signs a message to prove ownership (GASLESS)
      console.log('✍️ Requesting user signature (gasless)...');

      const messageToSign = `Create Sonic YouTube profile: ${nickname} at ${Date.now()}`;
      const signatureResult = await signMessage(
        messageToSign,
        'gasless_profile_creation'
      );

      console.log('✅ User signature received:', signatureResult.signature);

      // Send to API - OWNER WILL PAY GAS
      console.log('📡 Sending to API for gasless creation...');
      const response = await fetch('/api/profile/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: walletAddress,
          storjUrl: storjProfileUrl,
          nickname: nickname.trim(),
          profilePictureId: selectedProfilePicture,
          bio: bio.trim(),
          userSignature: signatureResult.signature,
          message: messageToSign
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create profile');
      }

      console.log('✅ Profile created successfully via gasless relayer');
      console.log('📝 Transaction hash:', result.transactionHash);

      // Success - close modal
      setIsOpen(false);

      // Show success message and trigger reload
      window.dispatchEvent(new CustomEvent('profileCreated', {
        detail: {
          transactionHash: result.transactionHash,
          walletAddress: walletAddress,
          gasless: true,
          message: 'Profile created successfully! Gas fees were covered by the platform.'
        }
      }));

      // Clear form
      setNickname('');
      setSelectedProfilePicture(1);
      setBio('');

    } catch (error) {
      console.error('❌ Gasless profile creation error:', error);

      // Handle specific error cases
      if (error.message.includes('rejected') || error.message.includes('denied')) {
        setError('Signature was rejected. Please approve the signature to create your profile.');
      } else if (error.message.includes('Signature')) {
        setError('Signature verification failed. Please try again.');
      } else {
        setError(error.message || 'Failed to create profile. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseModal = () => {
    if (isLoading) {
      if (window.confirm('Are you sure you want to cancel? This will interrupt the current operation.')) {
        setIsOpen(false);
      }
    } else {
      setIsOpen(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-2xl max-w-md w-full p-6 border border-gray-700 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-white">Create Your Profile</h3>
            <p className="text-gray-400 text-sm mt-1">
              Set up your YouTube profile
            </p>
          </div>
          <button
            onClick={handleCloseModal}
            className="p-2 hover:bg-gray-800 rounded-full transition-colors"
            disabled={isLoading}
          >
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        {/* Gasless Notice */}
        <div className="mb-4 p-3 bg-green-500/20 border border-green-500/50 rounded-lg">
          <div className="flex items-center space-x-2">
            <span className="text-green-400 text-sm font-medium">
              🚀 100% Gasless Profile Creation
            </span>
          </div>
          <p className="text-green-300 text-xs mt-1">
            Profile creation is completely free! Contract owner pays all gas fees.
          </p>
        </div>

        {/* Signature Notice */}
        <div className="mb-4 p-3 bg-blue-500/20 border border-blue-500/50 rounded-lg">
          <div className="flex items-start space-x-2">
            <span className="text-blue-400 text-sm">📝</span>
            <div>
              <p className="text-blue-400 text-sm font-medium">Signature Required</p>
              <p className="text-blue-300 text-xs mt-1">
                You'll need to sign a message to prove wallet ownership. No gas fees required.
              </p>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg">
            <div className="flex items-start space-x-2">
              <AlertCircle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Nickname */}
          <div>
            <label className="flex items-center space-x-2 text-sm font-medium text-white mb-2">
              <User size={16} />
              <span>Public Nickname</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Your public username"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 pr-10"
                minLength={3}
                maxLength={20}
                required
                disabled={isLoading}
              />
              {nickname.length > 0 && (
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  {isCheckingNickname ? (
                    <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  ) : isNicknameAvailable === true ? (
                    <Check size={16} className="text-green-400" />
                  ) : isNicknameAvailable === false ? (
                    <XCircle size={16} className="text-red-400" />
                  ) : null}
                </div>
              )}
            </div>
            {nicknameError && (
              <p className="text-red-400 text-xs mt-1">{nicknameError}</p>
            )}
            {isNicknameAvailable === true && (
              <p className="text-green-400 text-xs mt-1">Nickname is available!</p>
            )}
            <p className="text-gray-400 text-xs mt-1">
              Visible to everyone • Can be changed up to 3 times
            </p>
          </div>

          {/* Profile Picture Selection */}
          <div>
            <label className="block text-sm font-medium text-white mb-3">
              Choose Profile Picture
            </label>
            <div className="grid grid-cols-3 gap-3">
              {FIXED_PROFILE_PICTURES.map((picture) => (
                <button
                  key={picture.id}
                  type="button"
                  onClick={() => handleProfilePictureSelect(picture.id)}
                  className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                    selectedProfilePicture === picture.id
                      ? 'border-blue-500 ring-2 ring-blue-500/50 scale-105'
                      : 'border-gray-600 hover:border-gray-400'
                  }`}
                  disabled={isLoading}
                >
                  <img
                    src={picture.url}
                    alt={picture.name}
                    className="w-full h-full object-cover"
                  />
                  {selectedProfilePicture === picture.id && (
                    <div className="absolute inset-0 bg-blue-500/20 flex items-center justify-center">
                      <Check size={20} className="text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
            <p className="text-gray-400 text-xs mt-2">
              Choose one of our team profile pictures
            </p>
          </div>

          {/* Bio */}
          <div>
            <label className="block text-sm font-medium text-white mb-2">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell everyone about yourself (max 150 characters)..."
              rows={3}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 resize-none"
              maxLength={150}
              disabled={isLoading}
            />
            <div className="flex justify-between items-center mt-1">
              <p className={`text-xs ${
                bio.length > 140 ? 'text-yellow-400' :
                bio.length === 150 ? 'text-red-400' : 'text-gray-400'
              }`}>
                {bio.length}/150 characters
              </p>
              {bio.length > 140 && bio.length < 150 && (
                <p className="text-yellow-400 text-xs font-medium">
                  {150 - bio.length} characters left
                </p>
              )}
              {bio.length === 150 && (
                <p className="text-red-400 text-xs font-medium">
                  Character limit reached
                </p>
              )}
            </div>
            <p className="text-gray-400 text-xs mt-1">
              Optional • Can be changed up to 3 times
            </p>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading || isCheckingNickname || isNicknameAvailable === false || !nickname.trim()}
            className="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl"
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Creating Profile...</span>
              </>
            ) : (
              <>
                <span>🎯 Create Profile (Gasless)</span>
              </>
            )}
          </button>
        </form>

        {/* Benefits Section */}
        <div className="mt-6 pt-6 border-t border-gray-700">
          <h4 className="text-sm font-semibold text-white mb-3">Gasless Benefits</h4>
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-green-400 text-xs">
              <div className="w-2 h-2 bg-green-400 rounded-full"></div>
              <span>Zero gas fees - completely free for you</span>
            </div>
            <div className="flex items-center space-x-2 text-blue-400 text-xs">
              <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
              <span>Just sign a message - no transaction needed</span>
            </div>
            <div className="flex items-center space-x-2 text-purple-400 text-xs">
              <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
              <span>Instant profile creation</span>
            </div>
            <div className="flex items-center space-x-2 text-cyan-400 text-xs">
              <div className="w-2 h-2 bg-cyan-400 rounded-full"></div>
              <span>Owner covers all blockchain costs</span>
            </div>
          </div>
        </div>

        {/* Gasless Footer */}
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex items-center justify-center space-x-2 text-green-400 text-xs">
            <span>⚡</span>
            <span>
              100% Gasless - Powered by Sonic Blockchain
            </span>
          </div>
          <p className="text-gray-400 text-xs text-center mt-1">
            You pay nothing. We cover all transaction costs.
          </p>
        </div>
      </div>
    </div>
  );
}