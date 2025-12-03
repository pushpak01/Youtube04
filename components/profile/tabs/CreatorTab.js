// components/profile/tabs/CreatorTab.js
import { Film, Plus, X, Upload, BarChart3, DollarSign, Users, Check, XCircle } from 'lucide-react';
import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import {
  checkChannelNameAvailable,
  checkUsernameAvailable,
  checkIsCreator,
  getCreatorProfile
} from '../../../utils/creatorContract';

const CREATOR_REGISTRY_ADDRESS = process.env.NEXT_PUBLIC_CREATOR_REGISTRY_ADDRESS;

export default function CreatorTab({ walletAddress }) {
  const [showForm, setShowForm] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [creatorProfile, setCreatorProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkCreatorStatus();
  }, [walletAddress]);

  const checkCreatorStatus = async () => {
    if (!walletAddress || !CREATOR_REGISTRY_ADDRESS) return;

    try {
      setLoading(true);
      const creatorStatus = await checkIsCreator(walletAddress, CREATOR_REGISTRY_ADDRESS);
      setIsCreator(creatorStatus);

      if (creatorStatus) {
        const profile = await getCreatorProfile(walletAddress, CREATOR_REGISTRY_ADDRESS);
        setCreatorProfile(profile);
      }
    } catch (error) {
      console.error('Error checking creator status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBecomeCreator = () => {
    setShowForm(true);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400"></div>
      </div>
    );
  }

  if (isCreator && creatorProfile) {
    return (
      <div>
        <h3 className="text-2xl font-bold mb-8 flex items-center space-x-3 text-purple-400">
          <Film size={24} />
          <span>Creator Studio</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="card-holographic p-6 bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-400/30">
            <div className="flex items-center space-x-4 mb-4">
              <div className="p-3 rounded-xl bg-purple-500/20 text-purple-400">
                <Film size={24} />
              </div>
              <div>
                <div className="text-gray-400 text-sm">Channel Name</div>
                <div className="text-2xl font-bold text-purple-400">{creatorProfile.channelName}</div>
              </div>
            </div>
            <div className="text-gray-400 text-sm">
              @{creatorProfile.username}
            </div>
          </div>
          <div className="card-holographic p-6 bg-gradient-to-br from-green-500/10 to-emerald-500/10 border-green-400/30">
            <div className="flex items-center space-x-4 mb-4">
              <div className="p-3 rounded-xl bg-green-500/20 text-green-400">
                <Check size={24} />
              </div>
              <div>
                <div className="text-gray-400 text-sm">Status</div>
                <div className="text-2xl font-bold text-green-400">Verified Creator</div>
              </div>
            </div>
            <div className="text-gray-400 text-sm">
              Joined {new Date(Number(creatorProfile.createdAt) * 1000).toLocaleDateString()}
            </div>
          </div>
        </div>

        <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
          <h4 className="text-xl font-bold mb-4 text-cyan-400">Creator Dashboard</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
              <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                <Upload size={16} className="text-purple-400" />
                <span>Upload Content</span>
              </h5>
              <p className="text-gray-400 text-sm">Start uploading videos to your channel</p>
            </div>
            <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
              <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                <BarChart3 size={16} className="text-blue-400" />
                <span>Analytics</span>
              </h5>
              <p className="text-gray-400 text-sm">View your channel performance</p>
            </div>
            <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
              <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                <DollarSign size={16} className="text-green-400" />
                <span>Monetization</span>
              </h5>
              <p className="text-gray-400 text-sm">Earn from your content</p>
            </div>
            <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
              <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                <Users size={16} className="text-amber-400" />
                <span>Audience</span>
              </h5>
              <p className="text-gray-400 text-sm">Manage your community</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!showForm ? (
        <div>
          <h3 className="text-2xl font-bold mb-8 flex items-center space-x-3 text-purple-400">
            <Film size={24} />
            <span>Creator Studio</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="card-holographic p-6 bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-400/30">
              <div className="flex items-center space-x-4 mb-4">
                <div className="p-3 rounded-xl bg-purple-500/20 text-purple-400">
                  <Upload size={24} />
                </div>
                <div>
                  <div className="text-gray-400 text-sm">Ready to Create</div>
                  <div className="text-2xl font-bold text-purple-400">Start Your Journey</div>
                </div>
              </div>
              <div className="text-gray-400 text-sm">
                Build your audience on our decentralized platform
              </div>
            </div>
            <div className="card-holographic p-6 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border-cyan-400/30">
              <div className="flex items-center space-x-4 mb-4">
                <div className="p-3 rounded-xl bg-cyan-500/20 text-cyan-400">
                  <DollarSign size={24} />
                </div>
                <div>
                  <div className="text-gray-400 text-sm">Potential Earnings</div>
                  <div className="text-2xl font-bold text-cyan-400">Earn Tokens</div>
                </div>
              </div>
              <div className="text-gray-400 text-sm">
                Monetize your content with S tokens
              </div>
            </div>
          </div>

          <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
            <h4 className="text-xl font-bold mb-4 text-cyan-400">Creator Benefits</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
                <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                  <Upload size={16} className="text-purple-400" />
                  <span>Upload Content</span>
                </h5>
                <p className="text-gray-400 text-sm">Share your videos on decentralized storage</p>
              </div>
              <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
                <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                  <DollarSign size={16} className="text-green-400" />
                  <span>Earn Revenue</span>
                </h5>
                <p className="text-gray-400 text-sm">Get paid in S tokens for your content</p>
              </div>
              <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
                <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                  <BarChart3 size={16} className="text-blue-400" />
                  <span>Analytics</span>
                </h5>
                <p className="text-gray-400 text-sm">Track your channel performance</p>
              </div>
              <div className="p-4 bg-gray-800/30 rounded-xl border border-gray-600/30">
                <h5 className="font-semibold text-white mb-2 flex items-center space-x-2">
                  <Users size={16} className="text-amber-400" />
                  <span>Build Community</span>
                </h5>
                <p className="text-gray-400 text-sm">Grow your audience on Sonic Blockchain</p>
              </div>
            </div>

            <button
              onClick={handleBecomeCreator}
              className="w-full mt-6 px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-semibold rounded-xl transition-all duration-200 transform hover:scale-105 shadow-lg hover:shadow-purple-500/25 border border-purple-400/30"
            >
              Become a Creator
            </button>
          </div>
        </div>
      ) : (
        <CreatorForm
          onClose={() => setShowForm(false)}
          walletAddress={walletAddress}
          onCreatorRegistered={checkCreatorStatus}
        />
      )}
    </div>
  );
}

