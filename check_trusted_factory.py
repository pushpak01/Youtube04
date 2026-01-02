# check_trusted_factory.py
from web3 import Web3

w3 = Web3(Web3.HTTPProvider("https://rpc.testnet.soniclabs.com"))

PAYMASTER_ADDRESS = "0x541DA9c38a914B590538231b82C94a29B3bB95aF"

# ABI to read trustedFactory and owner
ABI = '''
[
    {
        "inputs": [],
        "name": "trustedFactory",
        "outputs": [{"internalType": "address", "name": "", "type": "address"}],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "owner",
        "outputs": [{"internalType": "address", "name": "", "type": "address"}],
        "stateMutability": "view",
        "type": "function"
    }
]
'''

paymaster = w3.eth.contract(address=PAYMASTER_ADDRESS, abi=ABI)

try:
    current_factory = paymaster.functions.trustedFactory().call()
    owner = paymaster.functions.owner().call()

    print(f"=== Paymaster Configuration ===")
    print(f"Owner: {owner}")
    print(f"Current trusted factory: {current_factory}")
    print(f"Expected factory (from your config): 0xB57b26dF27834372C5332Ddb22003B0e14e4898e")

    if current_factory.lower() != "0xb57b26df27834372c5332ddb22003b0e14e4898e":
        print(f"\n❌ MISMATCH! The Paymaster doesn't trust your factory.")
        print(f"Paymaster expects: {current_factory}")
        print(f"You're using: 0xB57b26dF27834372C5332Ddb22003B0e14e4898e")
    else:
        print(f"\n✅ Factory matches! There might be another issue.")

except Exception as e:
    print(f"Error reading from Paymaster: {e}")