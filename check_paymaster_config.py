# check_paymaster_config.py
from web3 import Web3

w3 = Web3(Web3.HTTPProvider("https://rpc.testnet.soniclabs.com"))

# Paymaster address from your config
PAYMASTER_ADDRESS = "0x541DA9c38a914B590538231b82C94a29B3bB95aF"

# Try to read the entryPoint public variable
# ABI for reading public variables
ABI = [
    {
        "inputs": [],
        "name": "entryPoint",
        "outputs": [{"internalType": "contract IEntryPoint", "name": "", "type": "address"}],
        "stateMutability": "view",
        "type": "function"
    }
]

try:
    paymaster = w3.eth.contract(address=PAYMASTER_ADDRESS, abi=ABI)
    entry_point_address = paymaster.functions.entryPoint().call()
    print(f"✅ Paymaster uses EntryPoint: {entry_point_address}")
except:
    print("❌ Could not read entryPoint() from Paymaster")
    print(f"Based on logs, it should be: 0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538")