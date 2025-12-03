// contracts/CreatorRegistry.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract CreatorRegistry {
    struct CreatorProfile {
        string channelName;
        string username;
        string storjProfileUrl;
        string storjBannerUrl;
        string description;
        string contactEmail;
        string[] externalLinks;
        uint256 createdAt;
        uint256 updatedAt;
    }

    mapping(address => CreatorProfile) public creatorProfiles;
    mapping(string => address) public channelNameToAddress;
    mapping(string => address) public usernameToAddress;
    mapping(address => bool) public isCreator;

    event CreatorRegistered(
        address indexed creator,
        string channelName,
        string username,
        string storjProfileUrl,
        uint256 timestamp
    );

    event ProfileUpdated(
        address indexed creator,
        string storjProfileUrl,
        uint256 timestamp
    );

    // Main registration function - optimized for stack
    function registerCreator(
        string calldata channelName,
        string calldata username,
        string calldata storjProfileUrl,
        string calldata storjBannerUrl,
        string calldata description,
        string calldata contactEmail,
        string[] calldata externalLinks,
        bytes calldata signature
    ) external {
        // Validate basic requirements first
        _validateBasicRequirements(msg.sender, channelName, username, externalLinks.length);

        // Verify signature
        _verifyCreatorSignature(channelName, username, storjProfileUrl, signature);

        // Create profile
        _storeCreatorProfile(
            channelName,
            username,
            storjProfileUrl,
            storjBannerUrl,
            description,
            contactEmail,
            externalLinks
        );
    }

    function _validateBasicRequirements(
        address user,
        string calldata channelName,
        string calldata username,
        uint256 linksCount
    ) internal view {
        require(!isCreator[user], "Already registered as creator");
        require(channelNameToAddress[channelName] == address(0), "Channel name already taken");
        require(usernameToAddress[username] == address(0), "Username already taken");
        require(bytes(channelName).length >= 3 && bytes(channelName).length <= 50, "Channel name must be 3-50 chars");
        require(bytes(username).length >= 3 && bytes(username).length <= 30, "Username must be 3-30 chars");
        require(linksCount <= 5, "Maximum 5 external links allowed");
    }

    function _verifyCreatorSignature(
        string calldata channelName,
        string calldata username,
        string calldata storjProfileUrl,
        bytes calldata signature
    ) internal view {
        // Create message
        string memory message = _createRegistrationMessage(channelName, username, storjProfileUrl);

        // Create Ethereum signed message hash
        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked("\x19Ethereum Signed Message:\n", _uintToString(bytes(message).length), message)
        );

        // Recover signer
        address recovered = _recoverSigner(ethSignedMessageHash, signature);
        require(recovered == msg.sender, "Invalid signature");
    }

    function _createRegistrationMessage(
        string calldata channelName,
        string calldata username,
        string calldata storjProfileUrl
    ) internal view returns (string memory) {
        return string(abi.encodePacked(
            "Register Creator - ",
            channelName,
            " - ",
            username,
            " - ",
            storjProfileUrl,
            " - ",
            _addressToString(msg.sender)
        ));
    }

    function _storeCreatorProfile(
        string calldata channelName,
        string calldata username,
        string calldata storjProfileUrl,
        string calldata storjBannerUrl,
        string calldata description,
        string calldata contactEmail,
        string[] calldata externalLinks
    ) internal {
        creatorProfiles[msg.sender] = CreatorProfile({
            channelName: channelName,
            username: username,
            storjProfileUrl: storjProfileUrl,
            storjBannerUrl: storjBannerUrl,
            description: description,
            contactEmail: contactEmail,
            externalLinks: externalLinks,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });

        channelNameToAddress[channelName] = msg.sender;
        usernameToAddress[username] = msg.sender;
        isCreator[msg.sender] = true;

        emit CreatorRegistered(msg.sender, channelName, username, storjProfileUrl, block.timestamp);
    }

    // Update creator profile
    function updateCreatorProfile(
        string calldata storjProfileUrl,
        string calldata storjBannerUrl,
        string calldata description,
        string calldata contactEmail,
        string[] calldata externalLinks,
        bytes calldata signature
    ) external {
        require(isCreator[msg.sender], "Not registered as creator");
        require(externalLinks.length <= 5, "Maximum 5 external links allowed");

        // Verify update signature
        string memory message = string(abi.encodePacked(
            "Update Creator - ",
            storjProfileUrl,
            " - ",
            _addressToString(msg.sender)
        ));

        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked("\x19Ethereum Signed Message:\n", _uintToString(bytes(message).length), message)
        );

        address recovered = _recoverSigner(ethSignedMessageHash, signature);
        require(recovered == msg.sender, "Invalid signature");

        // Update profile
        creatorProfiles[msg.sender].storjProfileUrl = storjProfileUrl;
        creatorProfiles[msg.sender].storjBannerUrl = storjBannerUrl;
        creatorProfiles[msg.sender].description = description;
        creatorProfiles[msg.sender].contactEmail = contactEmail;
        creatorProfiles[msg.sender].externalLinks = externalLinks;
        creatorProfiles[msg.sender].updatedAt = block.timestamp;

        emit ProfileUpdated(msg.sender, storjProfileUrl, block.timestamp);
    }

    // View functions
    function isChannelNameAvailable(string calldata channelName) external view returns (bool) {
        return channelNameToAddress[channelName] == address(0);
    }

    function isUsernameAvailable(string calldata username) external view returns (bool) {
        return usernameToAddress[username] == address(0);
    }

    function getCreatorProfile(address creator) external view returns (CreatorProfile memory) {
        return creatorProfiles[creator];
    }

    function getCreatorByChannelName(string calldata channelName) external view returns (address) {
        return channelNameToAddress[channelName];
    }

    function getCreatorByUsername(string calldata username) external view returns (address) {
        return usernameToAddress[username];
    }

    // Internal helper functions
    function _recoverSigner(bytes32 ethSignedMessageHash, bytes memory signature) internal pure returns (address) {
        require(signature.length == 65, "Invalid signature length");

        bytes32 r;
        bytes32 s;
        uint8 v;

        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }

        if (v < 27) v += 27;
        require(v == 27 || v == 28, "Invalid signature v value");

        return ecrecover(ethSignedMessageHash, v, r, s);
    }

    function _uintToString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            buffer[--digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }
        return string(buffer);
    }

    function _addressToString(address addr) internal pure returns (string memory) {
        bytes20 value = bytes20(addr);
        bytes memory alphabet = "0123456789abcdef";
        bytes memory str = new bytes(42);
        str[0] = '0';
        str[1] = 'x';
        for (uint256 i = 0; i < 20; i++) {
            str[2+i*2] = alphabet[uint8(value[i] >> 4)];
            str[3+i*2] = alphabet[uint8(value[i] & 0x0f)];
        }
        return string(str);
    }
}