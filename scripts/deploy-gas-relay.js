const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying GasRelay contract with account:", deployer.address);

  // Your existing UserProfile contract address
  const USER_PROFILE_ADDRESS = "0xd9617a1ee48505F588920de4602Cf39b2AA0cA8C";

  const GasRelay = await ethers.getContractFactory("GasRelay");
  const gasRelay = await GasRelay.deploy(USER_PROFILE_ADDRESS);

  await gasRelay.waitForDeployment();

  console.log("GasRelay deployed to:", await gasRelay.getAddress());
  console.log("UserProfile address:", USER_PROFILE_ADDRESS);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });