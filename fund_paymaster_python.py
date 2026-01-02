# fund_paymaster_python.py - FIXED VERSION
import os
from web3 import Web3
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
load_dotenv('.env.local')

# Configuration
PRIVATE_KEY = os.getenv('DEPLOYER_PRIVATE_KEY')
if not PRIVATE_KEY:
    raise ValueError("DEPLOYER_PRIVATE_KEY not found in environment variables")

# Remove any quotes and "0x" prefix if present twice
PRIVATE_KEY = PRIVATE_KEY.strip().strip('"').strip("'")
if PRIVATE_KEY.startswith('0x') and PRIVATE_KEY.startswith('0x0x'):
    PRIVATE_KEY = PRIVATE_KEY[2:]  # Remove duplicate "0x"

# Sonic Testnet configuration
RPC_URL = "https://rpc.testnet.soniclabs.com"
ENTRYPOINT_ADDRESS = "0xD8d429fe93230Ac840C1eE3ddE76F15C6A265538"
PAYMASTER_ADDRESS = "0x4cB6240Ad258cA0cD443744C2232C98a5834CB3a"
DEPOSIT_AMOUNT = Web3.to_wei(5, 'ether')  # 0.1 S tokens

# Initialize Web3
w3 = Web3(Web3.HTTPProvider(RPC_URL))
print(f"Connected to Sonic Testnet: {w3.is_connected()}")

# Get account from private key
account = w3.eth.account.from_key(PRIVATE_KEY)
print(f"Using account: {account.address}")

# Check balance first
balance = w3.eth.get_balance(account.address)
print(f"Account balance: {Web3.from_wei(balance, 'ether')} S")
print(f"Deposit amount: {Web3.from_wei(DEPOSIT_AMOUNT, 'ether')} S")

if balance < DEPOSIT_AMOUNT + Web3.to_wei(5, 'ether'):  # + buffer for gas
    print("ERROR: Insufficient balance for deposit + gas fees")
    print("Visit the Sonic faucet: https://testnet.soniclabs.com/account")
    exit(1)

# EntryPoint ABI (only the depositTo function we need)
ENTRYPOINT_ABI = '[{"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"depositTo","outputs":[],"stateMutability":"payable","type":"function"}]'

# Create contract instance
entrypoint = w3.eth.contract(
    address=ENTRYPOINT_ADDRESS,
    abi=ENTRYPOINT_ABI
)

# Get current gas price and nonce
gas_price = w3.eth.gas_price
nonce = w3.eth.get_transaction_count(account.address)
print(f"Gas price: {Web3.from_wei(gas_price, 'gwei'):.2f} gwei")
print(f"Nonce: {nonce}")

# Build transaction
transaction = entrypoint.functions.depositTo(PAYMASTER_ADDRESS).build_transaction({
    'from': account.address,
    'value': DEPOSIT_AMOUNT,
    'gas': 100000,  # Gas limit
    'gasPrice': gas_price,
    'nonce': nonce,
    'chainId': 14601  # Sonic Testnet chain ID
})

print("Signing transaction...")
# Sign transaction - FIX: Use snake_case for web3.py v6+
signed_txn = w3.eth.account.sign_transaction(transaction, PRIVATE_KEY)
print(f"Transaction signed. Sending...")

# Send transaction - FIX: Use raw_transaction (snake_case)
tx_hash = w3.eth.send_raw_transaction(signed_txn.raw_transaction)  # FIXED HERE

print(f"✅ Transaction sent! Hash: {tx_hash.hex()}")
print(f"🔗 View on explorer: https://testnet.sonicscan.org/tx/{tx_hash.hex()}")

# Wait for confirmation (optional)
print("⏳ Waiting for confirmation...")
try:
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=120, poll_latency=2)
    print(f"✅ Transaction confirmed in block: {receipt.blockNumber}")
    print(f"✅ Gas used: {receipt.gasUsed}")

    # Verify the deposit
    print("\n🔍 Verifying deposit...")
    BALANCE_ABI = '[{"constant":true,"inputs":[{"name":"account","type":"address"}],"name":"balanceOf","outputs":[{"name":"","type":"uint256"}],"type":"function"}]'
    entrypoint_balance = w3.eth.contract(address=ENTRYPOINT_ADDRESS, abi=BALANCE_ABI)
    paymaster_balance = entrypoint_balance.functions.balanceOf(PAYMASTER_ADDRESS).call()
    print(f"✅ Paymaster deposit balance: {Web3.from_wei(paymaster_balance, 'ether')} S")

except Exception as e:
    print(f"⚠️ Could not get receipt (transaction may still succeed): {e}")
    print(f"Check later: https://testnet.sonicscan.org/address/{PAYMASTER_ADDRESS}")