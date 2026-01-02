// quick-deposit.js
require('dotenv').config();
const { ethers } = require('ethers');

async function quickDeposit() {
    const provider = new ethers.JsonRpcProvider('https://rpc.testnet.soniclabs.com');
    const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

    // Paymaster contract
    const paymaster = new ethers.Contract(
        '0x4cB6240Ad258cA0cD443744C2232C98a5834CB3a',
        ['function deposit() payable'],
        wallet
    );

    // Deposit 0.2 S
    const amount = ethers.parseEther("2");

    console.log(`Depositing ${ethers.formatEther(amount)} S to paymaster...`);
    console.log(`From: ${wallet.address}`);
    console.log(`To: 0x4cB6240Ad258cA0cD443744C2232C98a5834CB3a`);

    const tx = await paymaster.deposit({ value: amount });
    console.log(`Transaction: https://testnet.sonicscan.org/tx/${tx.hash}`);

    await tx.wait();
    console.log('✅ Deposit successful!');


    const info = await entryPoint.getDepositInfo('0x4cB6240Ad258cA0cD443744C2232C98a5834CB3a');
    console.log(`Paymaster now has ${ethers.formatEther(info.deposit)} S deposit`);
}

quickDeposit().catch(console.error);