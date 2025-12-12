// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/*
SonicPaymaster.sol

A simple, secure paymaster for Sonic ERC-4337:

  - Uses owner-signed permits per userOpHash with validUntil/validAfter window
  - Ensures the paymaster contract has enough native balance to cover maxCost
  - Provides deposit/withdraw functions
  - Implements validatePaymasterUserOp and postOp as required by EntryPoint

Usage (client/bundler):
  - Client requests a sponsor signature from the paymaster operator (off-chain):
      signature = sign( keccak256(abi.encodePacked(userOpHash, validUntil, validAfter, paymasterAddress)) )
  - Client puts into userOp.paymasterAndData:
      paymasterAddress (20 bytes) || abi.encode(validUntil:uint48, validAfter:uint48, signature: bytes)
  - Bundler sends userOp to EntryPoint; EntryPoint calls validatePaymasterUserOp on the paymaster
*/

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@account-abstraction/contracts/interfaces/IEntryPoint.sol";
import "@account-abstraction/contracts/interfaces/UserOperation.sol";
import "@account-abstraction/contracts/interfaces/IPaymaster.sol";

contract SonicPaymaster is IPaymaster, Ownable {
    using ECDSA for bytes32;

    IEntryPoint public immutable entryPoint;

    // Events
    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event PaymasterAuthorizedSignerChanged(address indexed oldSigner, address indexed newSigner);
    event PaymasterValidated(address indexed user, bytes32 userOpHash, uint256 maxCost);
    event PaymasterPostOp(address indexed user, bytes32 userOpHash, uint256 actualGasCost);

    // Off-chain signer authorized to sign sponsor permits (by default owner)
    address public authorizedSigner;

    // Constructor: set EntryPoint and initial authorized signer (owner)
    constructor(IEntryPoint _entryPoint, address _authorizedSigner) {
        require(address(_entryPoint) != address(0), "Paymaster: zero entryPoint");
        entryPoint = _entryPoint;
        authorizedSigner = _authorizedSigner == address(0) ? owner() : _authorizedSigner;
    }

    // Allow owner to change authorized signer
    function setAuthorizedSigner(address newSigner) external onlyOwner {
        address old = authorizedSigner;
        authorizedSigner = newSigner;
        emit PaymasterAuthorizedSignerChanged(old, newSigner);
    }

    // Deposits: allow anyone to deposit native ETH (S token) to fund the paymaster
    receive() external payable {
        emit Deposited(msg.sender, msg.value);
    }

    function deposit() external payable {
        require(msg.value > 0, "Paymaster: zero deposit");
        emit Deposited(msg.sender, msg.value);
    }

    // Owner withdraw
    function withdrawTo(address payable target, uint256 amount) external onlyOwner {
        require(address(this).balance >= amount, "Paymaster: insufficient balance");
        (bool ok, ) = target.call{value: amount}("");
        require(ok, "Paymaster: withdraw failed");
        emit Withdrawn(target, amount);
    }

    // Helper: decode paymasterAndData format
    // Expected format: abi.encodePacked(paymasterAddress(20 bytes), validUntil(uint48), validAfter(uint48), signature(bytes))
    // For robustness we accept paymasterAndData that contains:
    // [20 bytes paymaster addr][encoded(validUntil:uint48, validAfter:uint48, signature length + signature bytes)]
    // To simplify the client implementation, client should append encoded(validUntil, validAfter, signature)
    // after the 20-byte paymaster address.
    function _decodePaymasterAndData(bytes calldata paymasterAndData)
        internal
        pure
        returns (uint256 validUntil, uint256 validAfter, bytes memory signature)
    {
        // paymasterAndData must be at least 20 bytes (address) + 1 (some payload)
        require(paymasterAndData.length > 20, "Paymaster: paymasterAndData too short");

        // skip 20 bytes of address
        bytes calldata payload = paymasterAndData[20:];

        // payload expected to be abi.encode(validUntil:uint48, validAfter:uint48, signature:bytes)
        // decode using abi.decode
        (validUntil, validAfter, signature) = abi.decode(payload, (uint256, uint256, bytes));
    }

    /**
     * validatePaymasterUserOp
     * Called by EntryPoint. Must revert if the userOp is not accepted by this paymaster.
     *
     * It returns:
     *   1) context: arbitrary bytes passed to postOp
     *   2) validationData: uint256 for timed validation; we pack validUntil and validAfter
     */
    function validatePaymasterUserOp(
        UserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 maxCost
    ) external override returns (bytes memory context, uint256 validationData) {
        require(msg.sender == address(entryPoint), "Paymaster: only EntryPoint");

        // paymasterAndData must be present and start with this contract address (entrypoint already routed)
        bytes calldata paymasterAndData = userOp.paymasterAndData;
        require(paymasterAndData.length >= 20, "Paymaster: paymasterAndData missing");

        // decode payload
        (uint256 validUntil, uint256 validAfter, bytes memory signature) = _decodePaymasterAndData(paymasterAndData);

        // Check time window (block timestamp in seconds)
        uint256 ts = block.timestamp;
        require(ts <= validUntil, "Paymaster: permit expired");
        require(ts >= validAfter, "Paymaster: permit not yet valid");

        // Verify signature:
        // message = keccak256(abi.encodePacked(userOpHash, validUntil, validAfter, address(this)))
        bytes32 msgHash = keccak256(abi.encodePacked(userOpHash, validUntil, validAfter, address(this)));
        address recovered = msgHash.toEthSignedMessageHash().recover(signature);

        require(recovered == authorizedSigner || recovered == owner(), "Paymaster: invalid signature");

        // Ensure this paymaster has enough balance to cover maxCost
        require(address(this).balance >= maxCost, "Paymaster: insufficient funds");

        // Context: we encode the user sender and userOpHash so postOp can refund or log
        context = abi.encode(userOp.sender, userOpHash);

        // Pack validationData: (validUntil << 160) | validAfter (common pattern)
        // We place validUntil in higher bits, validAfter in lower bits (both fit in 96 bits each)
        // Use the same packing pattern the EntryPoint expects for paymaster time validation
        // but to be compatible we will use: (validUntil << 160) | validAfter
        validationData = (validUntil << 160) | validAfter;

        emit PaymasterValidated(userOp.sender, userOpHash, maxCost);
        return (context, validationData);
    }

    /**
     * postOp
     * Called by EntryPoint after handleOps, must pay for actual costs or clean up context.
     * We accept the actualGasCost and do nothing (funds already in this contract).
     */
    function postOp(
        PostOpMode mode,
        bytes calldata context,
        uint256 actualGasCost
    ) external override {
        require(msg.sender == address(entryPoint), "Paymaster: only EntryPoint");

        // decode context
        (address user, bytes32 userOpHash) = abi.decode(context, (address, bytes32));

        // For now, nothing special required. Paymaster is pre-funded and EntryPoint will use its deposit.
        emit PaymasterPostOp(user, userOpHash, actualGasCost);

        // If you wanted to reimburse an external sponsor, or log detailed usage, do it here.
        // The EntryPoint handles actual transfer from paymaster deposit to miner.
    }

    /* ========= Admin helpers ========= */

    // Owner can deposit directly by sending ETH to contract or calling deposit()

    // Owner can withdraw any excess funds
    function ownerWithdraw(address payable to, uint256 amount) external onlyOwner {
        require(address(this).balance >= amount, "Paymaster: insufficient balance");
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "Paymaster: withdraw failed");
        emit Withdrawn(to, amount);
    }

    // Return contract balance
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
