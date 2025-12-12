import { ethers } from 'ethers';
import { sonicERC4337 } from './sonic/erc4337';

// Contract addresses from environment
const PROFILE_CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_USER_PROFILE_ADDRESS || process.env.PROFILE_CONTRACT_ADDRESS || "0x69c12189d69A8cA15EE1169b06814FC64Aab39f8";
const CREATOR_REGISTRY_ADDRESS = process.env.NEXT_PUBLIC_CREATOR_REGISTRY_ADDRESS || process.env.CREATOR_REGISTRY_ADDRESS;
const SONIC_RPC_URL = process.env.NEXT_PUBLIC_SONIC_RPC || process.env.SONIC_RPC_URL || 'https://rpc.testnet.soniclabs.com';

// ABI definitions
const USER_PROFILE_ABI = [
  // Profile creation
  "function createProfile(string memory storjUrl, string memory nickname, uint256 profilePictureId, string memory bio) external",
  "function createSonicProfile(string memory storjUrl, string memory nickname, uint256 profilePictureId, string memory bio) external",

  // Profile updates
  "function updateNickname(string memory newNickname) external",
  "function updateBio(string memory newBio) external",
  "function updateProfilePicture(uint256 newPictureId) external",
  "function updateStorjUrl(address user, string memory newStorjUrl) external",

  // View functions
  "function profiles(address) view returns (string storjUrl, string nickname, uint256 profilePictureId, string bio, uint256 createdAt, uint256 updatedAt, uint256 nicknameChanges, uint256 bioChanges)",
  "function nicknameExists(string memory) view returns (bool)",
  "function getProfileByNickname(string memory) view returns (address)",
  "function getNicknameChangeCount(address) view returns (uint256)",
  "function getBioChangeCount(address) view returns (uint256)",
  "function hasUserProfile(address) view returns (bool)",
  "function isValidNickname(string memory) view returns (bool)",
  "function getTotalUsers() view returns (uint256)",
  "function getAllUsers() view returns (address[])",
  "function getUserProfile(address) view returns (tuple(string storjUrl, string nickname, uint256 profilePictureId, string bio, uint256 createdAt, uint256 updatedAt, uint256 nicknameChanges, uint256 bioChanges))",

  // Constants
  "function MAX_NICKNAME_CHANGES() view returns (uint256)",
  "function MAX_BIO_CHANGES() view returns (uint256)",
  "function MAX_NICKNAME_LENGTH() view returns (uint256)",
  "function MAX_BIO_LENGTH() view returns (uint256)",
  "function MAX_PROFILE_PICTURES() view returns (uint256)",

  // Events
  "event ProfileCreated(address indexed user, string storjUrl, string nickname, uint256 profilePictureId, uint256 timestamp)",
  "event NicknameUpdated(address indexed user, string oldNickname, string newNickname, uint256 timestamp)",
  "event BioUpdated(address indexed user, string newBio, uint256 timestamp)",
  "event ProfilePictureUpdated(address indexed user, uint256 oldPictureId, uint256 newPictureId, uint256 timestamp)"
];

const CREATOR_REGISTRY_ABI = [
  // Creator registration
  "function registerCreator(string memory channelId, string memory channelName, string memory storjUrl) external",
  "function updateCreatorInfo(string memory channelId, string memory newStorjUrl) external",
  "function unregisterCreator(string memory channelId) external",

  // View functions
  "function isCreatorRegistered(address) view returns (bool)",
  "function getCreatorByAddress(address) view returns (string memory channelId, string memory channelName, string memory storjUrl, uint256 registeredAt, uint256 updatedAt)",
  "function getCreatorByChannelId(string memory) view returns (address, string memory channelName, string memory storjUrl, uint256 registeredAt, uint256 updatedAt)",
  "function getAllCreators() view returns (address[])",
  "function getCreatorCount() view returns (uint256)",

  // Events
  "event CreatorRegistered(address indexed creator, string channelId, string channelName, uint256 timestamp)",
  "event CreatorUpdated(address indexed creator, string channelId, uint256 timestamp)",
  "event CreatorUnregistered(address indexed creator, string channelId, uint256 timestamp)"
];

