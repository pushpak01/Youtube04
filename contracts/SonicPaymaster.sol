// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@account-abstraction/contracts/interfaces/IEntryPoint.sol";
import "@account-abstraction/contracts/interfaces/IPaymaster.sol";
import "@account-abstraction/contracts/interfaces/UserOperation.sol";
import "@account-abstraction/contracts/interfaces/IStakeManager.sol";

/**
 * @title SonicPaymaster - OPTIMIZED VERSION
 * @notice Gas sponsor for Sonic ERC-4337 smart accounts
 */
contract SonicPaymaster is IPaymaster {
    event GasSponsored(address indexed sender, uint256 gasCost);
    event DepositAdded(uint256 amount);
    event DepositWithdrawn(address to, uint256 amount);
    event StakeDeposited(uint256 amount, uint32 unstakeDelay);
    event StakeUnlocked(uint48 unlockTime);
    event StakeWithdrawn(address to, uint256 amount);
    event TrustedFactoryUpdated(address indexed factory);

    IEntryPoint public immutable entryPoint;
    address public trustedFactory;
    address public owner;

    constructor(IEntryPoint _entryPoint, address _trustedFactory) {
        require(address(_entryPoint) != address(0), "Paymaster: zero EntryPoint");
        require(_trustedFactory != address(0), "Paymaster: zero factory");

        entryPoint = _entryPoint;
        trustedFactory = _trustedFactory;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Paymaster: not owner");
        _;
    }

    modifier onlyEntryPoint() {
        require(msg.sender == address(entryPoint), "Paymaster: not EntryPoint");
        _;
    }

    /* ------------------------------------------------------------------
       IPAYMASTER INTERFACE (Optimized - removed warnings)
    ------------------------------------------------------------------ */

    /**
     * @notice Validate a user operation
     */
    function validatePaymasterUserOp(
        UserOperation calldata userOp,
        bytes32, // userOpHash (unused but required by interface)
        uint256 maxCost
    )
        external
        view // Changed from pure to view (can read storage)
        override
        onlyEntryPoint
        returns (bytes memory context, uint256 validationData)
    {
        // Validate maxCost
        uint256 availableBalance = entryPoint.balanceOf(address(this));
        require(maxCost <= availableBalance, "Paymaster: insufficient deposit");

        // Check if this is a new account creation
        if (userOp.initCode.length > 0) {
            require(userOp.initCode.length >= 20, "Paymaster: invalid initCode");

            // Extract factory address safely
            bytes memory factoryBytes = new bytes(20);
            for (uint i = 0; i < 20; i++) {
                factoryBytes[i] = userOp.initCode[i];
            }
            address factory = address(bytes20(factoryBytes));

            require(factory == trustedFactory, "Paymaster: untrusted factory");
        } else {
            require(userOp.sender.code.length > 0, "Paymaster: sender not contract");
        }

        return ("", 0);
    }

    /**
     * @notice Post-operation handler
     */
    function postOp(
        PostOpMode mode,
        bytes calldata, // context (unused)
        uint256 actualGasCost
    )
        external
        override
        onlyEntryPoint
    {
        emit GasSponsored(msg.sender, actualGasCost);

        // You could add mode-specific logic here
        // if (mode == PostOpMode.opReverted) { ... }
    }

    /* ------------------------------------------------------------------
       DEPOSIT MANAGEMENT
    ------------------------------------------------------------------ */

    function deposit() public payable onlyOwner {
        require(msg.value > 0, "Paymaster: zero deposit");
        entryPoint.depositTo{value: msg.value}(address(this));
        emit DepositAdded(msg.value);
    }

    function withdrawTo(address payable withdrawAddress, uint256 amount) public onlyOwner {
        require(withdrawAddress != address(0), "Paymaster: zero address");
        require(amount > 0, "Paymaster: zero amount");

        entryPoint.withdrawTo(withdrawAddress, amount);
        emit DepositWithdrawn(withdrawAddress, amount);
    }

    function getDeposit() public view returns (uint256) {
        return entryPoint.balanceOf(address(this));
    }

    /* ------------------------------------------------------------------
       STAKE MANAGEMENT
    ------------------------------------------------------------------ */

    function addStake(uint32 unstakeDelaySeconds) external payable onlyOwner {
        require(msg.value > 0, "Paymaster: zero stake");
        require(unstakeDelaySeconds >= 86400, "Paymaster: delay too short");

        entryPoint.addStake{value: msg.value}(unstakeDelaySeconds);
        emit StakeDeposited(msg.value, unstakeDelaySeconds);
    }

    function unlockStake() external onlyOwner {
        entryPoint.unlockStake();

        IStakeManager.DepositInfo memory info = entryPoint.getDepositInfo(address(this));
        emit StakeUnlocked(info.withdrawTime);
    }

    function withdrawStake(address payable withdrawAddress) external onlyOwner {
        require(withdrawAddress != address(0), "Paymaster: zero address");

        uint256 stakeBalance = entryPoint.balanceOf(address(this));
        entryPoint.withdrawStake(withdrawAddress);
        emit StakeWithdrawn(withdrawAddress, stakeBalance);
    }

    function getStakeInfo() external view returns (
        uint256 stake,
        uint32 unstakeDelaySec,
        uint48 withdrawTime
    ) {
        IStakeManager.DepositInfo memory info = entryPoint.getDepositInfo(address(this));
        stake = info.deposit;
        unstakeDelaySec = info.unstakeDelaySec;
        withdrawTime = info.withdrawTime;
    }

    /* ------------------------------------------------------------------
       OWNER FUNCTIONS
    ------------------------------------------------------------------ */

    function setTrustedFactory(address _factory) external onlyOwner {
        require(_factory != address(0), "Paymaster: zero factory");
        trustedFactory = _factory;
        emit TrustedFactoryUpdated(_factory);
    }

    function transferOwnership(address _owner) external onlyOwner {
        require(_owner != address(0), "Paymaster: zero address");
        owner = _owner;
    }

    function renounceOwnership() external onlyOwner {
        owner = address(0);
    }

    /* ------------------------------------------------------------------
       EMERGENCY FUNCTIONS
    ------------------------------------------------------------------ */

    function emergencyWithdraw(address payable to) external onlyOwner {
        require(to != address(0), "Paymaster: zero address");

        uint256 balance = address(this).balance;
        uint256 depositBalance = getDeposit();

        if (depositBalance > 0) {
            entryPoint.withdrawTo(to, depositBalance);
        }

        if (balance > 0) {
            (bool success, ) = to.call{value: balance}("");
            require(success, "Paymaster: transfer failed");
        }
    }

    receive() external payable {}
}