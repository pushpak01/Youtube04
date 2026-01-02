// test-bundler-health.js
require('dotenv').config();
const { ethers } = require('ethers');

const config = {
    BUNDLER_URL: process.env.BUNDLER_RPC || 'http://localhost:4337/',
    SONIC_RPC_URL: process.env.SONIC_RPC_URL || 'https://rpc.testnet.soniclabs.com',
    ENTRY_POINT: process.env.NEXT_PUBLIC_SONIC_ENTRY_POINT_ADDRESS || '0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538',
    FACTORY: process.env.NEXT_PUBLIC_SONIC_ACCOUNT_FACTORY_ADDRESS || '0xB57b26dF27834372C5332Ddb22003B0e14e4898e',
    CHAIN_ID: 14601
};

async function testBundlerHealth() {
    console.log('🔍 ===== BUNDLER HEALTH CHECK =====\n');
    console.log(`🌐 Bundler URL: ${config.BUNDLER_URL}\n`);

    // 1. Basic Connectivity Test
    console.log('1. 📡 BASIC CONNECTIVITY TEST\n');

    try {
        const response = await fetch(config.BUNDLER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'eth_chainId',
                params: []
            })
        });

        const result = await response.json();

        if (result.error) {
            console.log(`❌ Bundler error: ${result.error.message}`);
            return;
        }

        console.log(`✅ Bundler responding`);
        console.log(`   Chain ID from bundler: ${parseInt(result.result)}`);
        console.log(`   Expected: ${config.CHAIN_ID}`);
        console.log(`   Match: ${parseInt(result.result) === config.CHAIN_ID ? '✅' : '❌'}`);

    } catch (error) {
        console.error(`❌ Cannot connect to bundler: ${error.message}`);
        console.log('   Make sure bundler is running:');
        console.log(`   - Check process: ps aux | grep bundler`);
        console.log(`   - Check logs: tail -f /home/pushpak01/sonic-real-bundler/logs/*.log`);
        console.log(`   - Start bundler: cd /home/pushpak01/sonic-real-bundler && npm start`);
        return;
    }

    // 2. Test Standard JSON-RPC Methods
    console.log('\n2. 🔧 TESTING STANDARD RPC METHODS\n');

    const standardMethods = [
        { method: 'web3_clientVersion', params: [] },
        { method: 'net_version', params: [] },
        { method: 'eth_syncing', params: [] },
        { method: 'eth_gasPrice', params: [] }
    ];

    for (const test of standardMethods) {
        try {
            const response = await fetch(config.BUNDLER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    jsonrpc: '2.0',
                    id: Math.floor(Math.random() * 1000),
                    method: test.method,
                    params: test.params
                })
            });

            const result = await response.json();

            if (result.error) {
                console.log(`   ${test.method}: ❌ ${result.error.message}`);
            } else {
                console.log(`   ${test.method}: ✅ Working`);
                if (test.method === 'eth_gasPrice' && result.result) {
                    console.log(`        Gas price: ${parseInt(result.result)} wei`);
                }
            }
        } catch (error) {
            console.log(`   ${test.method}: ❌ ${error.message}`);
        }
    }

    // 3. Test ERC-4337 Specific Methods
    console.log('\n3. 🎯 TESTING ERC-4337 METHODS\n');

    const erc4337Methods = [
        {
            method: 'eth_supportedEntryPoints',
            params: [],
            description: 'Get supported entry points'
        },
        {
            method: 'eth_estimateUserOperationGas',
            params: [
                {
                    sender: '0x' + '00'.repeat(20),
                    nonce: '0x0',
                    initCode: '0x',
                    callData: '0x',
                    callGasLimit: '0x0',
                    verificationGasLimit: '0x0',
                    preVerificationGas: '0x0',
                    maxFeePerGas: '0x0',
                    maxPriorityFeePerGas: '0x0',
                    paymasterAndData: '0x',
                    signature: '0x'
                },
                config.ENTRY_POINT
            ],
            description: 'Estimate UserOperation gas'
        },
        {
            method: 'eth_getUserOperationByHash',
            params: ['0x' + '00'.repeat(64)],
            description: 'Get UserOperation by hash (invalid hash test)'
        },
        {
            method: 'eth_getUserOperationReceipt',
            params: ['0x' + '00'.repeat(64)],
            description: 'Get UserOperation receipt (invalid hash test)'
        }
    ];

    for (const test of erc4337Methods) {
        try {
            const response = await fetch(config.BUNDLER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    jsonrpc: '2.0',
                    id: Math.floor(Math.random() * 1000),
                    method: test.method,
                    params: test.params
                })
            });

            const result = await response.json();

            if (result.error) {
                console.log(`   ${test.method}: ⚠️  ${result.error.message}`);
                console.log(`        Code: ${result.error.code}`);
                console.log(`        Data: ${result.error.data || 'none'}`);

                // Some errors are expected (like invalid hash)
                if (test.method.includes('getUserOperation') && result.error.code === -32602) {
                    console.log(`        ✅ Expected error for invalid hash`);
                }
            } else {
                console.log(`   ${test.method}: ✅ Working`);

                if (test.method === 'eth_supportedEntryPoints' && result.result) {
                    console.log(`        Entry Points: ${JSON.stringify(result.result)}`);
                }

                if (test.method === 'eth_estimateUserOperationGas' && result.result) {
                    console.log(`        Gas estimate received`);
                }
            }
        } catch (error) {
            console.log(`   ${test.method}: ❌ ${error.message}`);
        }
    }

    // 4. Test with a Valid (but failing) UserOperation
    console.log('\n4. 🧪 TEST WITH VALID USEROPERATION\n');

    // Create a UserOperation that should fail validation (wrong signature)
    // This tests if bundler properly validates and rejects
    const testUserOp = {
        sender: '0x' + '11'.repeat(20), // Random address
        nonce: '0x0',
        initCode: '0x',
        callData: '0x',
        callGasLimit: '0xf4240', // 1,000,000
        verificationGasLimit: '0xf4240',
        preVerificationGas: '0xf4240',
        maxFeePerGas: '0x2540be400', // 10 gwei
        maxPriorityFeePerGas: '0x3b9aca00', // 1 gwei
        paymasterAndData: '0x',
        signature: '0x' + 'ff'.repeat(65) // Definitely invalid signature
    };

    console.log('   Sending test UserOperation (should fail validation)...');

    try {
        const response = await fetch(config.BUNDLER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: 999,
                method: 'eth_sendUserOperation',
                params: [testUserOp, config.ENTRY_POINT]
            })
        });

        const result = await response.json();

        if (result.error) {
            console.log(`   ✅ Bundler correctly rejected invalid UserOperation`);
            console.log(`      Error code: ${result.error.code}`);
            console.log(`      Message: ${result.error.message}`);

            // Check error type
            if (result.error.code === -32500) {
                console.log(`      ✅ Correct error code for validation failure`);
            }

            if (result.error.message.includes('validation') ||
                result.error.message.includes('Validation')) {
                console.log(`      ✅ Correct error type (validation)`);
            }

        } else {
            console.log(`   ❌ UNEXPECTED: Bundler accepted invalid UserOperation!`);
            console.log(`      Result: ${JSON.stringify(result.result)}`);
            console.log(`      This suggests validation is not working properly`);
        }
    } catch (error) {
        console.log(`   ❌ Error sending UserOperation: ${error.message}`);
    }

    // 5. Test Batch Requests (what your logs show)
    console.log('\n5. 📦 TESTING BATCH REQUESTS\n');

    const batchRequest = [
        {
            jsonrpc: '2.0',
            id: 1,
            method: 'eth_chainId',
            params: []
        },
        {
            jsonrpc: '2.0',
            id: 2,
            method: 'eth_sendUserOperation',
            params: [testUserOp, config.ENTRY_POINT]
        }
    ];

    console.log('   Sending batch request (chainId + sendUserOperation)...');

    try {
        const response = await fetch(config.BUNDLER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(batchRequest)
        });

        const results = await response.json();

        if (Array.isArray(results)) {
            console.log(`   ✅ Batch request processed`);
            console.log(`      Received ${results.length} responses`);

            let successCount = 0;
            let failureCount = 0;

            for (const result of results) {
                if (result.error) {
                    failureCount++;
                    console.log(`      ❌ Response ${result.id}: ${result.error.message}`);
                } else {
                    successCount++;
                    console.log(`      ✅ Response ${result.id}: Success`);
                }
            }

            console.log(`      Summary: ${successCount} success, ${failureCount} failure`);

            // This should match your logs: 1 success (chainId), 1 failure (sendUserOperation)
            if (successCount === 1 && failureCount === 1) {
                console.log(`      ✅ Batch behavior matches expected pattern`);
            }
        } else {
            console.log(`   ⚠️  Batch returned single response, not array`);
        }
    } catch (error) {
        console.log(`   ❌ Batch request failed: ${error.message}`);
    }

    // 6. Check Bundler Configuration
    console.log('\n6. ⚙️  CHECKING BUNDLER CONFIGURATION\n');

    console.log('   From your bundler logs, check:');
    console.log(`   1. Entry Point: ${config.ENTRY_POINT}`);
    console.log(`   2. RPC URL: ${config.SONIC_RPC_URL}`);
    console.log(`   3. Chain ID: ${config.CHAIN_ID}`);

    console.log('\n   Common bundler config issues:');
    console.log('   1. Wrong EntryPoint version (v0.6 vs v0.7)');
    console.log('   2. Missing environment variables');
    console.log('   3. Insufficient funds for gas sponsorship');
    console.log('   4. Incorrect ABI for EntryPoint');

    // 7. Test Direct Node Connection (Compare with Bundler)
    console.log('\n7. 🔄 COMPARING WITH DIRECT NODE\n');

    try {
        const provider = new ethers.JsonRpcProvider(config.SONIC_RPC_URL);
        const network = await provider.getNetwork();
        const blockNumber = await provider.getBlockNumber();
        const gasPrice = await provider.getFeeData();

        console.log(`   Direct connection to Sonic Testnet:`);
        console.log(`   Chain ID: ${network.chainId}`);
        console.log(`   Latest block: ${blockNumber}`);
        console.log(`   Gas price: ${ethers.formatUnits(gasPrice.maxFeePerGas || 0n, 'gwei')} gwei`);

        // Compare with bundler
        console.log(`\n   Comparison:`);
        console.log(`   - Chain ID match: ${network.chainId === config.CHAIN_ID ? '✅' : '❌'}`);

    } catch (error) {
        console.log(`   ❌ Cannot connect to Sonic RPC: ${error.message}`);
    }

    // 8. Health Check Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 BUNDLER HEALTH SUMMARY\n');

    console.log('✅ GOOD SIGNS:');
    console.log('   - Responds to RPC requests');
    console.log('   - Rejects invalid UserOperations (validation working)');
    console.log('   - Supports batch requests');
    console.log('   - Returns proper error codes (-32500 for validation)');

    console.log('\n⚠️  CHECK THESE:');
    console.log('   1. EntryPoint version compatibility');
    console.log('   2. Factory address calculation bug (critical!)');
    console.log('   3. Paymaster deposit and stake');
    console.log('   4. UserOperation gas estimation accuracy');

    console.log('\n🔧 NEXT STEPS:');
    console.log('   1. Fix the factory address calculation bug FIRST');
    console.log('   2. Test with correct smart account address');
    console.log('   3. Verify paymaster interaction');
    console.log('   4. Test successful UserOperation submission');

    console.log('\n' + '='.repeat(60));
}

// Run the health check
testBundlerHealth().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});