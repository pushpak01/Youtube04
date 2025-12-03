import { ethers } from 'ethers';

// Sonic Testnet RPC
const SONIC_RPC = process.env.SONIC_RPC_URL || 'https://rpc.testnet.soniclabs.com';
const provider = new ethers.JsonRpcProvider(SONIC_RPC);

// UPDATED Profile Contract ABI with new fields (no legal name, added bio)
const PROFILE_ABI = [
  "function profileExists(address user) external view returns (bool)",
  "function getProfile(address user) external view returns (tuple(string storjProfileUrl, uint256 createdAt, uint256 nonce, uint256 nicknameChangeCount, string currentNickname, uint256 profilePictureId, string bio, uint256 bioChangeCount, uint256 lastBioChange))",
  "function getNicknameChangeCount(address user) external view returns (uint256)",
  "function getProfilePictureId(address user) external view returns (uint256)",
  "function getNicknameHistory(address user) external view returns (string[] memory)",
  "function getBio(address user) external view returns (string memory)",
  "function getBioChangeCount(address user) external view returns (uint256)",
  "function getRemainingBioChanges(address user) external view returns (uint256)",
  "function canChangeBio(address user) external view returns (bool)"
];

// Use the new contract address
const PROFILE_CONTRACT_ADDRESS = process.env.PROFILE_CONTRACT_ADDRESS;

// Fixed profile picture URLs - use your actual file names
const FIXED_PROFILE_PICTURES = [
  { id: 1, url: '/profile-pics/SATHISH.JPG', name: 'Sathish' },
  { id: 2, url: '/profile-pics/VEERA.JPG', name: 'Veera' },
  { id: 3, url: '/profile-pics/DILLI.JPG', name: 'Dilli' },
  { id: 4, url: '/profile-pics/ROSHITH.JPG', name: 'Roshith' },
  { id: 5, url: '/profile-pics/PUSHPAK.JPG', name: 'Pushpak' }
];

// Function to convert storj:// URL to downloadable URL
const convertStorjUrlToDownloadable = (storjUrl) => {
  if (!storjUrl || !storjUrl.startsWith('storj://')) {
    return storjUrl;
  }

  // Convert: storj://sonic-profile/profile-pictures/filename.png
  // To: /api/storj/download?file=profile-pictures/filename.png
  const filePath = storjUrl.replace('storj://sonic-profile/', '');
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  return `${baseUrl}/api/storj/download?file=${encodeURIComponent(filePath)}`;
};

// Function to get profile picture URL by ID
const getProfilePictureUrl = (profilePictureId) => {
  const picture = FIXED_PROFILE_PICTURES.find(p => p.id === profilePictureId);
  return picture ? picture.url : FIXED_PROFILE_PICTURES[0].url;
};

