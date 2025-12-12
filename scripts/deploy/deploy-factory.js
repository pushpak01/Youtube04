// scripts/deploy/deploy-factory.js
const fs = require('fs');
const path = require('path');

async function main() {
  console.log('Deploying SonicAccount implementation + Factory');

  const SONIC_ENTRY_POINT = process.env.SONIC_ENTRY_POINT_ADDRESS || '0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538';

  const [deployer] = await ethers.getSigners();
  console.log('Deployer:', deployer.address);

  const balance = await deployer.provider.getBalance(deployer.address);
  console.log('Balance:', ethers.formatEther(balance));

  // 1) Deploy SonicAccount implementation (constructor requires entryPoint)
  const SonicAccount = await ethers.getContractFactory('SonicAccount');
  const sonicImpl = await SonicAccount.deploy(SONIC_ENTRY_POINT);
  await sonicImpl.waitForDeployment();
  const implAddress = await sonicImpl.getAddress();
  console.log('SonicAccount implementation deployed at:', implAddress);

  // 2) Deploy Factory using the implementation
  const SonicFactory = await ethers.getContractFactory('SonicAccountFactory');
  const factory = await SonicFactory.deploy(implAddress, SONIC_ENTRY_POINT);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log('SonicAccountFactory deployed at:', factoryAddress);

  // Save to deployments folder
  const deploymentsDir = path.join(__dirname, '../../deployments/sonicTestnet');
  if (!fs.existsSync(deploymentsDir)) fs.mkdirSync(deploymentsDir, { recursive: true });

  fs.writeFileSync(path.join(deploymentsDir, 'sonic-erc4337-deployment.json'), JSON.stringify({
    sonicAccountImplementation: implAddress,
    sonicAccountFactory: factoryAddress,
    entryPoint: SONIC_ENTRY_POINT,
    chainId: 14601,
    timestamp: new Date().toISOString()
  }, null, 2));

  console.log('Saved deployment file to', deploymentsDir);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
