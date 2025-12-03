import { s3Client, STORJ_CONFIG } from './storjClient';
import { PutObjectCommand } from '@aws-sdk/client-s3';

// Upload profile picture to Storj
export const uploadProfilePicture = async (file, walletAddress) => {
  try {
    const fileExtension = file.name.split('.').pop();
    const key = `creators/${walletAddress}/profile-picture/${Date.now()}.${fileExtension}`;

    const command = new PutObjectCommand({
      Bucket: STORJ_CONFIG.bucket,
      Key: key,
      Body: file,
      ContentType: file.type,
      Metadata: {
        'uploaded-by': walletAddress,
        'upload-time': Date.now().toString(),
        'file-type': 'profile-picture'
      }
    });

    await s3Client.send(command);

    return `storj://${STORJ_CONFIG.bucket}/${key}`;
  } catch (error) {
    console.error('Error uploading profile picture:', error);
    throw new Error('Failed to upload profile picture');
  }
};

// Upload banner image to Storj
export const uploadBannerImage = async (file, walletAddress) => {
  try {
    const fileExtension = file.name.split('.').pop();
    const key = `creators/${walletAddress}/banner-image/${Date.now()}.${fileExtension}`;

    const command = new PutObjectCommand({
      Bucket: STORJ_CONFIG.bucket,
      Key: key,
      Body: file,
      ContentType: file.type,
      Metadata: {
        'uploaded-by': walletAddress,
        'upload-time': Date.now().toString(),
        'file-type': 'banner-image'
      }
    });

    await s3Client.send(command);

    return `storj://${STORJ_CONFIG.bucket}/${key}`;
  } catch (error) {
    console.error('Error uploading banner image:', error);
    throw new Error('Failed to upload banner image');
  }
};

// Validate image file
export const validateImageFile = (file, type) => {
  const validTypes = ['image/png', 'image/gif', 'image/jpeg', 'image/jpg'];

  if (!validTypes.includes(file.type)) {
    throw new Error('Invalid file type. Please use PNG, GIF, or JPEG.');
  }

  if (type === 'profile' && file.size > 4 * 1024 * 1024) {
    throw new Error('Profile picture must be 4MB or less.');
  }

  if (type === 'banner' && file.size > 6 * 1024 * 1024) {
    throw new Error('Banner image must be 6MB or less.');
  }

  return true;
};

// Upload creator metadata to Storj
export const uploadCreatorMetadata = async (metadata, walletAddress) => {
  try {
    const key = `creators/${walletAddress}/metadata.json`;
    const metadataJson = JSON.stringify(metadata, null, 2);
    const blob = new Blob([metadataJson], { type: 'application/json' });

    const command = new PutObjectCommand({
      Bucket: STORJ_CONFIG.bucket,
      Key: key,
      Body: blob,
      ContentType: 'application/json',
      Metadata: {
        'uploaded-by': walletAddress,
        'upload-time': Date.now().toString(),
        'file-type': 'creator-metadata'
      }
    });

    await s3Client.send(command);

    return `storj://${STORJ_CONFIG.bucket}/${key}`;
  } catch (error) {
    console.error('Error uploading creator metadata:', error);
    throw new Error('Failed to upload creator metadata');
  }
};