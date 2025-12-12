import { ethers } from 'ethers';

export const SONIC_NETWORK = {
  chainId: 14601,
  chainName: 'Sonic Testnet',
  nativeCurrency: {
    name: 'Sonic',
    symbol: 'S',
    decimals: 18
  },
  rpcUrls: ['https://rpc.testnet.soniclabs.com'],
  blockExplorerUrls: ['https://testnet.sonicscan.org/'],
  iconUrls: ['https://testnet.sonicscan.org/images/sonic-logo.png']
};

export const SONIC_RPC_URL = 'https://rpc.testnet.soniclabs.com';

// Sonic provider
export function getSonicProvider() {
  return new ethers.JsonRpcProvider(SONIC_RPC_URL, SONIC_NETWORK.chainId);
}

// Sonic testnet faucet URL
export const SONIC_FAUCET_URL = 'https://testnet.soniclabs.com/account';

// Sonic explorer URL builder
export function getSonicExplorerUrl(type, value) {
  const base = 'https://testnet.sonicscan.org';

  switch (type) {
    case 'address':
      return `${base}/address/${value}`;
    case 'tx':
      return `${base}/tx/${value}`;
    case 'token':
      return `${base}/token/${value}`;
    default:
      return base;
  }
}

// Check if connected to Sonic network
export async function isConnectedToSonic(provider) {
  try {
    if (!provider) return false;
    const network = await provider.getNetwork();
    return network.chainId === BigInt(SONIC_NETWORK.chainId);
  } catch (error) {
    console.error('Network check error:', error);
    return false;
  }
}

// Format Sonic address
export function formatSonicAddress(address, length = 12) {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, length/2 + 2)}...${address.slice(-length/2)}`;
}

// Get Sonic gas price (current)
export async function getSonicGasPrice() {
  try {
    const provider = getSonicProvider();
    const feeData = await provider.getFeeData();
    return {
      gasPrice: feeData.gasPrice,
      maxFeePerGas: feeData.maxFeePerGas,
      maxPriorityFeePerGas: feeData.maxPriorityFeePerGas
    };
  } catch (error) {
    console.error('Gas price error:', error);
    return null;
  }
}

// Sonic transaction defaults
export const SONIC_TX_DEFAULTS = {
  gasLimit: 300000,
  chainId: SONIC_NETWORK.chainId
};

// Check Sonic network status
export async function checkSonicNetworkStatus() {
  try {
    const provider = getSonicProvider();
    const blockNumber = await provider.getBlockNumber();
    const network = await provider.getNetwork();

    return {
      connected: true,
      chainId: Number(network.chainId),
      blockNumber,
      networkName: network.name,
      isSonic: Number(network.chainId) === SONIC_NETWORK.chainId
    };
  } catch (error) {
    console.error('Sonic network check error:', error);
    return {
      connected: false,
      error: error.message
    };
  }
}