// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title UserProfile - Sonic YouTube Profile Management Contract
 * @dev Manages user profiles with ERC-4337 support
 */
contract UserProfile is Ownable, ReentrancyGuard {
    // Struct to store user profile data
    struct Profile {
        string storjUrl;          // Storj URL for extended profile data
        string nickname;          // User's public nickname
        uint256 profilePictureId; // ID of profile picture (1-5)
        string bio;               // User bio
        uint256 createdAt;        // Profile creation timestamp
        uint256 updatedAt;        // Last update timestamp
        uint256 nicknameChanges;  // Number of nickname changes
        uint256 bioChanges;       // Number of bio changes
    }

    // Events
    event ProfileCreated(
        address indexed user,
        string storjUrl,
        string nickname,
        uint256 profilePictureId,
        uint256 timestamp
    );

    event NicknameUpdated(
        address indexed user,
        string oldNickname,
        string newNickname,
        uint256 timestamp
    );

    event BioUpdated(
        address indexed user,
        string newBio,
        uint256 timestamp
    );

    event ProfilePictureUpdated(
        address indexed user,
        uint256 oldPictureId,
        uint256 newPictureId,
        uint256 timestamp
    );

    // Constants
    uint256 public constant MAX_NICKNAME_CHANGES = 3;
    uint256 public constant MAX_BIO_CHANGES = 3;
    uint256 public constant MAX_NICKNAME_LENGTH = 20;
    uint256 public constant MIN_NICKNAME_LENGTH = 3;
    uint256 public constant MAX_BIO_LENGTH = 150;
    uint256 public constant MAX_PROFILE_PICTURES = 5;

    // Mappings
    mapping(address => Profile) public profiles;
    mapping(string => address) public nicknameToAddress;
    mapping(address => bool) public hasProfile;

    // Arrays
    address[] public allUsers;

    // Modifiers
    modifier onlyProfileOwner(address user) {
        require(msg.sender == user, "UserProfile: Not profile owner");
        _;
    }

    modifier profileExists(address user) {
        require(hasProfile[user], "UserProfile: Profile does not exist");
        _;
    }

    modifier profileNotExists(address user) {
        require(!hasProfile[user], "UserProfile: Profile already exists");
        _;
    }

    // Constructor
    constructor() Ownable() {
        // Initial setup
    }

    /**
     * @dev Create a new user profile
     * @param storjUrl Storj URL containing extended profile data
     * @param nickname User's public nickname
     * @param profilePictureId ID of profile picture (1-5)
     * @param bio User bio (optional)
     */
    function createProfile(
        string calldata storjUrl,
        string calldata nickname,
        uint256 profilePictureId,
        string calldata bio
    ) external nonReentrant profileNotExists(msg.sender) {
        _validateNickname(nickname);
        _validateProfilePictureId(profilePictureId);
        _validateBio(bio);
        require(bytes(storjUrl).length > 0, "UserProfile: Storj URL required");

        // Check if nickname is available
        require(nicknameToAddress[nickname] == address(0), "UserProfile: Nickname already taken");

        // Create profile
        Profile memory newProfile = Profile({
            storjUrl: storjUrl,
            nickname: nickname,
            profilePictureId: profilePictureId,
            bio: bio,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            nicknameChanges: 0,
            bioChanges: 0
        });

        profiles[msg.sender] = newProfile;
        hasProfile[msg.sender] = true;
        nicknameToAddress[nickname] = msg.sender;
        allUsers.push(msg.sender);

        emit ProfileCreated(
            msg.sender,
            storjUrl,
            nickname,
            profilePictureId,
            block.timestamp
        );
    }

    /**
     * @dev Update user nickname
     * @param newNickname New nickname
     */
    function updateNickname(string calldata newNickname)
        external
        nonReentrant
        profileExists(msg.sender)
        onlyProfileOwner(msg.sender)
    {
        Profile storage profile = profiles[msg.sender];

        require(profile.nicknameChanges < MAX_NICKNAME_CHANGES,
            "UserProfile: No nickname changes remaining");

        _validateNickname(newNickname);
        require(nicknameToAddress[newNickname] == address(0),
            "UserProfile: Nickname already taken");

        // Clear old nickname mapping
        delete nicknameToAddress[profile.nickname];

        string memory oldNickname = profile.nickname;
        profile.nickname = newNickname;
        profile.nicknameChanges++;
        profile.updatedAt = block.timestamp;

        // Set new nickname mapping
        nicknameToAddress[newNickname] = msg.sender;

        emit NicknameUpdated(
            msg.sender,
            oldNickname,
            newNickname,
            block.timestamp
        );
    }

    /**
     * @dev Update user bio
     * @param newBio New bio
     */
    function updateBio(string calldata newBio)
        external
        nonReentrant
        profileExists(msg.sender)
        onlyProfileOwner(msg.sender)
    {
        Profile storage profile = profiles[msg.sender];

        require(profile.bioChanges < MAX_BIO_CHANGES,
            "UserProfile: No bio changes remaining");

        _validateBio(newBio);

        profile.bio = newBio;
        profile.bioChanges++;
        profile.updatedAt = block.timestamp;

        emit BioUpdated(msg.sender, newBio, block.timestamp);
    }

    /**
     * @dev Update profile picture
     * @param newPictureId New profile picture ID (1-5)
     */
    function updateProfilePicture(uint256 newPictureId)
        external
        nonReentrant
        profileExists(msg.sender)
        onlyProfileOwner(msg.sender)
    {
        _validateProfilePictureId(newPictureId);

        Profile storage profile = profiles[msg.sender];
        uint256 oldPictureId = profile.profilePictureId;

        profile.profilePictureId = newPictureId;
        profile.updatedAt = block.timestamp;

        emit ProfilePictureUpdated(
            msg.sender,
            oldPictureId,
            newPictureId,
            block.timestamp
        );
    }

    /**
     * @dev Update Storj URL (owner only, for migration purposes)
     * @param user User address
     * @param newStorjUrl New Storj URL
     */
    function updateStorjUrl(address user, string calldata newStorjUrl)
        external
        onlyOwner
        profileExists(user)
    {
        require(bytes(newStorjUrl).length > 0, "UserProfile: Storj URL required");

        Profile storage profile = profiles[user];
        profile.storjUrl = newStorjUrl;
        profile.updatedAt = block.timestamp;
    }

    /**
     * @dev Check if nickname exists
     * @param nickname Nickname to check
     * @return bool True if nickname is taken
     */
    function nicknameExists(string calldata nickname) external view returns (bool) {
        return nicknameToAddress[nickname] != address(0);
    }

    /**
     * @dev Get profile by nickname
     * @param nickname Nickname to lookup
     * @return address User address
     */
    function getProfileByNickname(string calldata nickname) external view returns (address) {
        return nicknameToAddress[nickname];
    }

    /**
     * @dev Get nickname change count
     * @param user User address
     * @return uint256 Number of nickname changes
     */
    function getNicknameChangeCount(address user) external view returns (uint256) {
        return profiles[user].nicknameChanges;
    }

    /**
     * @dev Get bio change count
     * @param user User address
     * @return uint256 Number of bio changes
     */
    function getBioChangeCount(address user) external view returns (uint256) {
        return profiles[user].bioChanges;
    }

    /**
     * @dev Check if user has profile
     * @param user User address
     * @return bool True if user has profile
     */
    function hasUserProfile(address user) external view returns (bool) {
        return hasProfile[user];
    }

    /**
     * @dev Get total number of users
     * @return uint256 Total user count
     */
    function getTotalUsers() external view returns (uint256) {
        return allUsers.length;
    }

    /**
     * @dev Get all user addresses
     * @return address[] Array of all user addresses
     */
    function getAllUsers() external view returns (address[] memory) {
        return allUsers;
    }

    /**
     * @dev Get user profile
     * @param user User address
     * @return Profile User profile data
     */
    function getUserProfile(address user) external view returns (Profile memory) {
        return profiles[user];
    }

    /**
     * @dev Validate nickname
     * @param nickname Nickname to validate
     */
    function _validateNickname(string calldata nickname) internal pure {
        bytes memory nicknameBytes = bytes(nickname);
        require(nicknameBytes.length >= MIN_NICKNAME_LENGTH,
            "UserProfile: Nickname too short");
        require(nicknameBytes.length <= MAX_NICKNAME_LENGTH,
            "UserProfile: Nickname too long");

        // Check for valid characters
        for (uint256 i = 0; i < nicknameBytes.length; i++) {
            bytes1 char = nicknameBytes[i];
            require(
                (char >= 0x30 && char <= 0x39) || // 0-9
                (char >= 0x41 && char <= 0x5A) || // A-Z
                (char >= 0x61 && char <= 0x7A) || // a-z
                char == 0x5F || // _
                char == 0x2D || // -
                char == 0x2E,   // .
                "UserProfile: Invalid nickname character"
            );
        }

        // Check for reserved nicknames
        string memory lowerNickname = _toLower(nickname);
        require(
            !_isReservedNickname(lowerNickname),
            "UserProfile: Reserved nickname"
        );
    }

    /**
     * @dev Validate profile picture ID
     * @param pictureId Profile picture ID
     */
    function _validateProfilePictureId(uint256 pictureId) internal pure {
        require(pictureId >= 1 && pictureId <= MAX_PROFILE_PICTURES,
            "UserProfile: Invalid profile picture ID");
    }

    /**
     * @dev Validate bio
     * @param bio Bio to validate
     */
    function _validateBio(string calldata bio) internal pure {
        require(bytes(bio).length <= MAX_BIO_LENGTH,
            "UserProfile: Bio too long");
    }

    /**
     * @dev Check if nickname is reserved
     * @param nickname Nickname to check
     * @return bool True if reserved
     */
    function _isReservedNickname(string memory nickname) internal pure returns (bool) {
        string[6] memory reserved = [
            "admin",
            "system",
            "root",
            "owner",
            "moderator",
            "official"
        ];

        for (uint256 i = 0; i < reserved.length; i++) {
            if (keccak256(bytes(nickname)) == keccak256(bytes(reserved[i]))) {
                return true;
            }
        }
        return false;
    }

    /**
     * @dev Convert string to lowercase
     * @param str String to convert
     * @return string Lowercase string
     */
    function _toLower(string memory str) internal pure returns (string memory) {
        bytes memory bStr = bytes(str);
        bytes memory bLower = new bytes(bStr.length);

        for (uint256 i = 0; i < bStr.length; i++) {
            if (uint8(bStr[i]) >= 65 && uint8(bStr[i]) <= 90) {
                bLower[i] = bytes1(uint8(bStr[i]) + 32);
            } else {
                bLower[i] = bStr[i];
            }
        }
        return string(bLower);
    }

    /**
     * @dev Validate nickname format (public version for frontend)
     * @param nickname Nickname to validate
     * @return bool True if valid
     */
    function isValidNickname(string calldata nickname) external pure returns (bool) {
        bytes memory nicknameBytes = bytes(nickname);

        // Check length
        if (nicknameBytes.length < MIN_NICKNAME_LENGTH || nicknameBytes.length > MAX_NICKNAME_LENGTH) {
            return false;
        }

        // Check characters
        for (uint256 i = 0; i < nicknameBytes.length; i++) {
            bytes1 char = nicknameBytes[i];
            if (!(
                (char >= 0x30 && char <= 0x39) || // 0-9
                (char >= 0x41 && char <= 0x5A) || // A-Z
                (char >= 0x61 && char <= 0x7A) || // a-z
                char == 0x5F || // _
                char == 0x2D || // -
                char == 0x2E    // .
            )) {
                return false;
            }
        }

        // Check reserved names
        string memory lowerNickname = _toLower(nickname);
        if (_isReservedNickname(lowerNickname)) {
            return false;
        }

        return true;
    }

    /**
     * @dev Emergency recovery function (owner only)
     * @param user User address
     * @param storjUrl New Storj URL
     * @param nickname New nickname
     * @param pictureId New profile picture ID
     * @param bio New bio
     */
    function emergencyRecoverProfile(
        address user,
        string calldata storjUrl,
        string calldata nickname,
        uint256 pictureId,
        string calldata bio
    ) external onlyOwner {
        // Clear old nickname if exists
        if (hasProfile[user]) {
            string memory oldNickname = profiles[user].nickname;
            delete nicknameToAddress[oldNickname];
        }

        // Validate inputs
        _validateNickname(nickname);
        _validateProfilePictureId(pictureId);
        _validateBio(bio);
        require(bytes(storjUrl).length > 0, "UserProfile: Storj URL required");
        require(nicknameToAddress[nickname] == address(0), "UserProfile: Nickname already taken");

        // Create or update profile
        Profile memory recoveredProfile = Profile({
            storjUrl: storjUrl,
            nickname: nickname,
            profilePictureId: pictureId,
            bio: bio,
            createdAt: hasProfile[user] ? profiles[user].createdAt : block.timestamp,
            updatedAt: block.timestamp,
            nicknameChanges: 0,
            bioChanges: 0
        });

        profiles[user] = recoveredProfile;
        hasProfile[user] = true;
        nicknameToAddress[nickname] = user;

        // Add to allUsers if not already
        bool userExists = false;
        for (uint256 i = 0; i < allUsers.length; i++) {
            if (allUsers[i] == user) {
                userExists = true;
                break;
            }
        }
        if (!userExists) {
            allUsers.push(user);
        }

        emit ProfileCreated(
            user,
            storjUrl,
            nickname,
            pictureId,
            block.timestamp
        );
    }

    /**
     * @dev Withdraw any accidentally sent ETH (owner only)
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "UserProfile: No ETH to withdraw");

        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "UserProfile: Withdraw failed");
    }

    // Receive function to accept ETH (for future features)
    receive() external payable {}
}