// Provider and contract instances
let provider = null;
let userProfileContract = null;
let creatorRegistryContract = null;

/**
 * Initialize provider and contracts
 */
export function initializeContracts() {
  try {
    // Initialize provider
    provider = new ethers.JsonRpcProvider(SONIC_RPC_URL, {
      chainId: 14601,
      name: 'Sonic Testnet'
    });

    // Initialize contracts
    if (PROFILE_CONTRACT_ADDRESS) {
      userProfileContract = new ethers.Contract(
        PROFILE_CONTRACT_ADDRESS,
        USER_PROFILE_ABI,
        provider
      );
    }

    if (CREATOR_REGISTRY_ADDRESS) {
      creatorRegistryContract = new ethers.Contract(
        CREATOR_REGISTRY_ADDRESS,
        CREATOR_REGISTRY_ABI,
        provider
      );
    }

    console.log('✅ Contracts initialized:', {
      profileContract: PROFILE_CONTRACT_ADDRESS,
      creatorRegistry: CREATOR_REGISTRY_ADDRESS,
      network: 'Sonic Testnet'
    });

    return true;
  } catch (error) {
    console.error('❌ Failed to initialize contracts:', error);
    return false;
  }
}

/**
 * Get provider instance
 */
export function getProvider() {
  if (!provider) {
    initializeContracts();
  }
  return provider;
}

/**
 * Get UserProfile contract instance
 */
export function getUserProfileContract() {
  if (!userProfileContract) {
    initializeContracts();
  }
  return userProfileContract;
}

/**
 * Get CreatorRegistry contract instance
 */
export function getCreatorRegistryContract() {
  if (!creatorRegistryContract) {
    initializeContracts();
  }
  return creatorRegistryContract;
}

// ============================
// USER PROFILE FUNCTIONS
// ============================

/**
 * Create user profile via ERC-4337 (gasless)
 */
export async function createUserProfileGasless(userData) {
  try {
    console.log('🚀 Creating user profile via ERC-4337...');

    const {
      walletAddress,
      privateKey,
      storjUrl,
      nickname,
      profilePictureId,
      bio
    } = userData;

    // Validate inputs
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      throw new Error('Invalid wallet address');
    }

    if (!storjUrl) {
      throw new Error('Storj URL is required');
    }

    if (!nickname || nickname.length < 3 || nickname.length > 20) {
      throw new Error('Nickname must be 3-20 characters');
    }

    if (!profilePictureId || profilePictureId < 1 || profilePictureId > 5) {
      throw new Error('Profile picture ID must be 1-5');
    }

    if (bio && bio.length > 150) {
      throw new Error('Bio must be 150 characters or less');
    }

    // Initialize ERC-4337 client
    await sonicERC4337.initialize();

    // Create smart account
    const { account: smartAccount } = await sonicERC4337.createSonicSmartAccount(
      walletAddress,
      privateKey
    );

    // Prepare transaction data
    const contract = getUserProfileContract();
    const iface = contract.interface;

    // Try both function names
    let callData;
    try {
      callData = iface.encodeFunctionData("createSonicProfile", [
        storjUrl,
        nickname,
        profilePictureId,
        bio || ""
      ]);
    } catch {
      callData = iface.encodeFunctionData("createProfile", [
        storjUrl,
        nickname,
        profilePictureId,
        bio || ""
      ]);
    }

    // Send gasless UserOperation
    const result = await sonicERC4337.sendSonicUserOperation(
      smartAccount,
      PROFILE_CONTRACT_ADDRESS,
      0,
      callData,
      true // Use paymaster
    );

    console.log('✅ Profile created via ERC-4337:', {
      userOpHash: result.userOpHash,
      smartAccount: smartAccount.getSender(),
      transactionHash: result.transactionHash
    });

    return {
      success: true,
      userOpHash: result.userOpHash,
      transactionHash: result.transactionHash,
      smartAccount: smartAccount.getSender(),
      gasless: true
    };

  } catch (error) {
    console.error('❌ Error creating user profile:', error);
    throw error;
  }
}

