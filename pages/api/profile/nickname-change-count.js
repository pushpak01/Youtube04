import { ethers } from 'ethers';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { walletAddress } = req.body;

    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    // Create provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    // Updated ABI with new functions
    const PROFILE_ABI = [
      "function getNicknameChangeCount(address user) external view returns (uint256)",
      "function getProfile(address user) external view returns (tuple(string storjProfileUrl, bytes32 legalNameHash, bool legalNameChanged, uint256 createdAt, uint256 nonce, uint256 nicknameChangeCount, string currentNickname, uint256 profilePictureId))",
      "function profileExists(address user) external view returns (bool)"
    ];

    const contract = new ethers.Contract(
      process.env.PROFILE_CONTRACT_ADDRESS,
      PROFILE_ABI,
      wallet
    );

    // Check if profile exists
    const exists = await contract.profileExists(walletAddress);
    if (!exists) {
      return res.status(404).json({
        error: 'Profile not found',
        changeCount: 0,
        nonce: 0
      });
    }

    // Get both change count and profile data
    const [changeCount, profile] = await Promise.all([
      contract.getNicknameChangeCount(walletAddress),
      contract.getProfile(walletAddress)
    ]);

    console.log('📊 Nickname change count fetched:', {
      walletAddress,
      changeCount: Number(changeCount),
      nonce: Number(profile.nonce)
    });

    return res.status(200).json({
      changeCount: Number(changeCount),
      nonce: Number(profile.nonce),
      currentNickname: profile.currentNickname,
      profilePictureId: Number(profile.profilePictureId)
    });

  } catch (error) {
    console.error('❌ Error fetching nickname change count:', error);

    // Return default values instead of error for better UX
    return res.status(200).json({
      changeCount: 0,
      nonce: 0,
      currentNickname: '',
      profilePictureId: 1,
      error: error.message
    });
  }
}