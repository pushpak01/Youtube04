import { ethers } from 'ethers';

const SONIC_RPC = process.env.NEXT_PUBLIC_SONIC_RPC || 'https://rpc.testnet.soniclabs.com';
const PROFILE_CONTRACT_ADDRESS = process.env.PROFILE_CONTRACT_ADDRESS;
const GAS_RELAY_ADDRESS = process.env.GAS_RELAY_ADDRESS;

console.log('🔧 Gas Relay System Config:', {
  profileContract: PROFILE_CONTRACT_ADDRESS,
  gasRelay: GAS_RELAY_ADDRESS,
  rpc: SONIC_RPC
});

// Profile Contract ABI
export const PROFILE_ABI = [
  // User Functions
  "function createProfile(string memory storjUrl, string memory nickname, uint256 profilePictureId, string memory bio) external",

  // Admin Functions (for gasless system)
  "function adminCreateProfile(address user, string calldata storjUrl, string calldata nickname, uint256 profilePictureId, string calldata bio) external",
  "function setGasRelay(address _gasRelay) external",

  // Getters
  "function getProfile(address user) external view returns (tuple(string storjProfileUrl, uint256 createdAt, uint256 nonce, uint256 nicknameChangeCount, string currentNickname, uint256 profilePictureId, string bio, uint256 bioChangeCount, uint256 lastBioChange))",
  "function profileExists(address user) external view returns (bool)",
  "function isNicknameAvailable(string calldata nickname) external view returns (bool)",
  "function getNicknameChangeCount(address user) external view returns (uint256)",
  "function getProfilePictureId(address user) external view returns (uint256)",
  "function getNicknameHistory(address user) external view returns (string[] memory)",
  "function getBio(address user) external view returns (string memory)",
  "function gasRelay() external view returns (address)",

  // Events
  "event ProfileCreated(address indexed user, string storjUrl, uint256 profilePictureId, string nickname, uint256 timestamp)"
];

// Gas Relay Contract ABI
export const GAS_RELAY_ABI = [
  "function relayCreateProfile(address user, string calldata storjUrl, string calldata nickname, uint256 profilePictureId, string calldata bio, uint256 nonce, bytes calldata signature) external",
  "function getMessageHash(address user, string calldata storjUrl, string calldata nickname, uint256 profilePictureId, string calldata bio, uint256 nonce) external pure returns (bytes32)",
  "function getEthSignedMessageHash(bytes32 messageHash) external pure returns (bytes32)",
  "function usedNonces(address user, uint256 nonce) external view returns (bool)",
  "function owner() external view returns (address)",
  "function userProfile() external view returns (address)",

  // Events
  "event ProfileRelayed(address indexed user, uint256 nonce, uint256 timestamp)"
];

export const getProvider = () => {
  return new ethers.JsonRpcProvider(SONIC_RPC);
};

// Get user's signer from connected wallet
export const getUserSigner = async () => {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('No wallet found. Please connect your wallet first.');
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return signer;
  } catch (error) {
    console.error('Error getting user signer:', error);
    throw new Error('Failed to get wallet signer. Please check your wallet connection.');
  }
};

// Get owner signer (for gas relay - backend use only)
export const getOwnerSigner = () => {
  if (!process.env.DEPLOYER_PRIVATE_KEY) {
    throw new Error('DEPLOYER_PRIVATE_KEY not found in environment variables');
  }

  const provider = getProvider();
  const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
  return wallet;
};

export const getProfileContract = (address = null, signer = null) => {
  const contractAddress = address || PROFILE_CONTRACT_ADDRESS;

  if (!contractAddress) {
    throw new Error('Profile contract address not found');
  }

  const provider = getProvider();
  const contractSigner = signer || provider;

  return new ethers.Contract(contractAddress, PROFILE_ABI, contractSigner);
};

export const getGasRelayContract = (address = null, signer = null) => {
  const contractAddress = address || GAS_RELAY_ADDRESS;

  if (!contractAddress) {
    throw new Error('Gas relay contract address not found');
  }

  const provider = getProvider();
  const contractSigner = signer || provider;

  return new ethers.Contract(contractAddress, GAS_RELAY_ABI, contractSigner);
};

// ============================================================================
// GAS RELAY FUNCTIONS (User sends, you pay gas)
// ============================================================================

// Generate message hash for user to sign
export const generateMessageHash = async (userAddress, storjUrl, nickname, profilePictureId, bio, nonce) => {
  try {
    const gasRelayContract = getGasRelayContract();
    const messageHash = await gasRelayContract.getMessageHash(
      userAddress,
      storjUrl,
      nickname,
      profilePictureId,
      bio || "",
      nonce
    );
    return messageHash;
  } catch (error) {
    console.error('Error generating message hash:', error);
    throw error;
  }
};

