// utils/networks.js

export const SONIC_TESTNET = {
  chainId: '0x3909', // 14601 in hexadecimal
  chainName: 'Sonic Testnet',
  nativeCurrency: {
    name: 'Sonic',
    symbol: 'S',
    decimals: 18
  },
  rpcUrls: ['https://rpc.testnet.soniclabs.com'],
  blockExplorerUrls: ['https://testnet.sonicscan.org/'],
  iconUrls: ['https://sonic.fun/icon.png']
};

export const SUPPORTED_NETWORKS = {
  14601: SONIC_TESTNET
};

export const isSonicNetwork = (chainId) => {
  return parseInt(chainId) === 14601;
};

export const getCurrentNetwork = async (provider) => {
  try {
    const chainId = await provider.request({ method: 'eth_chainId' });
    return parseInt(chainId);
  } catch (error) {
    console.error('Error getting current network:', error);
    return null;
  }
};

export const NETWORK_NAMES = {
  1: 'Ethereum Mainnet',
  5: 'Goerli Testnet',
  11155111: 'Sepolia Testnet',
  137: 'Polygon Mainnet',
  80001: 'Polygon Mumbai',
  56: 'BNB Smart Chain',
  97: 'BNB Testnet',
  42161: 'Arbitrum One',
  421613: 'Arbitrum Goerli',
  10: 'Optimism',
  420: 'Optimism Goerli',
  14601: 'Sonic Testnet'
};