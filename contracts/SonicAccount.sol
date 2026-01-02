// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@account-abstraction/contracts/core/BaseAccount.sol";
import "@account-abstraction/contracts/interfaces/IEntryPoint.sol";
import "@account-abstraction/contracts/interfaces/UserOperation.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/proxy/utils/Initializable.sol";

contract SonicAccount is BaseAccount, Initializable {
    using ECDSA for bytes32;

    IEntryPoint private immutable _entryPoint;
    address public owner;

    event SonicAccountInitialized(address indexed owner, address indexed entryPoint);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(IEntryPoint entryPoint_) {
        require(address(entryPoint_) != address(0), "Sonic: zero EntryPoint");
        _entryPoint = entryPoint_;
        _disableInitializers();
    }

    /* ------------------------------------------------------------------
       INITIALIZATION
    ------------------------------------------------------------------ */

    function initialize(address owner_) external initializer {
        require(owner_ != address(0), "Sonic: zero owner");
        owner = owner_;
        emit SonicAccountInitialized(owner_, address(_entryPoint));
    }

    /* ------------------------------------------------------------------
       BASE ACCOUNT OVERRIDES
    ------------------------------------------------------------------ */

    function entryPoint() public view override returns (IEntryPoint) {
        return _entryPoint;
    }

    function _requireFromEntryPoint() internal view override {
        require(msg.sender == address(_entryPoint), "Sonic: not EntryPoint");
    }

    /* ------------------------------------------------------------------
       EXECUTION
    ------------------------------------------------------------------ */

    function execute(
        address dest,
        uint256 value,
        bytes calldata func
    ) external {
        _requireFromEntryPoint();
        (bool success, ) = dest.call{value: value}(func);
        require(success, "Sonic: call failed");
    }

    /* ------------------------------------------------------------------
       SIGNATURE VALIDATION (FIXED - OPTION A)
    ------------------------------------------------------------------ */

    function _validateSignature(
        UserOperation calldata userOp,
        bytes32 userOpHash
    ) internal view override returns (uint256 validationData) {
        // ✅ FIXED: No double-hashing! Users sign userOpHash directly
        address recovered = ECDSA.recover(userOpHash, userOp.signature);

        if (recovered != owner) {
            return SIG_VALIDATION_FAILED;
        }

        return 0;
    }

    /* ------------------------------------------------------------------
       USER OP VALIDATION (FIXED - NO PREFUND ON INVALID SIGNATURE)
    ------------------------------------------------------------------ */

    function validateUserOp(
        UserOperation calldata userOp,
        bytes32 userOpHash,
        uint256 missingAccountFunds
    )
        external
        override
        returns (uint256 validationData)
    {
        _requireFromEntryPoint();

        // ✅ Validate signature FIRST
        validationData = _validateSignature(userOp, userOpHash);

        // ✅ CRITICAL FIX: Return immediately if signature is invalid
        if (validationData != 0) {
            return validationData;
        }

        // ✅ Only send prefund if signature is valid
        if (missingAccountFunds > 0) {
            (bool sent, ) = address(_entryPoint).call{value: missingAccountFunds}("");
            sent; // ignore failure as per ERC-4337 requirement
        }

        return validationData;
    }

    /* ------------------------------------------------------------------
       OWNERSHIP MANAGEMENT
    ------------------------------------------------------------------ */

    function transferOwnership(address newOwner) external {
        require(msg.sender == owner, "Sonic: only owner");
        require(newOwner != address(0), "Sonic: zero address");

        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function renounceOwnership() external {
        require(msg.sender == owner, "Sonic: only owner");

        emit OwnershipTransferred(owner, address(0));
        owner = address(0);
    }

    /* ------------------------------------------------------------------
       BATCH OPERATIONS
    ------------------------------------------------------------------ */

    function executeBatch(
        address[] calldata dests,
        uint256[] calldata values,
        bytes[] calldata funcs
    ) external {
        _requireFromEntryPoint();

        require(dests.length == values.length, "Sonic: dests/values length mismatch");
        require(dests.length == funcs.length, "Sonic: dests/funcs length mismatch");
        require(dests.length > 0, "Sonic: empty batch");

        for (uint256 i = 0; i < dests.length; i++) {
            (bool success, ) = dests[i].call{value: values[i]}(funcs[i]);
            require(success, string(abi.encodePacked("Sonic: batch call failed at index ", _toString(i))));
        }
    }

    /* ------------------------------------------------------------------
       VIEW FUNCTIONS
    ------------------------------------------------------------------ */

    /**
     * ✅ FIXED: Added 'override' keyword to fix compilation error
     */
    function getNonce() public view override returns (uint256) {
        return _entryPoint.getNonce(address(this), 0);
    }

    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }

    /* ------------------------------------------------------------------
       INTERNAL HELPERS
    ------------------------------------------------------------------ */

    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) {
            return "0";
        }
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }

    /* ------------------------------------------------------------------
       RECEIVE
    ------------------------------------------------------------------ */

    receive() external payable {}
}