// Get Ethereum signed message hash
export const getEthSignedMessageHash = async (messageHash) => {
  try {
    const gasRelayContract = getGasRelayContract();
    const ethSignedMessageHash = await gasRelayContract.getEthSignedMessageHash(messageHash);
    return ethSignedMessageHash;
  } catch (error) {
    console.error('Error getting ETH signed message hash:', error);
    throw error;
  }
};

// Check if nonce is used
export const isNonceUsed = async (userAddress, nonce) => {
  try {
    const gasRelayContract = getGasRelayContract();
    const used = await gasRelayContract.usedNonces(userAddress, nonce);
    return used;
  } catch (error) {
    console.error('Error checking nonce:', error);
    return true; // Assume used if error
  }
};

// Gas Relay Profile Creation (User signs, you pay gas)
export const createProfileViaGasRelay = async (userAddress, storjUrl, nickname, profilePictureId, bio, nonce, signature) => {
  try {
    console.log('🔄 Gas Relay: Creating profile for user:', {
      userAddress,
      nickname,
      profilePictureId,
      nonce
    });

    const ownerSigner = getOwnerSigner();
    const gasRelayContract = getGasRelayContract(null, ownerSigner);

    console.log('💰 Owner paying gas fees via relay for user:', userAddress);

    const tx = await gasRelayContract.relayCreateProfile(
      userAddress,
      storjUrl,
      nickname,
      profilePictureId,
      bio || "",
      nonce,
      signature,
      {
        gasLimit: 400000 // Slightly higher for relay
      }
    );

    console.log('📮 Gas relay transaction sent:', tx.hash);

    // Wait for confirmation
    const receipt = await tx.wait();
    console.log('✅ Gas relay transaction confirmed:', {
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      user: userAddress
    });

    return {
      transaction: tx,
      receipt: receipt
    };
  } catch (error) {
    console.error('❌ Gas relay profile creation error:', error);

    if (error.reason) {
      throw new Error(error.reason);
    } else if (error.info && error.info.error) {
      throw new Error(error.info.error.message);
    } else if (error.code === 'CALL_EXCEPTION') {
      throw new Error('Profile may already exist or nickname taken');
    } else {
      throw new Error(`Gas relay failed: ${error.message}`);
    }
  }
};

// ============================================================================
// VIEW FUNCTIONS (No gas needed)
// ============================================================================

// Profile Existence Check
export const checkProfileExists = async (walletAddress, contractAddress = null) => {
  try {
    const contract = getProfileContract(contractAddress);
    const exists = await contract.profileExists(walletAddress);
    return exists;
  } catch (error) {
    console.error('Error checking profile:', error);
    return false;
  }
};

// Get Complete Profile Data
export const getProfileData = async (walletAddress, contractAddress = null) => {
  try {
    const contract = getProfileContract(contractAddress);
    const profile = await contract.getProfile(walletAddress);

    return {
      storjProfileUrl: profile.storjProfileUrl,
      createdAt: Number(profile.createdAt),
      nonce: Number(profile.nonce),
      nicknameChangeCount: Number(profile.nicknameChangeCount),
      currentNickname: profile.currentNickname,
      profilePictureId: Number(profile.profilePictureId),
      bio: profile.bio,
      bioChangeCount: Number(profile.bioChangeCount),
      lastBioChange: Number(profile.lastBioChange)
    };
  } catch (error) {
    console.error('Error fetching profile:', error);
    return null;
  }
};

// Nickname Availability
export const checkNicknameAvailable = async (nickname, contractAddress = null) => {
  try {
    const contract = getProfileContract(contractAddress);
    return await contract.isNicknameAvailable(nickname);
  } catch (error) {
    console.error('Error checking nickname:', error);
    return false;
  }
};

// Get contract addresses
export const getGasRelayAddress = () => GAS_RELAY_ADDRESS;
export const getProfileContractAddress = () => PROFILE_CONTRACT_ADDRESS;

// Export constants
export const PROFILE_CONSTANTS = {
  MAX_NICKNAME_CHANGES: 3,
  MAX_BIO_CHANGES: 3,
  MAX_BIO_CHARACTERS: 150,
  MAX_PROFILE_PICTURES: 5,
  MIN_NICKNAME_LENGTH: 3,
  MAX_NICKNAME_LENGTH: 20
};

export { PROFILE_CONTRACT_ADDRESS, GAS_RELAY_ADDRESS };

export default {
  getProvider,
  getUserSigner,
  getOwnerSigner,
  getProfileContract,
  getGasRelayContract,

  // Gas Relay functions
  generateMessageHash,
  getEthSignedMessageHash,
  isNonceUsed,
  createProfileViaGasRelay,

  // View functions
  checkProfileExists,
  getProfileData,
  checkNicknameAvailable,

  // Address getters
  getGasRelayAddress,
  getProfileContractAddress,

  // Constants
  PROFILE_CONSTANTS,
  PROFILE_ABI,
  GAS_RELAY_ABI,
  PROFILE_CONTRACT_ADDRESS,
  GAS_RELAY_ADDRESS
};