function CreatorForm({ onClose, walletAddress, onCreatorRegistered }) {
  const [formData, setFormData] = useState({
    channelName: '',
    username: '',
    description: '',
    profilePicture: null,
    bannerImage: null,
    links: [''],
    contactEmail: ''
  });

  const [availability, setAvailability] = useState({
    channelName: null,
    username: null
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({
    profilePicture: 0,
    bannerImage: 0
  });

  // Check availability when channelName or username changes
  useEffect(() => {
    const checkAvailability = async () => {
      if (formData.channelName.length >= 3) {
        setCheckingAvailability(true);
        const available = await checkChannelNameAvailable(formData.channelName, CREATOR_REGISTRY_ADDRESS);
        setAvailability(prev => ({ ...prev, channelName: available }));
        setCheckingAvailability(false);
      } else {
        setAvailability(prev => ({ ...prev, channelName: null }));
      }
    };

    const timeoutId = setTimeout(checkAvailability, 500);
    return () => clearTimeout(timeoutId);
  }, [formData.channelName]);

  useEffect(() => {
    const checkAvailability = async () => {
      if (formData.username.length >= 3) {
        setCheckingAvailability(true);
        const available = await checkUsernameAvailable(formData.username, CREATOR_REGISTRY_ADDRESS);
        setAvailability(prev => ({ ...prev, username: available }));
        setCheckingAvailability(false);
      } else {
        setAvailability(prev => ({ ...prev, username: null }));
      }
    };

    const timeoutId = setTimeout(checkAvailability, 500);
    return () => clearTimeout(timeoutId);
  }, [formData.username]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleLinkChange = (index, value) => {
    const newLinks = [...formData.links];
    newLinks[index] = value;
    setFormData(prev => ({ ...prev, links: newLinks }));
  };

  const addLink = () => {
    if (formData.links.length < 5) {
      setFormData(prev => ({ ...prev, links: [...prev.links, ''] }));
    }
  };

  const removeLink = (index) => {
    setFormData(prev => ({
      ...prev,
      links: prev.links.filter((_, i) => i !== index)
    }));
  };

  const uploadFilesToStorj = async () => {
    let profilePictureUrl = '';
    let bannerImageUrl = '';

    if (formData.profilePicture) {
      setUploadProgress(prev => ({ ...prev, profilePicture: 50 }));

      const profileFormData = new FormData();
      profileFormData.append('file', formData.profilePicture);
      profileFormData.append('walletAddress', walletAddress);

      const profileResponse = await fetch('/api/storj/upload-profile', {
        method: 'POST',
        body: profileFormData,
      });

      if (!profileResponse.ok) {
        const errorData = await profileResponse.json();
        throw new Error(errorData.error || 'Failed to upload profile picture');
      }

      const profileResult = await profileResponse.json();
      profilePictureUrl = profileResult.url;
      setUploadProgress(prev => ({ ...prev, profilePicture: 100 }));
    }

    if (formData.bannerImage) {
      setUploadProgress(prev => ({ ...prev, bannerImage: 50 }));

      const bannerFormData = new FormData();
      bannerFormData.append('file', formData.bannerImage);
      bannerFormData.append('walletAddress', walletAddress);

      const bannerResponse = await fetch('/api/storj/upload-banner', {
        method: 'POST',
        body: bannerFormData,
      });

      if (!bannerResponse.ok) {
        const errorData = await bannerResponse.json();
        throw new Error(errorData.error || 'Failed to upload banner image');
      }

      const bannerResult = await bannerResponse.json();
      bannerImageUrl = bannerResult.url;
      setUploadProgress(prev => ({ ...prev, bannerImage: 100 }));
    }

    return { profilePictureUrl, bannerImageUrl };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!walletAddress || !CREATOR_REGISTRY_ADDRESS) return;

    // Validate availability
    if (availability.channelName === false) {
      alert('Channel name is already taken. Please choose another one.');
      return;
    }
    if (availability.username === false) {
      alert('Username is already taken. Please choose another one.');
      return;
    }
    if (availability.channelName === null || availability.username === null) {
      alert('Please check the availability of your channel name and username.');
      return;
    }

    // Validate required fields
    if (!formData.channelName || !formData.username || !formData.description) {
      alert('Please fill in all required fields.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Upload files to Storj
      const { profilePictureUrl, bannerImageUrl } = await uploadFilesToStorj();

      // Create signature message
      const message = `Register Creator - ${formData.channelName} - ${formData.username} - ${profilePictureUrl} - ${walletAddress}`;

      // Sign the message
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const signature = await signer.signMessage(message);

      // Call backend API to register creator
      const response = await fetch('/api/creator/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          walletAddress,
          channelName: formData.channelName,
          username: formData.username,
          storjProfileUrl: profilePictureUrl,
          storjBannerUrl: bannerImageUrl,
          description: formData.description,
          contactEmail: formData.contactEmail,
          externalLinks: formData.links.filter(link => link.trim() !== ''),
          signature
        })
      });

      // Parse response text first to handle potential BigInt issues
      const responseText = await response.text();
        let result;
        try {
          result = JSON.parse(responseText);
        } catch (parseError) {
          console.error('Failed to parse response:', responseText);
          throw new Error('Invalid response from server');
        }

        if (!response.ok) {
          throw new Error(result.error || 'Failed to register creator');
        }

        console.log('✅ Creator registered successfully:', result);
        alert('Creator profile created successfully!');
        onCreatorRegistered();
        onClose();
      } catch (error) {
        console.error('Error creating creator profile:', error);

        // Provide more specific error messages
        if (error.message.includes('user already creator')) {
          alert('You are already registered as a creator.');
        } else if (error.message.includes('Channel name already taken')) {
          alert('Channel name is already taken. Please choose another one.');
        } else if (error.message.includes('Username already taken')) {
          alert('Username is already taken. Please choose another one.');
        } else if (error.message.includes('Invalid signature')) {
          alert('Signature verification failed. Please try again.');
        } else {
          alert('Error creating creator profile: ' + error.message);
        }
      } finally {
        setIsSubmitting(false);
        setUploadProgress({ profilePicture: 0, bannerImage: 0 });
      }
  };

  const getAvailabilityIcon = (status) => {
    if (status === null) return null;
    if (status === true) return <Check size={16} className="text-green-400" />;
    return <XCircle size={16} className="text-red-400" />;
  };

  const getAvailabilityText = (status) => {
    if (status === null) return '';
    if (status === true) return 'Available';
    return 'Already taken';
  };

  const validateFile = (file, type) => {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

    if (!validTypes.includes(file.type)) {
      alert('Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.');
      return false;
    }

    if (type === 'profile' && file.size > 4 * 1024 * 1024) {
      alert('Profile picture must be 4MB or less.');
      return false;
    }

    if (type === 'banner' && file.size > 6 * 1024 * 1024) {
      alert('Banner image must be 6MB or less.');
      return false;
    }

    return true;
  };

  const handleFileChange = (field, file) => {
    if (!file) return;

    const fileType = field === 'profilePicture' ? 'profile' : 'banner';
    if (validateFile(file, fileType)) {
      handleInputChange(field, file);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-bold flex items-center space-x-3 text-purple-400">
          <Film size={24} />
          <span>Create Your Channel</span>
        </h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-800/50 rounded-xl transition-colors border border-gray-600/30"
        >
          <X size={20} className="text-gray-400" />
        </button>
      </div>

      <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Channel Name with Availability Check */}
          <div>
            <label className="block text-sm font-medium text-cyan-300 mb-2">
              Channel Name *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={formData.channelName}
                onChange={(e) => handleInputChange('channelName', e.target.value)}
                className="w-full px-4 py-3 bg-gray-800/50 border border-cyan-400/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:bg-gray-800/70 transition-all duration-200"
                placeholder="Enter your channel name (3-50 characters)"
                minLength={3}
                maxLength={50}
              />
              {formData.channelName.length >= 3 && (
                <div className="absolute right-3 top-3 flex items-center space-x-2">
                  {checkingAvailability ? (
                    <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    getAvailabilityIcon(availability.channelName)
                  )}
                  <span className={`text-xs ${
                    availability.channelName === true ? 'text-green-400' :
                    availability.channelName === false ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    {getAvailabilityText(availability.channelName)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Username with Availability Check */}
          <div>
            <label className="block text-sm font-medium text-cyan-300 mb-2">
              Username *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={formData.username}
                onChange={(e) => handleInputChange('username', e.target.value)}
                className="w-full px-4 py-3 bg-gray-800/50 border border-cyan-400/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:bg-gray-800/70 transition-all duration-200"
                placeholder="Choose a username (3-30 characters)"
                minLength={3}
                maxLength={30}
              />
              {formData.username.length >= 3 && (
                <div className="absolute right-3 top-3 flex items-center space-x-2">
                  {checkingAvailability ? (
                    <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    getAvailabilityIcon(availability.username)
                  )}
                  <span className={`text-xs ${
                    availability.username === true ? 'text-green-400' :
                    availability.username === false ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    {getAvailabilityText(availability.username)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Profile Picture */}
          <div>
            <label className="block text-sm font-medium text-purple-300 mb-3">
              Profile Picture
              {uploadProgress.profilePicture > 0 && (
                <span className="ml-2 text-cyan-400 text-xs">
                  Uploading... {uploadProgress.profilePicture}%
                </span>
              )}
            </label>
            <div className="flex items-center space-x-4">
              <div className="w-24 h-24 bg-gray-800/50 rounded-full border-2 border-dashed border-purple-400/30 flex items-center justify-center">
                {formData.profilePicture ? (
                  <img
                    src={URL.createObjectURL(formData.profilePicture)}
                    alt="Profile preview"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <Film size={28} className="text-purple-400" />
                )}
              </div>
              <div className="flex-1">
                <input
                  type="file"
                  accept=".png,.gif,.jpg,.jpeg,.webp"
                  onChange={(e) => handleFileChange('profilePicture', e.target.files[0])}
                  className="w-full text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-purple-500 file:text-white hover:file:bg-purple-600 transition-colors"
                />
                <p className="text-xs text-gray-400 mt-2">
                  Recommended: 98×98px, PNG, JPEG, WebP, or GIF, 4MB or less
                </p>
              </div>
            </div>
          </div>

          {/* Banner Image */}
          <div>
            <label className="block text-sm font-medium text-purple-300 mb-3">
              Banner Image
              {uploadProgress.bannerImage > 0 && (
                <span className="ml-2 text-cyan-400 text-xs">
                  Uploading... {uploadProgress.bannerImage}%
                </span>
              )}
            </label>
            <div className="border-2 border-dashed border-purple-400/30 rounded-xl p-6 text-center bg-gray-800/20">
              {formData.bannerImage ? (
                <img
                  src={URL.createObjectURL(formData.bannerImage)}
                  alt="Banner preview"
                  className="w-full h-32 object-cover rounded-lg mb-4 border border-cyan-400/20"
                />
              ) : (
                <Film size={48} className="mx-auto text-purple-400 mb-4" />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange('bannerImage', e.target.files[0])}
                className="w-full text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-cyan-500 file:text-white hover:file:bg-cyan-600 transition-colors"
              />
              <p className="text-xs text-gray-400 mt-2">
                Recommended: 2048×1152px, 6MB or less. This will appear across the top of your channel.
              </p>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-cyan-300 mb-2">
              Channel Description *
            </label>
            <textarea
              required
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              rows={6}
              maxLength={1000}
              className="w-full px-4 py-3 bg-gray-800/50 border border-cyan-400/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:bg-gray-800/70 transition-all duration-200 resize-none"
              placeholder="Tell viewers about your channel and content..."
            />
            <div className="flex justify-between items-center mt-2">
              <span className="text-xs text-gray-400">
                Maximum 1000 characters
              </span>
              <span className={`text-xs ${formData.description.length > 900 ? 'text-amber-400' : 'text-gray-400'}`}>
                {formData.description.length}/1000
              </span>
            </div>
          </div>

          {/* External Links */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <label className="block text-sm font-medium text-purple-300">
                External Links
              </label>
              <span className="text-xs text-gray-400">
                {formData.links.length}/5 links
              </span>
            </div>
            <div className="space-y-3">
              {formData.links.map((link, index) => (
                <div key={index} className="flex space-x-2">
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => handleLinkChange(index, e.target.value)}
                    placeholder="https://example.com"
                    className="flex-1 px-4 py-3 bg-gray-800/50 border border-purple-400/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 focus:bg-gray-800/70 transition-all duration-200"
                  />
                  {formData.links.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLink(index)}
                      className="px-4 py-3 bg-red-500/20 text-red-400 rounded-xl hover:bg-red-500/30 transition-colors border border-red-400/30"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
              {formData.links.length < 5 && (
                <button
                  type="button"
                  onClick={addLink}
                  className="flex items-center space-x-2 px-4 py-3 text-cyan-400 hover:text-cyan-300 transition-colors hover:bg-cyan-500/10 rounded-xl"
                >
                  <Plus size={16} />
                  <span className="text-sm">Add another link</span>
                </button>
              )}
            </div>
          </div>

          {/* Contact Info */}
          <div>
            <label className="block text-sm font-medium text-cyan-300 mb-2">
              Contact Email
            </label>
            <input
              type="email"
              value={formData.contactEmail}
              onChange={(e) => handleInputChange('contactEmail', e.target.value)}
              className="w-full px-4 py-3 bg-gray-800/50 border border-cyan-400/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 focus:bg-gray-800/70 transition-all duration-200"
              placeholder="email@example.com"
            />
            <p className="text-xs text-gray-400 mt-2">
              This email may appear in your channel's About section for business inquiries.
            </p>
          </div>

          {/* Submit Buttons */}
          <div className="flex space-x-4 pt-4 border-t border-gray-600/30">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 px-6 py-3 border border-gray-600 text-gray-300 rounded-xl hover:bg-gray-800/50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting ||
                availability.channelName === false ||
                availability.username === false ||
                availability.channelName === null ||
                availability.username === null
              }
              className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-purple-600 transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:transform-none disabled:hover:scale-100 border border-cyan-400/30"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Creating Channel...</span>
                </div>
              ) : (
                'Create Channel on Blockchain'
              )}
            </button>
          </div>

          {/* Blockchain Info */}
          <div className="text-center pt-4 border-t border-gray-600/30">
            <p className="text-xs text-gray-400">
              Your channel data will be stored securely on Sonic Blockchain and Storj decentralized storage
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}