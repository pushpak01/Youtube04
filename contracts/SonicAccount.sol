// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@account-abstraction/contracts/core/BaseAccount.sol";
import "@account-abstraction/contracts/interfaces/IEntryPoint.sol";
import "@account-abstraction/contracts/interfaces/UserOperation.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/proxy/utils/Initializable.sol";

/**
 * @title SonicAccount
 * @dev ERC-4337 compatible smart account (implementation). Designed to be proxied (ERC1967Proxy).
 * The implementation expects the constructor to be passed the EntryPoint address.
 * The proxy should call initialize(owner) after deployment.
 */
contract SonicAccount is BaseAccount, Initializable {
    using ECDSA for bytes32;

    IEntryPoint private immutable _entryPoint;
    address public owner;

    event SonicAccountInitialized(address indexed owner, address indexed entryPoint);

    uint256 private constant _SIG_VALIDATION_FAILED = 1;

    constructor(IEntryPoint anEntryPoint) {
        require(address(anEntryPoint) != address(0), "Sonic: zero entryPoint");
        _entryPoint = anEntryPoint;
        _disableInitializers();
    }

    /**
     * @dev Initialize the proxy with owner address (callable only once for proxy).
     */
    function initialize(address _owner) external initializer {
        require(_owner != address(0), "Sonic: Invalid owner");
        owner = _owner;
        emit SonicAccountInitialized(_owner, address(_entryPoint));
    }

    /**
     * @dev Required by BaseAccount (EntryPoint accessor)
     */
    function entryPoint() public view override returns (IEntryPoint) {
        return _entryPoint;
    }

    /**
     * @dev Execute a transaction from the account (only EntryPoint)
     */
    function execute(address dest, uint256 value, bytes calldata func) external {
        _requireFromEntryPoint();
        (bool success, ) = dest.call{value: value}(func);
        require(success, "Sonic: Execution failed");
    }

    /**
     * @dev validateUserOp - called by EntryPoint during validation.
     * It recovers an ECDSA signature from userOpHash and requires it matches owner.
     */
    function validateUserOp(
        UserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 missingAccountFunds
    ) external override returns (uint256 validationData) {
        require(msg.sender == address(entryPoint()), "Sonic: Only EntryPoint");

        // Signature verify (owner must sign the userOpHash)
        address recovered = ECDSA.recover(userOpHash, userOp.signature);
        require(recovered == owner, "Sonic: Invalid signature");

        // If EntryPoint requests missing funds, transfer
        if (missingAccountFunds > 0) {
            (bool success, ) = payable(msg.sender).call{value: missingAccountFunds}("");
            (success); // ignore
        }

        return 0;
    }

    /**
     * Internal signature validation used by BaseAccount.
     */
    function _validateSignature(
        UserOperation calldata userOp,
        bytes32 userOpHash
    ) internal view override returns (uint256 validationData) {
        address recovered = ECDSA.recover(userOpHash, userOp.signature);
        if (recovered != owner) {
            return _SIG_VALIDATION_FAILED;
        }
        return 0;
    }

    function _requireFromEntryPoint() internal view override {
        require(msg.sender == address(entryPoint()), "Sonic: Not from EntryPoint");
    }

    receive() external payable {}
}
