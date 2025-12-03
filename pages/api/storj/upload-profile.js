// pages/api/storj/upload-profile.js
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { createHash } from 'crypto';
import multer from 'multer';
import { promisify } from 'util';

// Initialize Storj S3 client
const s3Client = new S3Client({
  endpoint: process.env.STORJ_ENDPOINT,
  region: 'auto',
  credentials: {
    accessKeyId: process.env.STORJ_ACCESS_KEY,
    secretAccessKey: process.env.STORJ_SECRET_KEY,
  },
  forcePathStyle: true,
});

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 4 * 1024 * 1024, // 4MB limit for profile pictures
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.'), false);
    }
  }
});

const multerUpload = promisify(upload.single('file'));

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await multerUpload(req, res);

    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const file = req.file;
    const { walletAddress } = req.body;

    console.log('📁 Profile picture upload:', {
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      walletAddress: walletAddress || 'unknown'
    });

    // Validate file size
    if (file.size > 4 * 1024 * 1024) {
      return res.status(400).json({ error: 'Profile picture must be 4MB or less' });
    }

    // Generate unique filename
    const fileHash = createHash('md5').update(file.buffer).digest('hex');
    const fileExtension = getFileExtension(file.originalname, file.mimetype);
    const filename = `creators/profile-pictures/${walletAddress || 'anonymous'}/${fileHash}.${fileExtension}`;

    // Upload to Storj
    const uploadParams = {
      Bucket: process.env.STORJ_BUCKET,
      Key: filename,
      Body: file.buffer,
      ContentType: file.mimetype,
      Metadata: {
        'original-name': file.originalname,
        'uploaded-by': walletAddress || 'anonymous',
        'uploaded-at': new Date().toISOString(),
        'file-type': 'profile',
        'file-size': file.size.toString()
      }
    };

    console.log('⏳ Uploading profile picture to Storj...', {
      bucket: process.env.STORJ_BUCKET,
      filename
    });

    const command = new PutObjectCommand(uploadParams);
    await s3Client.send(command);

    const fileUrl = `storj://${process.env.STORJ_BUCKET}/${filename}`;

    console.log('✅ Profile picture uploaded successfully:', {
      fileUrl,
      filename,
      size: file.size
    });

    return res.status(200).json({
      success: true,
      url: fileUrl,
      filename,
      size: file.size,
      mimeType: file.mimetype,
      fileType: 'profile'
    });

  } catch (error) {
    console.error('❌ Profile picture upload error:', error);

    if (error.message.includes('Invalid file type')) {
      return res.status(400).json({ error: error.message });
    }

    if (error.message.includes('File too large')) {
      return res.status(400).json({ error: 'Profile picture must be 4MB or less' });
    }

    return res.status(500).json({
      error: 'Failed to upload profile picture: ' + error.message
    });
  }
}

function getFileExtension(originalName, mimeType) {
  if (originalName && originalName.includes('.')) {
    return originalName.split('.').pop().toLowerCase();
  }

  const mimeToExt = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };

  return mimeToExt[mimeType] || 'jpg';
}

export const config = {
  api: {
    bodyParser: false,
  },
};