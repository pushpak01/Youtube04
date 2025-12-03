// utils/creatorContract.js - UPDATED
import { ethers } from 'ethers';

const SONIC_RPC = process.env.NEXT_PUBLIC_SONIC_RPC || 'https://rpc.testnet.soniclabs.com';

// Minimal Creator Registry ABI
export const CREATOR_REGISTRY_ABI = [
  "function registerCreator(string memory channelName, string memory username, string memory storjProfileUrl, string memory storjBannerUrl, string memory description, string memory contactEmail, string[] memory externalLinks, bytes calldata signature) external",
  "function updateCreatorProfile(string memory storjProfileUrl, string memory storjBannerUrl, string memory description, string memory contactEmail, string[] memory externalLinks, bytes calldata signature) external",
  "function isChannelNameAvailable(string memory channelName) external view returns (bool)",
  "function isUsernameAvailable(string memory username) external view returns (bool)",
  "function isCreator(address user) external view returns (bool)",
  "function getCreatorProfile(address creator) external view returns (tuple(string channelName, string username, string storjProfileUrl, string storjBannerUrl, string description, string contactEmail, string[] externalLinks, uint256 createdAt, uint256 updatedAt))",
  "function getCreatorByChannelName(string memory channelName) external view returns (address)",
  "function getCreatorByUsername(string memory username) external view returns (address)",
  "event CreatorRegistered(address indexed creator, string channelName, string username, string storjProfileUrl, uint256 timestamp)",
  "event ProfileUpdated(address indexed creator, string storjProfileUrl, uint256 timestamp)"
];

export const getProvider = () => {
  return new ethers.JsonRpcProvider(SONIC_RPC);
};

export const getCreatorRegistryContract = (address, signer = null) => {
  if (!address) {
    throw new Error('Contract address is required');
  }
  const provider = getProvider();
  const contractSigner = signer || provider;
  return new ethers.Contract(address, CREATOR_REGISTRY_ABI, contractSigner);
};

// Check if channel name is available
export const checkChannelNameAvailable = async (channelName, contractAddress) => {
  try {
    console.log('🔍 Checking channel name availability:', channelName);
    const contract = getCreatorRegistryContract(contractAddress);
    const result = await contract.isChannelNameAvailable(channelName);
    console.log('✅ Channel name available:', result);
    return result;
  } catch (error) {
    console.error('❌ Error checking channel name:', error);
    return false;
  }
};

// Check if username is available
export const checkUsernameAvailable = async (username, contractAddress) => {
  try {
    console.log('🔍 Checking username availability:', username);
    const contract = getCreatorRegistryContract(contractAddress);
    const result = await contract.isUsernameAvailable(username);
    console.log('✅ Username available:', result);
    return result;
  } catch (error) {
    console.error('❌ Error checking username:', error);
    return false;
  }
};

// Check if user is already a creator
export const checkIsCreator = async (walletAddress, contractAddress) => {
  try {
    console.log('🔍 Checking if user is creator:', walletAddress);
    if (!ethers.isAddress(walletAddress)) {
      throw new Error('Invalid wallet address');
    }
    const contract = getCreatorRegistryContract(contractAddress);
    const result = await contract.isCreator(walletAddress);
    console.log('✅ Is creator:', result);
    return result;
  } catch (error) {
    console.error('❌ Error checking creator status:', error);
    throw error; // Re-throw to handle in component
  }
};

// Get creator profile
export const getCreatorProfile = async (walletAddress, contractAddress) => {
  try {
    console.log('🔍 Fetching creator profile for:', walletAddress);
    const contract = getCreatorRegistryContract(contractAddress);
    const profile = await contract.getCreatorProfile(walletAddress);
    console.log('✅ Creator profile:', profile);
    return profile;
  } catch (error) {
    console.error('❌ Error fetching creator profile:', error);
    throw error; // Re-throw to handle in component
  }
};