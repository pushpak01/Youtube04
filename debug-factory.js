
const { ethers } = require('ethers');

async function main() {
  console.log('🔍 DEBUGGING FACTORY\n');

  const provider = new ethers.JsonRpcProvider('https://rpc.testnet.soniclabs.com');
  const factoryAddress = '0x03a506777ec4e971e75bc1ea8fe83f1ba78db904';
  const owner = '0xda2886e7dc8b07d384256dee1ab9502fdbb74045';
  const salt = 1760004643082512822n;

  const factoryABI = [
    'function getAddress(address owner, uint256 salt) view returns (address)'
  ];

  const factory = new ethers.Contract(factoryAddress, factoryABI, provider);

  try {
    const predicted = await factory.getAddress(owner, salt);
    console.log(`✅ Predicted address: ${predicted}`);
    console.log(`📊 Expected: 0x89c901c123df5e5ea55658bc3eb51f657691188e`);
    console.log(`✅ Match? ${predicted.toLowerCase() === '0x89c901c123df5e5ea55658bc3eb51f657691188e'.toLowerCase()}`);
  } catch (e) {
    console.log(`❌ Error: ${e.message}`);
  }
}

main().catch(console.error);
