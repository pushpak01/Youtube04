// GasRelay.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IUserProfile {
    function adminCreateProfile(
        address user,
        string calldata storjUrl,
        string calldata nickname,
        uint256 profilePictureId,
        string calldata bio
    ) external;
}

contract GasRelay {
    address public owner;
    IUserProfile public userProfile;

    // Track used nonces to prevent replay attacks
    mapping(address => mapping(uint256 => bool)) public usedNonces;

    event ProfileRelayed(address indexed user, uint256 nonce, uint256 timestamp);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(address _userProfileAddress) {
        owner = msg.sender;
        userProfile = IUserProfile(_userProfileAddress);
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    // Gasless profile creation - user signs, relay executes (uses S tokens for gas)
    function relayCreateProfile(
        address user,
        string calldata storjUrl,
        string calldata nickname,
        uint256 profilePictureId,
        string calldata bio,
        uint256 nonce,
        bytes calldata signature
    ) external {
        // Prevent replay attacks
        require(!usedNonces[user][nonce], "Nonce already used");
        usedNonces[user][nonce] = true;

        // Verify the user signed this request
        bytes32 messageHash = getMessageHash(
            user,
            storjUrl,
            nickname,
            profilePictureId,
            bio,
            nonce
        );
        bytes32 ethSignedMessageHash = getEthSignedMessageHash(messageHash);

        require(recoverSigner(ethSignedMessageHash, signature) == user, "Invalid signature");

        // Call the profile contract - gas paid by relay owner in S tokens
        userProfile.adminCreateProfile(user, storjUrl, nickname, profilePictureId, bio);

        emit ProfileRelayed(user, nonce, block.timestamp);
    }

    // Get the message hash that user should sign
    function getMessageHash(
        address user,
        string calldata storjUrl,
        string calldata nickname,
        uint256 profilePictureId,
        string calldata bio,
        uint256 nonce
    ) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(
            user,
            storjUrl,
            nickname,
            profilePictureId,
            bio,
            nonce
        ));
    }

    // Sonic signed message hash (same format as Ethereum)
    function getEthSignedMessageHash(bytes32 messageHash) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(
            "\x19Ethereum Signed Message:\n32",
            messageHash
        ));
    }

    // Recover signer from signature (works with Sonic blockchain)
    function recoverSigner(bytes32 ethSignedMessageHash, bytes memory signature)
        public pure returns (address)
    {
        (bytes32 r, bytes32 s, uint8 v) = splitSignature(signature);
        return ecrecover(ethSignedMessageHash, v, r, s);
    }

    // Split signature into r, s, v
    function splitSignature(bytes memory sig)
        public pure returns (bytes32 r, bytes32 s, uint8 v)
    {
        require(sig.length == 65, "Invalid signature length");

        assembly {
            r := mload(add(sig, 32))
            s := mload(add(sig, 64))
            v := byte(0, mload(add(sig, 96)))
        }

        if (v < 27) {
            v += 27;
        }
    }

    // Admin functions
    function setUserProfileAddress(address _userProfileAddress) external onlyOwner {
        userProfile = IUserProfile(_userProfileAddress);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "New owner cannot be zero address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    // Emergency: Withdraw any accidentally sent native S tokens
    function withdraw() external onlyOwner {
        payable(owner).transfer(address(this).balance);
    }

    // Accept native S tokens to pay for gas
    receive() external payable {}
}