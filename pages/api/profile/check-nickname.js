import { ethers } from 'ethers';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { nickname } = req.body;

    console.log('🔍 Checking nickname availability:', nickname);

    if (!nickname) {
      return res.status(400).json({
        available: false,
        error: 'Nickname is required'
      });
    }

    if (nickname.length < 3 || nickname.length > 20) {
      return res.status(400).json({
        available: false,
        error: 'Nickname must be 3-20 characters'
      });
    }

    // Validate nickname format (alphanumeric and underscores)
    const nicknameRegex = /^[a-zA-Z0-9_]+$/;
    if (!nicknameRegex.test(nickname)) {
      return res.status(400).json({
        available: false,
        error: 'Nickname can only contain letters, numbers, and underscores'
      });
    }

    // Create provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    const PROFILE_ABI = [
      "function isNicknameAvailable(string calldata nickname) external view returns (bool)",
      "function getNicknameOwner(string calldata nickname) external view returns (address)"
    ];

    const contract = new ethers.Contract(
      process.env.PROFILE_CONTRACT_ADDRESS,
      PROFILE_ABI,
      wallet
    );

    // Check nickname availability
    const isAvailable = await contract.isNicknameAvailable(nickname);

    // If not available, get the current owner
    let currentOwner = null;
    if (!isAvailable) {
      try {
        currentOwner = await contract.getNicknameOwner(nickname);
      } catch (error) {
        console.log('⚠️ Could not get nickname owner:', error.message);
      }
    }

    console.log('✅ Nickname check result:', {
      nickname,
      available: isAvailable,
      currentOwner
    });

    return res.status(200).json({
      available: isAvailable,
      nickname,
      currentOwner: currentOwner || null
    });

  } catch (error) {
    console.error('❌ Error checking nickname:', error);

    // Return as available on error to not block user flow
    // But log the error for debugging
    return res.status(200).json({
      available: true, // Default to true on error to not block users
      nickname: req.body.nickname,
      error: 'Unable to verify nickname availability',
      debugError: error.message
    });
  }
}