/**
 * Check if user has profile
 */
export async function checkUserProfile(walletAddress) {
  try {
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return { exists: false, error: 'Invalid address' };
    }

    const contract = getUserProfileContract();
    const exists = await contract.hasUserProfile(walletAddress);

    if (exists) {
      const profile = await contract.profiles(walletAddress);
      return {
        exists: true,
        profile: {
          storjUrl: profile.storjUrl,
          nickname: profile.nickname,
          profilePictureId: Number(profile.profilePictureId),
          bio: profile.bio,
          createdAt: Number(profile.createdAt) * 1000,
          updatedAt: Number(profile.updatedAt) * 1000,
          nicknameChanges: Number(profile.nicknameChanges),
          bioChanges: Number(profile.bioChanges)
        }
      };
    }

    return { exists: false };

  } catch (error) {
    console.error('❌ Error checking user profile:', error);
    return { exists: false, error: error.message };
  }
}

/**
 * Check nickname availability
 */
export async function checkNicknameAvailability(nickname) {
  try {
    if (!nickname || nickname.length < 3) {
      return { available: false, error: 'Nickname too short' };
    }

    const contract = getUserProfileContract();

    // Check if nickname exists
    const exists = await contract.nicknameExists(nickname);

    if (exists) {
      return { available: false, error: 'Nickname already taken' };
    }

    // Check nickname format
    const isValid = await contract.isValidNickname(nickname);

    if (!isValid) {
      return { available: false, error: 'Invalid nickname format' };
    }

    return { available: true };

  } catch (error) {
    console.error('❌ Error checking nickname:', error);
    return { available: false, error: error.message };
  }
}

/**
 * Get nickname change count
 */
export async function getNicknameChangeCount(walletAddress) {
  try {
    const contract = getUserProfileContract();
    const count = await contract.getNicknameChangeCount(walletAddress);
    const maxChanges = await contract.MAX_NICKNAME_CHANGES();

    return {
      current: Number(count),
      max: Number(maxChanges),
      remaining: Math.max(0, Number(maxChanges) - Number(count)),
      canChange: Number(count) < Number(maxChanges)
    };

  } catch (error) {
    console.error('❌ Error getting nickname change count:', error);
    return { current: 0, max: 3, remaining: 3, canChange: true, error: error.message };
  }
}

/**
 * Update nickname via ERC-4337
 */
export async function updateNicknameGasless(userData) {
  try {
    const {
      walletAddress,
      privateKey,
      newNickname
    } = userData;

    // Check nickname availability
    const availability = await checkNicknameAvailability(newNickname);
    if (!availability.available) {
      throw new Error(availability.error);
    }

    // Check change limit
    const changeCount = await getNicknameChangeCount(walletAddress);
    if (!changeCount.canChange) {
      throw new Error('No nickname changes remaining');
    }

    // Initialize ERC-4337
    await sonicERC4337.initialize();

    // Create smart account
    const { account: smartAccount } = await sonicERC4337.createSonicSmartAccount(
      walletAddress,
      privateKey
    );

    // Prepare transaction
    const contract = getUserProfileContract();
    const iface = contract.interface;
    const callData = iface.encodeFunctionData("updateNickname", [newNickname]);

    // Send gasless transaction
    const result = await sonicERC4337.sendSonicUserOperation(
      smartAccount,
      PROFILE_CONTRACT_ADDRESS,
      0,
      callData,
      true
    );

    console.log('✅ Nickname updated via ERC-4337:', {
      userOpHash: result.userOpHash,
      newNickname
    });

    return {
      success: true,
      userOpHash: result.userOpHash,
      transactionHash: result.transactionHash,
      newNickname,
      changesRemaining: changeCount.remaining - 1
    };

  } catch (error) {
    console.error('❌ Error updating nickname:', error);
    throw error;
  }
}

