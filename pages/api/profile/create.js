import { ethers } from 'ethers';
import {
  createProfileViaGasRelay,
  generateMessageHash,
  getEthSignedMessageHash,
  isNonceUsed,
  checkProfileExists,
  checkNicknameAvailable
} from '../../../utils/contractInteraction';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      walletAddress,
      storjUrl,
      nickname,
      profilePictureId,
      bio,
      userSignature,
      message
    } = req.body;

    console.log('📥 Received profile creation request:', {
      walletAddress,
      nickname,
      profilePictureId,
      storjUrl: storjUrl?.substring(0, 50) + '...',
      hasSignature: !!userSignature,
      hasMessage: !!message
    });

    // Validate all required fields
    if (!walletAddress || !ethers.isAddress(walletAddress)) {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }

    if (!storjUrl || !storjUrl.startsWith('storj://')) {
      return res.status(400).json({ error: 'Invalid Storj URL' });
    }

    if (!nickname) {
      return res.status(400).json({ error: 'Nickname is required' });
    }

    if (nickname.length < 3 || nickname.length > 20) {
      return res.status(400).json({ error: 'Nickname must be 3-20 characters' });
    }

    if (!profilePictureId || profilePictureId < 1 || profilePictureId > 5) {
      return res.status(400).json({ error: 'Invalid profile picture ID. Must be 1-5.' });
    }

    // Validate bio length
    if (bio && bio.length > 150) {
      return res.status(400).json({ error: 'Bio must be 150 characters or less' });
    }

    // Check if profile already exists
    console.log('🔍 Checking if profile exists...');
    const exists = await checkProfileExists(walletAddress);
    if (exists) {
      return res.status(400).json({ error: 'Profile already exists for this wallet address' });
    }

    // Check if nickname is available
    console.log('🔍 Checking nickname availability...');
    const nicknameAvailable = await checkNicknameAvailable(nickname);
    if (!nicknameAvailable) {
      return res.status(400).json({ error: 'Nickname is already taken. Please choose another one.' });
    }

    console.log('✅ All pre-checks passed');

    // ============================================================================
    // GAS RELAY IMPLEMENTATION (User signs, we pay gas)
    // ============================================================================

    // Generate unique nonce (using timestamp + random to ensure uniqueness)
    const nonce = Math.floor(Date.now() / 1000) + Math.floor(Math.random() * 1000);
    console.log('🔢 Generated nonce:', nonce);

    // Check if nonce is already used (should be unique with timestamp + random)
    const nonceUsed = await isNonceUsed(walletAddress, nonce);
    if (nonceUsed) {
      console.log('⚠️ Nonce conflict, generating new nonce...');
      // Generate new nonce if conflict (very rare)
      const newNonce = nonce + 1;
      return res.status(400).json({
        error: 'Please try again',
        retry: true,
        newNonce: newNonce
      });
    }

    // If user signature is provided, use gas relay
    if (userSignature && message) {
      console.log('🎯 Using Gas Relay System...');

      try {
        // Verify user signature matches the message
        console.log('🔐 Verifying user signature...');
        const recoveredAddress = ethers.verifyMessage(message, userSignature);

        if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
          console.error('❌ Signature verification failed:', {
            recovered: recoveredAddress,
            expected: walletAddress
          });
          return res.status(401).json({
            error: 'Signature verification failed. Please sign with your connected wallet.'
          });
        }

        console.log('✅ Signature verified successfully');

        // Generate the exact message hash that the contract will use
        console.log('🔑 Generating contract message hash...');
        const contractMessageHash = await generateMessageHash(
          walletAddress,
          storjUrl,
          nickname,
          profilePictureId,
          bio || "",
          nonce
        );

        console.log('📝 Contract message hash generated');

        // Use Gas Relay to create profile (User signed, we pay gas)
        console.log('🔄 Calling gas relay contract...');
        const result = await createProfileViaGasRelay(
          walletAddress,
          storjUrl,
          nickname,
          profilePictureId,
          bio || "",
          nonce,
          userSignature
        );

        console.log('✅ Gas relay profile creation successful!', {
          transactionHash: result.transaction.hash,
          blockNumber: result.receipt.blockNumber,
          user: walletAddress
        });

        return res.status(200).json({
          success: true,
          transactionHash: result.transaction.hash,
          blockNumber: result.receipt.blockNumber,
          gasUsed: result.receipt.gasUsed.toString(),
          profileOwner: walletAddress,
          gasRelay: true,
          message: 'Profile created successfully via gas relay! Your wallet initiated the transaction.',
          details: {
            method: 'gas_relay',
            userInitiated: true,
            gasSponsored: true,
            relayUsed: true
          }
        });

      } catch (relayError) {
        console.error('❌ Gas relay failed, falling back to admin creation:', relayError);
        // Fall through to admin creation
      }
    }

    // ============================================================================
    // FALLBACK: ADMIN CREATION (We pay gas directly)
    // ============================================================================

    console.log('🔄 Using Admin Creation (Fallback)...');

    // Create wallet and contract instance (OWNER PAYS GAS)
    const provider = new ethers.JsonRpcProvider(process.env.SONIC_RPC_URL);
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    console.log('👛 Using owner wallet:', await wallet.getAddress());

    const PROFILE_ABI = [
      "function adminCreateProfile(address user, string calldata storjUrl, string calldata nickname, uint256 profilePictureId, string calldata bio) external",
      "function profileExists(address) external view returns (bool)",
      "function isNicknameAvailable(string calldata nickname) external view returns (bool)"
    ];

    const contract = new ethers.Contract(
      process.env.PROFILE_CONTRACT_ADDRESS,
      PROFILE_ABI,
      wallet
    );

    console.log('📋 Contract address:', process.env.PROFILE_CONTRACT_ADDRESS);

    // Double-check profile existence (race condition protection)
    const finalExistsCheck = await contract.profileExists(walletAddress);
    if (finalExistsCheck) {
      return res.status(400).json({ error: 'Profile was just created for this wallet. Please refresh.' });
    }

    // Double-check nickname availability
    const finalNicknameCheck = await contract.isNicknameAvailable(nickname);
    if (!finalNicknameCheck) {
      return res.status(400).json({ error: 'Nickname was just taken. Please choose another one.' });
    }

    // Create profile on blockchain - OWNER PAYS GAS
    console.log('⛽ Creating profile (admin pays gas)...');
    const tx = await contract.adminCreateProfile(
      walletAddress,
      storjUrl,
      nickname,
      profilePictureId,
      bio || "",
      {
        gasLimit: 350000
      }
    );

    console.log('📮 Transaction sent:', tx.hash);

    // Wait for transaction confirmation
    console.log('⏳ Waiting for transaction confirmation...');
    const receipt = await tx.wait();

    console.log('✅ Transaction confirmed!', {
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      profileOwner: walletAddress,
      transactionSender: await wallet.getAddress()
    });

    return res.status(200).json({
      success: true,
      transactionHash: tx.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      profileOwner: walletAddress,
      transactionSender: await wallet.getAddress(),
      gasRelay: false,
      message: 'Profile created successfully! Gas fees were covered by the platform.',
      details: {
        method: 'admin_fallback',
        userInitiated: false,
        gasSponsored: true,
        relayUsed: false
      }
    });

  } catch (error) {
    console.error('❌ Profile creation error:', error);

    // Enhanced error handling with specific messages
    let errorMessage = 'Failed to create profile';
    let statusCode = 500;

    if (error.reason) {
      errorMessage = error.reason;
      statusCode = 400;
    } else if (error.info && error.info.error) {
      errorMessage = error.info.error.message;
      statusCode = 400;
    } else if (error.code === 'CALL_EXCEPTION') {
      errorMessage = 'Transaction failed. This usually means the profile already exists or nickname is taken.';
      statusCode = 400;
    } else if (error.code === 'INSUFFICIENT_FUNDS') {
      errorMessage = 'Insufficient funds for gas. Please contact support.';
      statusCode = 500;
    } else if (error.code === 'NETWORK_ERROR') {
      errorMessage = 'Network error. Please check your connection and try again.';
      statusCode = 500;
    } else if (error.message?.includes('signature')) {
      errorMessage = 'Signature verification failed. Please try signing again.';
      statusCode = 401;
    } else if (error.message?.includes('nonce')) {
      errorMessage = 'Please try again. Temporary issue with transaction nonce.';
      statusCode = 400;
    } else {
      errorMessage = error.message || 'Unknown error occurred';
    }

    // Log detailed error for debugging
    console.error('🔍 Error details:', {
      message: error.message,
      code: error.code,
      reason: error.reason,
      stack: error.stack
    });

    return res.status(statusCode).json({
      error: errorMessage,
      details: process.env.NODE_ENV === 'development' ? {
        originalError: error.message,
        code: error.code
      } : undefined
    });
  }
}