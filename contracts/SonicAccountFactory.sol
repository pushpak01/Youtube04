// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/**
 * @title SonicAccountFactory
 * @dev Deterministic factory that deploys ERC1967 proxies pointing to a SonicAccount implementation.
 * It uses CREATE2 and finalSalt = keccak256(abi.encodePacked(owner, salt)) so addresses are deterministic.
 */
contract SonicAccountFactory is Ownable {
    address public sonicAccountImplementation;
    address public entryPoint;

    event SonicAccountCreated(address indexed owner, address indexed account, address indexed entryPoint);

    constructor(address _implementation, address _entryPoint) {
        require(_implementation != address(0), "Factory: zero implementation");
        require(_entryPoint != address(0), "Factory: zero entryPoint");
        sonicAccountImplementation = _implementation;
        entryPoint = _entryPoint;
    }

    /**
     * @dev Compute the proxy initCode (creation code) used by CREATE2:
     * initCode = abi.encodePacked(type(ERC1967Proxy).creationCode, abi.encode(implementation, initData))
     */
    function _getProxyInitCode(address implementation, address ownerAddr) internal pure returns (bytes memory) {
        // initData will be: abi.encodeWithSignature("initialize(address)", ownerAddr)
        bytes memory initData = abi.encodeWithSignature("initialize(address)", ownerAddr);
        return abi.encodePacked(type(ERC1967Proxy).creationCode, abi.encode(implementation, initData));
    }

    /**
     * @dev Predict account address for given owner and salt (uint256).
     * finalSalt = keccak256(abi.encodePacked(owner, salt))
     */
    function getAddress(address ownerAddr, uint256 salt) public view returns (address) {
        bytes memory initCode = _getProxyInitCode(sonicAccountImplementation, ownerAddr);
        bytes32 initCodeHash = keccak256(initCode);

        bytes32 finalSalt = keccak256(abi.encodePacked(ownerAddr, salt));
        bytes32 raw = keccak256(abi.encodePacked(bytes1(0xff), address(this), finalSalt, initCodeHash));
        return address(uint160(uint256(raw)));
    }

    // Overloaded helper (if you used a saltless factory previously)
    function getAddress(address ownerAddr) public view returns (address) {
        return getAddress(ownerAddr, 0);
    }

    /**
     * @dev Create a new Sonic account for ownerAddr with salt (uint256).
     * Anyone can call this to deploy; no restriction. Returns the deployed account address.
     */
    function createAccount(address ownerAddr, uint256 salt) external returns (address account) {
        bytes memory initCode = _getProxyInitCode(sonicAccountImplementation, ownerAddr);
        bytes32 finalSalt = keccak256(abi.encodePacked(ownerAddr, salt));

        address addr;
        assembly {
            addr := create2(0, add(initCode, 0x20), mload(initCode), finalSalt)
        }
        require(addr != address(0), "Factory: create2 failed");

        emit SonicAccountCreated(ownerAddr, addr, entryPoint);
        return addr;
    }

    /**
     * @dev Quick existence check
     */
    function accountExists(address ownerAddr, uint256 salt) external view returns (bool) {
        address predicted = getAddress(ownerAddr, salt);
        return predicted.code.length > 0;
    }

    /**
     * @dev Return keccak256 hash of the proxy init code for debug
     */
    function sonicAccountBytecodeHash(address ownerAddr) external view returns (bytes32) {
        bytes memory initCode = _getProxyInitCode(sonicAccountImplementation, ownerAddr);
        return keccak256(initCode);
    }

    /**
     * @dev Owner can update implementation (for upgrades)
     */
    function setImplementation(address newImpl) external onlyOwner {
        require(newImpl != address(0), "Factory: zero");
        sonicAccountImplementation = newImpl;
    }

    function setEntryPoint(address newEP) external onlyOwner {
        require(newEP != address(0), "Factory: zero");
        entryPoint = newEP;
    }
}