/**
 * Update bio via ERC-4337
 */
export async function updateBioGasless(userData) {
  try {
    const {
      walletAddress,
      privateKey,
      newBio
    } = userData;

    // Validate bio length
    const contract = getUserProfileContract();
    const maxBioLength = await contract.MAX_BIO_LENGTH();

    if (newBio.length > maxBioLength) {
      throw new Error(`Bio must be ${maxBioLength} characters or less`);
    }

    // Check bio change limit
    const currentChanges = await contract.getBioChangeCount(walletAddress);
    const maxChanges = await contract.MAX_BIO_CHANGES();

    if (Number(currentChanges) >= Number(maxChanges)) {
      throw new Error('No bio changes remaining');
    }

    // Initialize ERC-4337
    await sonicERC4337.initialize();

    // Create smart account
    const { account: smartAccount } = await sonicERC4337.createSonicSmartAccount(
      walletAddress,
      privateKey
    );

    // Prepare transaction
    const iface = contract.interface;
    const callData = iface.encodeFunctionData("updateBio", [newBio]);

    // Send gasless transaction
    const result = await sonicERC4337.sendSonicUserOperation(
      smartAccount,
      PROFILE_CONTRACT_ADDRESS,
      0,
      callData,
      true
    );

    console.log('✅ Bio updated via ERC-4337:', {
      userOpHash: result.userOpHash,
      bioLength: newBio.length
    });

    return {
      success: true,
      userOpHash: result.userOpHash,
      transactionHash: result.transactionHash,
      newBio,
      changesUsed: Number(currentChanges) + 1,
      changesRemaining: Math.max(0, Number(maxChanges) - Number(currentChanges) - 1)
    };

  } catch (error) {
    console.error('❌ Error updating bio:', error);
    throw error;
  }
}

/**
 * Get profile by nickname
 */
