
const { ethers } = require('ethers');

const RPC_URL = 'https://rpc.testnet.soniclabs.com';
const ENTRY_POINT = '0xd8d429fe93230ac840c1ee3dde76f15c6a265538';
const FACTORY = '0x03a506777ec4e971e75bc1ea8fe83f1ba78db904';
const PAYMASTER = '0x4cb6240ad258ca0cd443744c2232c98a5834cb3a';

async function main() {
  console.log('🔍 VERIFYING CONTRACTS\n');

  const provider = new ethers.JsonRpcProvider(RPC_URL);

  // Check if contracts exist
  const contracts = [
    { name: 'EntryPoint', address: ENTRY_POINT },
    { name: 'Factory', address: FACTORY },
    { name: 'Paymaster', address: PAYMASTER }
  ];

  for (const contract of contracts) {
    const code = await provider.getCode(contract.address);
    console.log(`${contract.name}: ${contract.address}`);
    console.log(`  Code: ${code.length} bytes`);
    console.log(`  Deployed: ${code !== '0x' ? '✅ YES' : '❌ NO'}\n`);
  }
}

main().catch(console.error);
