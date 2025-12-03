// pages/api/creator/register.js - UPDATED
import { ethers } from 'ethers';

// Helper function to convert BigInt to string for JSON serialization
function bigIntReplacer(key, value) {
  if (typeof value === 'bigint') {
    return value.toString();
  }
  return value;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      walletAddress,
      channelName,
      username,
      storjProfileUrl,
      storjBannerUrl,
      description,
      contactEmail,
      externalLinks,
      signature
    } = req.body;

    console.log('📥 Received creator registration request:', {
      walletAddress,
      channelName,
      username,
      storjProfileUrl: storjProfileUrl?.substring(0, 50) + '...',
      storjBannerUrl: storjBannerUrl?.substring(0, 50) + '...',
      descriptionLength: description?.length,
      contactEmail,
      externalLinksCount: externalLinks?.length,
      signatureLength: signature?.length
    });

    // Validate all required fields
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    if (!channelName || channelName.length < 3 || channelName.length > 50) {
      return res.status(400).json({ error: 'Channel name must be 3-50 characters' });
    }

    if (!username || username.length < 3 || username.length > 30) {
      return res.status(400).json({ error: 'Username must be 3-30 characters' });
    }

    if (!storjProfileUrl || !storjProfileUrl.startsWith('storj://')) {
      return res.status(400).json({ error: 'Invalid Storj profile URL' });
    }

    if (!description || description.length > 1000) {
      return res.status(400).json({ error: 'Description must be provided and under 1000 characters' });
    }

    if (externalLinks && externalLinks.length > 5) {
      return res.status(400).json({ error: 'Maximum 5 external links allowed' });
    }

    if (!signature) {
      return res.status(400).json({ error: 'Signature is required' });
    }

    // Verify signature
    const message = `Register Creator - ${channelName} - ${username} - ${storjProfileUrl} - ${walletAddress}`;
    console.log('📝 Verifying message:', message);

    let recoveredAddress;
    try {
      recoveredAddress = ethers.verifyMessage(message, signature);
      console.log('✅ Signature verified. Recovered:', recoveredAddress);
    } catch (sigError) {
      console.error('❌ Signature verification failed:', sigError);
      return res.status(401).json({ error: 'Invalid signature format' });
    }

    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      console.error('❌ Signature mismatch:', {
        recovered: recoveredAddress,
        expected: walletAddress
      });
      return res.status(401).json({ error: 'Signature verification failed' });
    }

    // Create wallet and contract instance
    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    const CREATOR_REGISTRY_ABI = [
      "function registerCreator(string memory channelName, string memory username, string memory storjProfileUrl, string memory storjBannerUrl, string memory description, string memory contactEmail, string[] memory externalLinks, bytes calldata signature) external",
      "function isCreator(address user) external view returns (bool)",
      "function isChannelNameAvailable(string memory channelName) external view returns (bool)",
      "function isUsernameAvailable(string memory username) external view returns (bool)",
      "event CreatorRegistered(address indexed creator, string channelName, string username, string storjProfileUrl, uint256 timestamp)"
    ];

    const contract = new ethers.Contract(
      process.env.CREATOR_REGISTRY_ADDRESS,
      CREATOR_REGISTRY_ABI,
      wallet
    );

    // Check if user is already a creator
    const isAlreadyCreator = await contract.isCreator(walletAddress);
    if (isAlreadyCreator) {
      return res.status(400).json({ error: 'User is already registered as creator' });
    }

    // Check if channel name is available
    const isChannelNameAvailable = await contract.isChannelNameAvailable(channelName);
    if (!isChannelNameAvailable) {
      return res.status(400).json({ error: 'Channel name is already taken' });
    }

    // Check if username is available
    const isUsernameAvailable = await contract.isUsernameAvailable(username);
    if (!isUsernameAvailable) {
      return res.status(400).json({ error: 'Username is already taken' });
    }

    console.log('⏳ Registering creator on blockchain...', {
      contractAddress: process.env.CREATOR_REGISTRY_ADDRESS,
      channelName,
      username
    });

    // Convert signature to bytes format
    const signatureBytes = ethers.getBytes(signature);

    // Register creator on blockchain
    console.log('🔄 Calling contract registerCreator...');
    const tx = await contract.registerCreator(
      channelName,
      username,
      storjProfileUrl,
      storjBannerUrl || '',
      description,
      contactEmail || '',
      externalLinks || [],
      signatureBytes,
      {
        gasLimit: 2000000,
        gasPrice: ethers.parseUnits('5', 'gwei')
      }
    );

    console.log('📮 Transaction sent:', tx.hash);

    // Wait for transaction confirmation
    console.log('⏳ Waiting for transaction confirmation...');
    const receipt = await tx.wait();

    console.log('✅ Transaction confirmed in block:', receipt.blockNumber);
    console.log('⛽ Gas used:', receipt.gasUsed.toString());

    // Convert BigInt values to strings for JSON serialization
    const responseData = {
      success: true,
      transactionHash: tx.hash,
      blockNumber: receipt.blockNumber.toString(),
      contractAddress: process.env.CREATOR_REGISTRY_ADDRESS,
      gasUsed: receipt.gasUsed.toString(),
      channelName,
      username
    };

    return res.status(200).json(responseData);

  } catch (error) {
    console.error('❌ Creator registration error:', error);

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
        error: 'Transaction reverted. This usually means: user already creator, name already taken, or signature verification failed.'
      });
    }

    return res.status(500).json({
      error: 'Failed to register creator: ' + error.message
    });
  }
}