// checkTrustedFactory.js
const { ethers } = require('ethers');

async function checkPaymasterConfig() {
  console.log('🔍 Checking Paymaster Configuration...\n');

  const RPC_URL = 'https://rpc.testnet.soniclabs.com';
  const PAYMASTER_ADDRESS = '0x541DA9c38a914B590538231b82C94a29B3bB95aF';
  const EXPECTED_FACTORY = '0xB57b26dF27834372C5332Ddb22003B0e14e4898e';

  // ABI for reading trustedFactory and owner
  const ABI = [
    'function trustedFactory() view returns (address)',
    'function owner() view returns (address)'
  ];

  try {
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const paymaster = new ethers.Contract(PAYMASTER_ADDRESS, ABI, provider);

    const [owner, currentFactory] = await Promise.all([
      paymaster.owner(),
      paymaster.trustedFactory()
    ]);

    console.log('=== Paymaster Configuration ===');
    console.log(`Owner: ${owner}`);
    console.log(`Current trusted factory: ${currentFactory}`);
    console.log(`Expected factory (from config): ${EXPECTED_FACTORY}`);

    if (currentFactory.toLowerCase() === EXPECTED_FACTORY.toLowerCase()) {
      console.log('\n✅ Factory addresses MATCH!');
      console.log('The issue might be elsewhere.');
    } else {
      console.log('\n❌ MISMATCH!');
      console.log(`Paymaster expects: ${currentFactory}`);
      console.log(`You're using: ${EXPECTED_FACTORY}`);
    }

    // Check if you're the owner
    console.log(`\nYour address from logs: 0xbe4041Bf23845aE87f9279a09B0F751C78212d4f`);
    console.log(`Owner match: ${owner.toLowerCase() === '0xbe4041bf23845ae87f9279a09b0f751c78212d4f'}`);

  } catch (error) {
    console.error('Error checking paymaster:', error.message);
  }
}

checkPaymasterConfig();