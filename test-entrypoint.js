
const { ethers } = require('ethers');

async function main() {
  console.log('🔍 TESTING ENTRYPOINT\n');

  const provider = new ethers.JsonRpcProvider('https://rpc.testnet.soniclabs.com');
  const entryPointAddress = '0xd8d429fe93230ac840c1ee3dde76f15c6a265538';

  const entryPointABI = [
    'function balanceOf(address) view returns (uint256)'
  ];

  const entryPoint = new ethers.Contract(entryPointAddress, entryPointABI, provider);

  // Check paymaster deposit
  const paymaster = '0x4cb6240ad258ca0cd443744c2232c98a5834cb3a';

  try {
    const deposit = await entryPoint.balanceOf(paymaster);
    console.log(`💰 Paymaster deposit: ${ethers.formatEther(deposit)} SONIC`);
    console.log(`✅ Sufficient? ${deposit > ethers.parseEther('0.01') ? 'YES' : 'NO'}`);
  } catch (e) {
    console.log(`❌ Error: ${e.message}`);
  }
}

main().catch(console.error);
