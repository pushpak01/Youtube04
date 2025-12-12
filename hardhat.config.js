// hardhat.config.js - SONIC-SPECIFIC CONFIG
require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config({ path: '.env.local' });

console.log("🔧 Hardhat Config Debug:");
console.log("DEPLOYER_PRIVATE_KEY exists:", !!process.env.DEPLOYER_PRIVATE_KEY);
console.log("SONIC_RPC_URL:", process.env.SONIC_RPC_URL);
console.log("Environment:", process.env.NODE_ENV || 'development');

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.19",
    settings: {
      evmVersion: "paris",
      viaIR: true,
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    sonicTestnet: {
      url: process.env.SONIC_RPC_URL || "https://rpc.testnet.soniclabs.com",
      accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      chainId: 14601,
      gas: 3000000,
      gasPrice: 3000000000,
      timeout: 60000,
    },
    hardhat: {
      chainId: 31337
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  mocha: {
    timeout: 40000
  }
};