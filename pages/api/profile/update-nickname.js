import { ethers } from 'ethers';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { walletAddress, newNickname } = req.body;

    console.log('📝 Received nickname update request:', {
      walletAddress,
      newNickname
    });

    // Validation
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    if (!newNickname || newNickname.length < 3 || newNickname.length > 20) {
      return res.status(400).json({ error: 'Nickname must be 3-20 characters' });
    }

    // Create provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    // UPDATED ABI - No signature parameter
    const PROFILE_ABI = [
      "function changeNickname(string calldata newNickname) external",
      "function getNicknameChangeCount(address user) external view returns (uint256)",
      "function isNicknameAvailable(string calldata nickname) external view returns (bool)",
      "function profileExists(address user) external view returns (bool)",
      "event NicknameChanged(address indexed user, string oldNickname, string newNickname, uint256 changeCount)"
    ];

    const contract = new ethers.Contract(
      process.env.PROFILE_CONTRACT_ADDRESS,
      PROFILE_ABI,
      wallet
    );

    // Check if profile exists
    const exists = await contract.profileExists(walletAddress);
    if (!exists) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    // Check nickname availability
    const isAvailable = await contract.isNicknameAvailable(newNickname);
    if (!isAvailable) {
      return res.status(400).json({ error: 'Nickname is already taken' });
    }

    // Check current change count
    const currentChangeCount = await contract.getNicknameChangeCount(walletAddress);
    console.log('🔢 Current change count:', Number(currentChangeCount));

    if (currentChangeCount >= 3) {
      return res.status(400).json({
        error: 'Maximum nickname changes (3) reached',
        changeCount: Number(currentChangeCount)
      });
    }

    // Execute nickname change - SIMPLIFIED: No signature needed
    console.log('🔄 Calling contract changeNickname...');
    const tx = await contract.changeNickname(
      newNickname,
      {
        gasLimit: 300000
      }
    );

    console.log('📮 Transaction sent:', tx.hash);

    // Wait for confirmation
    console.log('⏳ Waiting for transaction confirmation...');
    const receipt = await tx.wait();

    console.log('✅ Transaction confirmed in block:', receipt.blockNumber);
    console.log('⛽ Gas used:', receipt.gasUsed.toString());

    // Get updated change count
    const updatedChangeCount = await contract.getNicknameChangeCount(walletAddress);

    return res.status(200).json({
      success: true,
      transactionHash: tx.hash,
      newNickname,
      changeCount: Number(updatedChangeCount),
      remainingChanges: Math.max(0, 3 - Number(updatedChangeCount)),
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString()
    });

  } catch (error) {
    console.error('❌ Error updating nickname:', error);

    // Handle specific contract errors
    if (error.reason) {
      return res.status(400).json({
        error: error.reason
      });
    }

    if (error.info && error.info.error) {
      return res.status(400).json({
        error: error.info.error.message
      });
    }

    if (error.code === 'CALL_EXCEPTION') {
      return res.status(400).json({
        error: 'Transaction reverted. This usually means: nickname already taken or change limit reached.'
      });
    }

    return res.status(500).json({
      error: 'Failed to update nickname: ' + error.message
    });
  }
}