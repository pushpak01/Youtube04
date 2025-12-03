import { ethers } from 'ethers';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { walletAddress, newBio } = req.body;

    console.log('📝 Received bio update request:', {
      walletAddress,
      newBioLength: newBio?.length
    });

    // Validation
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    if (newBio && newBio.length > 150) {
      return res.status(400).json({ error: 'Bio must be 150 characters or less' });
    }

    // Create provider and wallet
    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    const PROFILE_ABI = [
      "function updateBio(string calldata newBio) external",
      "function getBioChangeCount(address user) external view returns (uint256)",
      "function getRemainingBioChanges(address user) external view returns (uint256)",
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
      return res.status(404).json({ error: 'Profile not found' });
    }

    // Check current bio change count
    const currentBioChangeCount = await contract.getBioChangeCount(walletAddress);
    console.log('🔢 Current bio change count:', Number(currentBioChangeCount));

    if (currentBioChangeCount >= 3) {
      return res.status(400).json({
        error: 'Maximum bio changes (3) reached',
        changeCount: Number(currentBioChangeCount)
      });
    }

    // Execute bio update
    console.log('🔄 Calling contract updateBio...');
    const tx = await contract.updateBio(
      newBio || "",
      {
        gasLimit: 200000
      }
    );

    console.log('📮 Transaction sent:', tx.hash);

    // Wait for confirmation
    console.log('⏳ Waiting for transaction confirmation...');
    const receipt = await tx.wait();

    console.log('✅ Transaction confirmed in block:', receipt.blockNumber);
    console.log('⛽ Gas used:', receipt.gasUsed.toString());

    // Get updated change count
    const updatedChangeCount = await contract.getBioChangeCount(walletAddress);
    const remainingChanges = await contract.getRemainingBioChanges(walletAddress);

    return res.status(200).json({
      success: true,
      transactionHash: tx.hash,
      newBio: newBio || "",
      bioChangeCount: Number(updatedChangeCount),
      remainingBioChanges: Number(remainingChanges),
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString()
    });

  } catch (error) {
    console.error('❌ Error updating bio:', error);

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
        error: 'Transaction reverted. This usually means: bio change limit reached or bio too long.'
      });
    }

    return res.status(500).json({
      error: 'Failed to update bio: ' + error.message
    });
  }
}