export async function getProfileByNickname(nickname) {
  try {
    const contract = getUserProfileContract();
    const address = await contract.getProfileByNickname(nickname);

    if (address === ethers.ZeroAddress) {
      return { success: false, error: 'Profile not found' };
    }

    const profile = await contract.profiles(address);

    return {
      success: true,
      address,
      profile: {
        storjUrl: profile.storjUrl,
        nickname: profile.nickname,
        profilePictureId: Number(profile.profilePictureId),
        bio: profile.bio,
        createdAt: Number(profile.createdAt) * 1000,
        updatedAt: Number(profile.updatedAt) * 1000
      }
    };

  } catch (error) {
    console.error('❌ Error getting profile by nickname:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get total user count
 */
export async function getTotalUsers() {
  try {
    const contract = getUserProfileContract();
    const count = await contract.getTotalUsers();
    return { success: true, count: Number(count) };
  } catch (error) {
    console.error('❌ Error getting total users:', error);
    return { success: false, error: error.message };
  }
}

// ============================
// CREATOR REGISTRY FUNCTIONS
// ============================

/**
 * Register as creator via ERC-4337
 */
export async function registerCreatorGasless(creatorData) {
  try {
    const {
      walletAddress,
      privateKey,
      channelId,
      channelName,
      storjUrl
    } = creatorData;

    // Validate inputs
    if (!channelId || !channelName || !storjUrl) {
      throw new Error('Channel ID, name, and Storj URL are required');
    }

    // Check if already registered
    const contract = getCreatorRegistryContract();
    const isRegistered = await contract.isCreatorRegistered(walletAddress);

    if (isRegistered) {
      throw new Error('Already registered as creator');
    }

    // Initialize ERC-4337
    await sonicERC4337.initialize();

    // Create smart account
    const { account: smartAccount } = await sonicERC4337.createSonicSmartAccount(
      walletAddress,
      privateKey
    );

    // Prepare transaction
    const iface = contract.interface;
    const callData = iface.encodeFunctionData("registerCreator", [
      channelId,
      channelName,
      storjUrl
    ]);

    // Send gasless transaction
    const result = await sonicERC4337.sendSonicUserOperation(
      smartAccount,
      CREATOR_REGISTRY_ADDRESS,
      0,
      callData,
      true
    );

    console.log('✅ Creator registered via ERC-4337:', {
      userOpHash: result.userOpHash,
      channelId,
      channelName
    });

    return {
      success: true,
      userOpHash: result.userOpHash,
      transactionHash: result.transactionHash,
      channelId,
      channelName,
      gasless: true
    };

  } catch (error) {
    console.error('❌ Error registering creator:', error);
    throw error;
  }
}

/**
 * Check if address is registered creator
 */
export async function checkCreatorRegistration(walletAddress) {
  try {
    const contract = getCreatorRegistryContract();
    const isRegistered = await contract.isCreatorRegistered(walletAddress);

    if (isRegistered) {
      const creatorInfo = await contract.getCreatorByAddress(walletAddress);
      return {
        isRegistered: true,
        creatorInfo: {
          channelId: creatorInfo.channelId,
          channelName: creatorInfo.channelName,
          storjUrl: creatorInfo.storjUrl,
          registeredAt: Number(creatorInfo.registeredAt) * 1000,
          updatedAt: Number(creatorInfo.updatedAt) * 1000
        }
      };
    }

    return { isRegistered: false };

  } catch (error) {
    console.error('❌ Error checking creator registration:', error);
    return { isRegistered: false, error: error.message };
  }
}

/**
 * Get creator by channel ID
 */
export async function getCreatorByChannelId(channelId) {
  try {
    const contract = getCreatorRegistryContract();
    const creatorData = await contract.getCreatorByChannelId(channelId);

    if (creatorData[0] === ethers.ZeroAddress) {
      return { success: false, error: 'Creator not found' };
    }

    return {
      success: true,
      address: creatorData[0],
      channelName: creatorData[1],
      storjUrl: creatorData[2],
      registeredAt: Number(creatorData[3]) * 1000,
      updatedAt: Number(creatorData[4]) * 1000
    };

  } catch (error) {
    console.error('❌ Error getting creator by channel ID:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get all registered creators
 */
export async function getAllCreators() {
  try {
    const contract = getCreatorRegistryContract();
    const addresses = await contract.getAllCreators();

    // Get details for each creator
    const creators = await Promise.all(
      addresses.map(async (address) => {
        try {
          const creatorInfo = await contract.getCreatorByAddress(address);
          return {
            address,
            channelId: creatorInfo.channelId,
            channelName: creatorInfo.channelName,
            storjUrl: creatorInfo.storjUrl,
            registeredAt: Number(creatorInfo.registeredAt) * 1000,
            updatedAt: Number(creatorInfo.updatedAt) * 1000
          };
        } catch (error) {
          console.error(`Error fetching creator ${address}:`, error);
          return null;
        }
      })
    );

    // Filter out null values
    const validCreators = creators.filter(creator => creator !== null);

    return {
      success: true,
      count: validCreators.length,
      creators: validCreators
    };

  } catch (error) {
    console.error('❌ Error getting all creators:', error);
    return { success: false, error: error.message };
  }
}

// ============================
// EVENT LISTENERS
// ============================

/**
 * Listen for ProfileCreated events
 */
export function listenForProfileCreated(callback) {
  try {
    const contract = getUserProfileContract();

    const filter = contract.filters.ProfileCreated();

    contract.on(filter, (user, storjUrl, nickname, profilePictureId, timestamp, event) => {
      callback({
        user,
        storjUrl,
        nickname,
        profilePictureId: Number(profilePictureId),
        timestamp: Number(timestamp) * 1000,
        transactionHash: event.transactionHash
      });
    });

    console.log('👂 Listening for ProfileCreated events');

    // Return unsubscribe function
    return () => {
      contract.off(filter);
    };

  } catch (error) {
    console.error('❌ Error setting up event listener:', error);
    return null;
  }
}

/**
 * Listen for CreatorRegistered events
 */
export function listenForCreatorRegistered(callback) {
  try {
    const contract = getCreatorRegistryContract();

    const filter = contract.filters.CreatorRegistered();

    contract.on(filter, (creator, channelId, channelName, timestamp, event) => {
      callback({
        creator,
        channelId,
        channelName,
        timestamp: Number(timestamp) * 1000,
        transactionHash: event.transactionHash
      });
    });

    console.log('👂 Listening for CreatorRegistered events');

    return () => {
      contract.off(filter);
    };

  } catch (error) {
    console.error('❌ Error setting up event listener:', error);
    return null;
  }
}

// ============================
// HELPER FUNCTIONS
// ============================

/**
 * Validate wallet address
 */
export function validateAddress(address) {
  return ethers.isAddress(address);
}

/**
 * Format address for display
 */
export function formatAddress(address, start = 6, end = 4) {
  if (!address) return '';
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}

/**
 * Get contract constants
 */
export async function getContractConstants() {
  try {
    const profileContract = getUserProfileContract();

    const constants = {
      maxNicknameChanges: Number(await profileContract.MAX_NICKNAME_CHANGES()),
      maxBioChanges: Number(await profileContract.MAX_BIO_CHANGES()),
      maxNicknameLength: Number(await profileContract.MAX_NICKNAME_LENGTH()),
      maxBioLength: Number(await profileContract.MAX_BIO_LENGTH()),
      maxProfilePictures: Number(await profileContract.MAX_PROFILE_PICTURES())
    };

    return { success: true, constants };

  } catch (error) {
    console.error('❌ Error getting contract constants:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get network information
 */
export function getNetworkInfo() {
  return {
    name: 'Sonic Testnet',
    chainId: 14601,
    rpcUrl: SONIC_RPC_URL,
    nativeToken: 'S',
    explorer: 'https://testnet.sonicscan.org',
    contracts: {
      userProfile: PROFILE_CONTRACT_ADDRESS,
      creatorRegistry: CREATOR_REGISTRY_ADDRESS,
      entryPoint: process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS,
      accountFactory: process.env.NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS,
      paymaster: process.env.NEXT_PUBLIC_SONIC_PAYMASTER_ADDRESS
    }
  };
}

/**
 * Get transaction receipt
 */
export async function getTransactionReceipt(txHash) {
  try {
    const provider = getProvider();
    const receipt = await provider.getTransactionReceipt(txHash);

    if (!receipt) {
      return { success: false, error: 'Transaction not found' };
    }

    return {
      success: true,
      receipt: {
        blockNumber: receipt.blockNumber,
        blockHash: receipt.blockHash,
        transactionHash: receipt.hash,
        from: receipt.from,
        to: receipt.to,
        gasUsed: receipt.gasUsed.toString(),
        status: receipt.status === 1 ? 'success' : 'failed',
        logs: receipt.logs
      }
    };

  } catch (error) {
    console.error('❌ Error getting transaction receipt:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get block timestamp
 */
export async function getBlockTimestamp(blockNumber) {
  try {
    const provider = getProvider();
    const block = await provider.getBlock(blockNumber);
    return block ? block.timestamp * 1000 : null;
  } catch (error) {
    console.error('❌ Error getting block timestamp:', error);
    return null;
  }
}

// Initialize contracts on import
initializeContracts();

// Export everything
export default {
  // Initialization
  initializeContracts,
  getProvider,
  getUserProfileContract,
  getCreatorRegistryContract,

  // User Profile Functions
  createUserProfileGasless,
  checkUserProfile,
  checkNicknameAvailability,
  getNicknameChangeCount,
  updateNicknameGasless,
  updateBioGasless,
  getProfileByNickname,
  getTotalUsers,

  // Creator Registry Functions
  registerCreatorGasless,
  checkCreatorRegistration,
  getCreatorByChannelId,
  getAllCreators,

  // Event Listeners
  listenForProfileCreated,
  listenForCreatorRegistered,

  // Helper Functions
  validateAddress,
  formatAddress,
  getContractConstants,
  getNetworkInfo,
  getTransactionReceipt,
  getBlockTimestamp
};