// utils/sonic/storage.js
import { v4 as uuidv4 } from 'uuid';

// Storage keys
const STORAGE_PREFIX = 'sonic_youtube_';
const SESSION_KEY = `${STORAGE_PREFIX}session`;
const WALLET_DATA_KEY = `${STORAGE_PREFIX}wallet_data`;
const USER_PREFS_KEY = `${STORAGE_PREFIX}user_prefs`;

/**
 * Store wallet data securely
 */
export function storeWalletData(walletData) {
  try {
    const data = {
      ...walletData,
      storedAt: Date.now(),
      version: '1.0'
    };

    // Encrypt sensitive data before storage (basic obfuscation)
    const encryptedData = btoa(JSON.stringify(data));
    localStorage.setItem(WALLET_DATA_KEY, encryptedData);

    return true;
  } catch (error) {
    console.error('Storage error:', error);
    return false;
  }
}

/**
 * Get stored wallet data
 */
export function getWalletData() {
  try {
    const encryptedData = localStorage.getItem(WALLET_DATA_KEY);
    if (!encryptedData) return null;

    const data = JSON.parse(atob(encryptedData));

    // Validate data structure
    if (!data.address || !data.username || !data.storedAt) {
      clearWalletData();
      return null;
    }

    return data;
  } catch (error) {
    console.error('Retrieval error:', error);
    clearWalletData();
    return null;
  }
}

/**
 * Clear wallet data (logout)
 */
export function clearWalletData() {
  localStorage.removeItem(WALLET_DATA_KEY);
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Create user session
 */
export function createSession(address, username, durationHours = 24) {
  try {
    const session = {
      id: uuidv4(),
      address,
      username,
      created: Date.now(),
      expires: Date.now() + (durationHours * 60 * 60 * 1000),
      lastActivity: Date.now()
    };

    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  } catch (error) {
    console.error('Session creation error:', error);
    return null;
  }
}

/**
 * Get current session
 */
export function getSession() {
  try {
    const sessionStr = localStorage.getItem(SESSION_KEY);
    if (!sessionStr) return null;

    const session = JSON.parse(sessionStr);

    // Check if session expired
    if (Date.now() > session.expires) {
      clearSession();
      return null;
    }

    // Update last activity
    session.lastActivity = Date.now();
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    return session;
  } catch (error) {
    console.error('Session retrieval error:', error);
    return null;
  }
}

/**
 * Clear session
 */
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Store user preferences
 */
export function storeUserPreferences(prefs) {
  try {
    localStorage.setItem(USER_PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch (error) {
    console.error('Preferences storage error:', error);
    return false;
  }
}

/**
 * Get user preferences
 */
export function getUserPreferences() {
  try {
    const prefsStr = localStorage.getItem(USER_PREFS_KEY);
    if (!prefsStr) return {};
    return JSON.parse(prefsStr);
  } catch (error) {
    console.error('Preferences retrieval error:', error);
    return {};
  }
}

/**
 * Export wallet data for backup
 */
export function exportWalletBackup(walletData, password) {
  try {
    const backup = {
      version: '1.0',
      timestamp: Date.now(),
      address: walletData.address,
      username: walletData.username,
      network: 'sonic-testnet',
      chainId: 14601,
      note: 'Restore using same username and password',
      warning: 'NEVER share this backup file. Anyone with your password can access your wallet.'
    };

    // Create downloadable JSON file
    const dataStr = JSON.stringify(backup, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    return {
      success: true,
      data: backup,
      blob: dataBlob,
      filename: `sonic-youtube-backup-${walletData.address.slice(2, 10)}.json`
    };
  } catch (error) {
    console.error('Backup export error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Validate stored data integrity
 */
export function validateStoredData() {
  const walletData = getWalletData();
  const session = getSession();

  if (!walletData || !session) {
    return { valid: false, reason: 'No wallet data or session found' };
  }

  // Check if session matches wallet data
  if (walletData.address.toLowerCase() !== session.address.toLowerCase()) {
    clearWalletData();
    clearSession();
    return { valid: false, reason: 'Address mismatch' };
  }

  // Check if data is too old (optional cleanup)
  const MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days
  if (Date.now() - walletData.storedAt > MAX_AGE) {
    return { valid: false, reason: 'Data expired', shouldRenew: true };
  }

  return { valid: true, walletData, session };
}