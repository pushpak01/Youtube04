// pages/api/creator/status.js
import { ethers } from 'ethers';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { walletAddress } = req.query;

    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);

    const CREATOR_REGISTRY_ABI = [
      "function isCreator(address user) external view returns (bool)",
      "function getCreatorProfile(address creator) external view returns (tuple(string channelName, string username, string storjProfileUrl, string storjBannerUrl, string description, string contactEmail, string[] externalLinks, uint256 createdAt, uint256 updatedAt))"
    ];

    const contract = new ethers.Contract(
      process.env.CREATOR_REGISTRY_ADDRESS,
      CREATOR_REGISTRY_ABI,
      provider
    );

    const isCreator = await contract.isCreator(walletAddress);

    if (!isCreator) {
      return res.status(200).json({
        isCreator: false
      });
    }

    const creatorProfile = await contract.getCreatorProfile(walletAddress);

    return res.status(200).json({
      isCreator: true,
      profile: {
        channelName: creatorProfile.channelName,
        username: creatorProfile.username,
        storjProfileUrl: creatorProfile.storjProfileUrl,
        storjBannerUrl: creatorProfile.storjBannerUrl,
        description: creatorProfile.description,
        contactEmail: creatorProfile.contactEmail,
        externalLinks: creatorProfile.externalLinks,
        createdAt: creatorProfile.createdAt.toString(),
        updatedAt: creatorProfile.updatedAt.toString()
      }
    });

  } catch (error) {
    console.error('Error checking creator status:', error);
    return res.status(500).json({
      error: 'Failed to check creator status: ' + error.message
    });
  }
}