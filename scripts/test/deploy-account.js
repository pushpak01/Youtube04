// scripts/test/deploy-account.js
async function main() {
  const provider = ethers.provider;
  const FACTORY_ADDR = process.env.SONIC_ACCOUNT_FACTORY_ADDRESS || '0x...'; // update
  const OWNER = process.env.TEST_OWNER || '0x70e28F230086aCc1717702439cE3F92c509841C7';
  const SALT_SEED = process.env.SALT_SEED || `sonic-youtube:${OWNER}:${OWNER}`; // same rule

  const Factory = await ethers.getContractAt('SonicAccountFactory', FACTORY_ADDR);

  // compute salt same as solidity: keccak256(abi.encodePacked(owner, saltUint))
  // We'll derive the salt as keccak256(SALT_SEED) -> BigInt
  const saltHash = ethers.keccak256(ethers.toUtf8Bytes(SALT_SEED));
  const saltBigInt = BigInt(saltHash);

  console.log('Computed salt:', saltHash);

  const predicted = await Factory.getAddress(OWNER, saltBigInt);
  console.log('Predicted account address:', predicted);

  const codeBefore = await provider.getCode(predicted);
  console.log('Code at predicted before:', codeBefore === '0x' ? 'none' : 'exists');

  // Create account (send tx)
  const tx = await Factory.createAccount(OWNER, saltBigInt);
  console.log('createAccount tx hash:', tx.hash);
  const receipt = await tx.wait();
  console.log('tx mined in block', receipt.blockNumber);

  const codeAfter = await provider.getCode(predicted);
  console.log('Code at predicted after:', codeAfter === '0x' ? 'none' : 'exists');
}
main().catch(e => { console.error(e); process.exit(1); });
