# debug_paymaster_deposit.py
from web3 import Web3
import json

w3 = Web3(Web3.HTTPProvider("https://rpc.testnet.soniclabs.com"))

# Full EntryPoint ABI for getDepositInfo
ENTRYPOINT_ABI = '''
[{"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"getDepositInfo","outputs":[{"components":[{"internalType":"uint112","name":"deposit","type":"uint112"},{"internalType":"bool","name":"staked","type":"bool"},{"internalType":"uint112","name":"stake","type":"uint112"},{"internalType":"uint32","name":"unstakeDelaySec","type":"uint32"},{"internalType":"uint48","name":"withdrawTime","type":"uint48"}],"internalType":"struct IStakeManager.DepositInfo","name":"info","type":"tuple"}],"stateMutability":"view","type":"function"}]
'''

ENTRYPOINT_ADDRESS = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538"
PAYMASTER_ADDRESS = "0x541DA9c38a914B590538231b82C94a29B3bB95aF"

entrypoint = w3.eth.contract(address=ENTRYPOINT_ADDRESS, abi=json.loads(ENTRYPOINT_ABI))

try:
    deposit_info = entrypoint.functions.getDepositInfo(PAYMASTER_ADDRESS).call()
    print(f"=== Full Deposit Info ===")
    print(f"Paymaster: {PAYMASTER_ADDRESS}")
    print(f"Deposit: {deposit_info[0]} wei ({Web3.from_wei(deposit_info[0], 'ether')} S)")
    print(f"Staked: {deposit_info[1]}")
    print(f"Stake amount: {deposit_info[2]} wei ({Web3.from_wei(deposit_info[2], 'ether')} S)")
    print(f"Unstake delay: {deposit_info[3]} seconds")
    print(f"Withdraw time: {deposit_info[4]}")

    # Calculate total available
    total_available = deposit_info[0] + deposit_info[2]
    print(f"\nTotal available (deposit + stake): {total_available:,} wei")
    print(f"Total available: {Web3.from_wei(total_available, 'ether')} S")

except Exception as e:
    print(f"Error: {e}")
    print("Trying simpler balance check...")
    # Fallback to simple balance check
    balance = w3.eth.get_balance(PAYMASTER_ADDRESS)
    print(f"Paymaster native balance: {Web3.from_wei(balance, 'ether')} S")