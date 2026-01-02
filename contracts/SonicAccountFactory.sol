// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title SonicAccountFactory - FULL ERC-4337 COMPLIANT
 * @notice Factory for creating SonicAccount smart accounts with ERC-4337 validation
 */
contract SonicAccountFactory is Ownable {
    using ECDSA for bytes32;

    address public immutable sonicAccountImplementation;
    address public immutable entryPoint;

    event AccountCreated(address indexed owner, address indexed account, uint256 salt);
    event ImplementationUpdated(address indexed oldImplementation, address indexed newImplementation);
    event EntryPointUpdated(address indexed oldEntryPoint, address indexed newEntryPoint);

    constructor(address _implementation, address _entryPoint) {
        require(_implementation != address(0), "Factory: zero implementation");
        require(_entryPoint != address(0), "Factory: zero entryPoint");
        sonicAccountImplementation = _implementation;
        entryPoint = _entryPoint;
    }

    /**
     * @dev Get the CREATE2 address for a new account
     */
    function getAddress(address owner, uint256 salt) public view returns (address) {
        bytes memory initCode = _getInitCode(owner);
        bytes32 initCodeHash = keccak256(initCode);
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0xFF),
                address(this),
                bytes32(salt),
                initCodeHash
            )
        );
        return address(uint160(uint256(hash)));
    }

    /**
     * @dev Create a new account - called by EntryPoint during handleOps
     */
    function createAccount(address owner, uint256 salt) external returns (address) {
        require(msg.sender == entryPoint, "Factory: only EntryPoint");
        require(owner != address(0), "Factory: zero owner");

        bytes memory initCode = _getInitCode(owner);
        address account;

        assembly {
            account := create2(0, add(initCode, 0x20), mload(initCode), salt)
        }

        require(account != address(0), "Factory: CREATE2 failed");
        emit AccountCreated(owner, account, salt);

        return account;
    }

    /**
     * @dev Validate account creation - ERC-4337 EntryPoint calls this
     * This is called by EntryPoint's simulateValidation for new accounts
     */
    function validateAccountCreation(
        bytes calldata initCode,
        bytes32 userOpHash,
        bytes calldata signature
    ) external view returns (bool) {
        // Only EntryPoint can call this
        require(msg.sender == entryPoint, "Factory: only EntryPoint");

        // Parse initCode: must start with factory address
        require(initCode.length >= 20, "Factory: invalid initCode");

        // Check factory address matches
        address factory = address(bytes20(initCode[0:20]));
        require(factory == address(this), "Factory: wrong factory");

        // Parse function selector (bytes4 after factory address)
        require(initCode.length >= 24, "Factory: no function selector");
        bytes4 selector = bytes4(initCode[20:24]);

        // Must be createAccount function
        require(selector == this.createAccount.selector, "Factory: wrong function");

        // Parse parameters: createAccount(address owner, uint256 salt)
        require(initCode.length >= 88, "Factory: insufficient data"); // 20 + 4 + 64

        // Decode owner and salt
        (address owner, uint256 salt) = abi.decode(initCode[24:], (address, uint256));
        require(owner != address(0), "Factory: zero owner");

        // Check if account already exists
        address predicted = getAddress(owner, salt);
        if (predicted.code.length > 0) {
            return false; // Account already deployed
        }

        // Validate signature recovers to owner
        address recovered = userOpHash.recover(signature);
        return recovered == owner;
    }

    /**
     * @dev Get initCode for client to use
     */
    function getInitCode(address owner, uint256 salt) external view returns (bytes memory) {
        bytes memory createCalldata = abi.encodeWithSelector(
            this.createAccount.selector,
            owner,
            salt
        );

        // Format: factoryAddress + createCalldata
        return abi.encodePacked(address(this), createCalldata);
    }

    /**
     * @dev Check if account exists at predicted address
     */
    function accountExists(address owner, uint256 salt) external view returns (bool) {
        address predicted = getAddress(owner, salt);
        return predicted.code.length > 0;
    }

    /**
     * @dev Internal: Get init code for account creation (CREATE2)
     */
    function _getInitCode(address owner) internal view returns (bytes memory) {
        // Implementation uses ERC1967Proxy
        bytes memory initializeData = abi.encodeWithSignature("initialize(address)", owner);

        // Create proxy with implementation and initialize data
        return abi.encodePacked(
            type(ERC1967Proxy).creationCode,
            abi.encode(sonicAccountImplementation, initializeData)
        );
    }

    /**
     * @dev Get implementation address
     */
    function getImplementation() external view returns (address) {
        return sonicAccountImplementation;
    }

    /**
     * @dev Get entry point address
     */
    function getEntryPoint() external view returns (address) {
        return entryPoint;
    }

    /**
     * @dev Receive ETH (for factory operations)
     */
    receive() external payable {}
}