// Function to get profile picture name by ID
const getProfilePictureName = (profilePictureId) => {
  const picture = FIXED_PROFILE_PICTURES.find(p => p.id === profilePictureId);
  return picture ? picture.name : 'Default Avatar';
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { walletAddress } = req.body;

    console.log('🔍 Checking profile for:', walletAddress);

    // Validate wallet address
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      console.log('❌ Invalid wallet address:', walletAddress);
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    // Normalize address
    const normalizedAddress = ethers.getAddress(walletAddress);

    // If no contract deployed yet, return false
    if (!PROFILE_CONTRACT_ADDRESS) {
      console.log('❌ No contract address configured');
      return res.status(200).json({
        exists: false,
        error: 'Contract not deployed'
      });
    }

    console.log('📋 Using contract:', PROFILE_CONTRACT_ADDRESS);

    const contract = new ethers.Contract(PROFILE_CONTRACT_ADDRESS, PROFILE_ABI, provider);

    try {
      const exists = await contract.profileExists(normalizedAddress);
      console.log('📋 Profile exists:', exists);

      // If profile exists, load full profile data
      if (exists) {
        console.log('📦 Loading full profile data...');
        const onChainProfile = await contract.getProfile(normalizedAddress);
        console.log('📋 On-chain profile data:', {
          storjProfileUrl: onChainProfile.storjProfileUrl,
          nickname: onChainProfile.currentNickname,
          profilePictureId: Number(onChainProfile.profilePictureId),
          nicknameChangeCount: Number(onChainProfile.nicknameChangeCount),
          createdAt: Number(onChainProfile.createdAt),
          bio: onChainProfile.bio ? onChainProfile.bio.substring(0, 50) + '...' : 'empty',
          bioLength: onChainProfile.bio ? onChainProfile.bio.length : 0,
          bioChangeCount: Number(onChainProfile.bioChangeCount)
        });

        let profileData = null;
        let storjError = null;
        let nicknameHistory = [];

        // Load nickname history
        try {
          nicknameHistory = await contract.getNicknameHistory(normalizedAddress);
          console.log('📝 Nickname history:', nicknameHistory);
        } catch (historyError) {
          console.log('⚠️ Could not load nickname history:', historyError.message);
          // If history fails, at least include current nickname
          nicknameHistory = [onChainProfile.currentNickname];
        }

        // Load bio data from contract
        let bioData = {
          bio: onChainProfile.bio || "",
          bioChangeCount: Number(onChainProfile.bioChangeCount) || 0,
          lastBioChange: Number(onChainProfile.lastBioChange) || 0,
          remainingBioChanges: Math.max(0, 3 - (Number(onChainProfile.bioChangeCount) || 0)),
          bioLength: onChainProfile.bio ? onChainProfile.bio.length : 0
        };

        // Load profile data from Storj if available
        if (onChainProfile.storjProfileUrl && onChainProfile.storjProfileUrl !== '') {
          try {
            // Extract the path from storj:// URL
            const storjUrl = onChainProfile.storjProfileUrl.replace('storj://', '');
            // Remove bucket name from path if present
            const filePath = storjUrl.replace('sonic-profile/', '');

            console.log('📦 Loading Storj data from path:', filePath);

            const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
            const storjResponse = await fetch(`${baseUrl}/api/storj/download?file=${encodeURIComponent(filePath)}`);

            if (storjResponse.ok) {
              profileData = await storjResponse.json();
              console.log('✅ Loaded profile data from Storj');

              // Ensure profilePictureId from contract takes precedence over Storj data
              if (onChainProfile.profilePictureId) {
                profileData.profilePictureId = Number(onChainProfile.profilePictureId);
                profileData.profilePictureUrl = getProfilePictureUrl(profileData.profilePictureId);
                profileData.profilePictureName = getProfilePictureName(profileData.profilePictureId);
              }

              // Convert any Storj URLs to downloadable URLs
              if (profileData.profilePicture && profileData.profilePicture.startsWith('storj://')) {
                profileData.profilePicture = convertStorjUrlToDownloadable(profileData.profilePicture);
                console.log('🖼️ Converted profile picture URL:', profileData.profilePicture);
              }

              // Merge bio data from contract with Storj data
              // Contract bio takes precedence over Storj bio
              if (onChainProfile.bio && onChainProfile.bio.trim() !== '') {
                profileData.bio = onChainProfile.bio;
              }
              profileData.bioChangeCount = bioData.bioChangeCount;
              profileData.remainingBioChanges = bioData.remainingBioChanges;
              profileData.lastBioChange = bioData.lastBioChange;
              profileData.bioLength = bioData.bioLength;
            } else {
              storjError = `Storj response: ${storjResponse.status}`;
              console.log('❌ Storj response not OK:', storjResponse.status);
            }
          } catch (storjError) {
            console.error('❌ Error loading Storj data:', storjError);
            storjError = storjError.message;
          }
        }

        // Build complete profile response
        const responseData = {
          exists: true,
          profile: {
            // On-chain data (always available)
            walletAddress: normalizedAddress,
            storjProfileUrl: onChainProfile.storjProfileUrl,
            createdAt: Number(onChainProfile.createdAt),
            nonce: Number(onChainProfile.nonce),
            nicknameChangeCount: Number(onChainProfile.nicknameChangeCount),
            currentNickname: onChainProfile.currentNickname,
            profilePictureId: Number(onChainProfile.profilePictureId),
            profilePictureUrl: getProfilePictureUrl(Number(onChainProfile.profilePictureId)),
            profilePictureName: getProfilePictureName(Number(onChainProfile.profilePictureId)),
            nicknameHistory: nicknameHistory,
            remainingNicknameChanges: Math.max(0, 3 - Number(onChainProfile.nicknameChangeCount)),

            // Bio data from contract
            bio: onChainProfile.bio || "",
            bioChangeCount: Number(onChainProfile.bioChangeCount) || 0,
            remainingBioChanges: Math.max(0, 3 - (Number(onChainProfile.bioChangeCount) || 0)),
            lastBioChange: Number(onChainProfile.lastBioChange) || 0,
            bioLength: onChainProfile.bio ? onChainProfile.bio.length : 0,

            // Storj data (if available)
            ...profileData
          },
          storjError: storjError, // Include error info for debugging
          onChainData: {
            nickname: onChainProfile.currentNickname,
            profilePictureId: Number(onChainProfile.profilePictureId),
            changeCount: Number(onChainProfile.nicknameChangeCount),
            remainingChanges: Math.max(0, 3 - Number(onChainProfile.nicknameChangeCount)),
            bio: onChainProfile.bio || "",
            bioChangeCount: Number(onChainProfile.bioChangeCount) || 0,
            remainingBioChanges: Math.max(0, 3 - (Number(onChainProfile.bioChangeCount) || 0)),
            bioLength: onChainProfile.bio ? onChainProfile.bio.length : 0
          }
        };

        console.log('✅ Sending complete profile data:', {
          nickname: responseData.profile.currentNickname,
          profilePictureId: responseData.profile.profilePictureId,
          changeCount: responseData.profile.nicknameChangeCount,
          remainingChanges: responseData.profile.remainingNicknameChanges,
          bioLength: responseData.profile.bioLength,
          bioChangeCount: responseData.profile.bioChangeCount,
          remainingBioChanges: responseData.profile.remainingBioChanges,
          hasStorjData: !!profileData
        });

        return res.status(200).json(responseData);
      }

      console.log('❌ Profile does not exist');
      return res.status(200).json({
        exists: false,
        profile: null
      });

    } catch (error) {
      // If contract call fails, assume no profile
      console.error('❌ Contract call error:', error);
      return res.status(200).json({
        exists: false,
        profile: null,
        error: 'Contract call failed: ' + error.message
      });
    }

  } catch (error) {
    console.error('❌ Profile check error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
}