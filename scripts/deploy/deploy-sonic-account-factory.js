// scripts/deploy/deploy-sonic-account-factory.js - FIXED
const hre = require("hardhat");

async function main() {
    console.log("🚀 Deploying SonicAccount implementation + Factory");

    // Get deployer
    const [deployer] = await hre.ethers.getSigners();
    console.log("🔧 Deployer:", deployer.address);

    // EntryPoint address (from your logs)
    const ENTRY_POINT = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538";
    console.log("📌 Using EntryPoint:", ENTRY_POINT);

    // 1. Deploy SonicAccount implementation
    console.log("\n📦 Deploying SonicAccount implementation...");
    const SonicAccount = await hre.ethers.getContractFactory("SonicAccount");
    const sonicAccount = await SonicAccount.deploy(ENTRY_POINT);
    await sonicAccount.waitForDeployment();
    const IMPLEMENTATION_ADDRESS = await sonicAccount.getAddress();
    console.log("   ✔ SonicAccount implementation deployed at:", IMPLEMENTATION_ADDRESS);

    // 2. Deploy Factory - Check what constructor it expects
    console.log("\n🏭 Deploying SonicAccountFactory...");

    // First, let's check the factory contract
    const factoryArtifact = await hre.artifacts.readArtifact("SonicAccountFactory");
    console.log("   Factory ABI constructor:", factoryArtifact.abi.find(a => a.type === 'constructor'));

    try {
        const SonicAccountFactory = await hre.ethers.getContractFactory("SonicAccountFactory");

        // Try deployment with 2 arguments (implementation, entryPoint)
        const factory = await SonicAccountFactory.deploy(
            IMPLEMENTATION_ADDRESS,
            ENTRY_POINT
        );

        await factory.waitForDeployment();
        const FACTORY_ADDRESS = await factory.getAddress();
        console.log("   ✔ SonicAccountFactory deployed at:", FACTORY_ADDRESS);

        // 3. Verify
        console.log("\n🔍 Verification:");
        console.log("   EntryPoint:", ENTRY_POINT);
        console.log("   Implementation:", IMPLEMENTATION_ADDRESS);
        console.log("   Factory:", FACTORY_ADDRESS);

        // 4. Test
        console.log("\n🧪 Testing factory...");
        const testOwner = deployer.address;
        const testSalt = 12345n;

        const predicted = await factory.getAddress(testOwner, testSalt);
        console.log("   Predicted address:", predicted);

        console.log("\n🎉 Deployment complete!");
        console.log("\n📋 Update your environment:");
        console.log(`NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS=${FACTORY_ADDRESS}`);
        console.log(`NEXT_PUBLIC_SONIC_ACCOUNT_IMPLEMENTATION_ADDRESS=${IMPLEMENTATION_ADDRESS}`);

    } catch (error) {
        console.error("❌ Deployment failed:", error.message);

        // Try alternative: deploy minimal factory
        console.log("\n🔄 Trying minimal factory deployment...");
        await deployMinimalFactory(IMPLEMENTATION_ADDRESS, ENTRY_POINT);
    }
}

async function deployMinimalFactory(implementation, entryPoint) {
    const MinimalFactory = await hre.ethers.getContractFactory("SonicAccountFactory");

    // Deploy with minimal constructor
    const factory = await MinimalFactory.deploy(implementation, entryPoint);
    await factory.waitForDeployment();

    const address = await factory.getAddress();
    console.log("✅ Minimal factory deployed:", address);
    return address;
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });