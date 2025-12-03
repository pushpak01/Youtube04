// UserProfile.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract UserProfile {
    struct Profile {
        string storjProfileUrl;
        uint256 createdAt;
        uint256 nonce;
        uint256 nicknameChangeCount;
        string currentNickname;
        uint256 profilePictureId;
        string bio;
        uint256 bioChangeCount;
        uint256 lastBioChange;
    }

    mapping(address => Profile) public profiles;
    mapping(string => address) public nicknameToAddress;
    mapping(address => string[]) public nicknameHistory;
    mapping(address => bool) public profileExists;

    uint256 public constant MAX_PROFILE_PICTURES = 5;
    uint256 public constant MAX_NICKNAME_CHANGES = 3;
    uint256 public constant MAX_BIO_CHANGES = 3;
    uint256 public constant MAX_BIO_CHARACTERS = 150;
    uint256 public constant MIN_BIO_CHANGE_INTERVAL = 1 days;

    address public owner;
    address public gasRelay;

    event ProfileCreated(address indexed user, string storjUrl, uint256 profilePictureId, string nickname, uint256 timestamp);
    event NicknameChanged(address indexed user, string oldNickname, string newNickname, uint256 changeCount);
    event ProfileUpdated(address indexed user, string newStorjUrl);
    event BioUpdated(address indexed user, string newBio, uint256 changeCount);
    event GasRelayUpdated(address indexed oldRelay, address indexed newRelay);

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    modifier onlyOwnerOrRelay() {
        require(msg.sender == owner || msg.sender == gasRelay, "Not authorized");
        _;
    }

    // Set gas relay address
    function setGasRelay(address _gasRelay) external onlyOwner {
        require(_gasRelay != address(0), "Gas relay cannot be zero address");
        emit GasRelayUpdated(gasRelay, _gasRelay);
        gasRelay = _gasRelay;
    }

    // Main function for users to create their own profile (pay gas in S tokens)
    function createProfile(
        string calldata storjUrl,
        string calldata nickname,
        uint256 profilePictureId,
        string calldata bio
    ) external {
        require(!profileExists[msg.sender], "One wallet can only have one profile");
        require(nicknameToAddress[nickname] == address(0), "Nickname taken");
        require(profilePictureId >= 1 && profilePictureId <= MAX_PROFILE_PICTURES, "Invalid profile picture ID");
        require(bytes(nickname).length >= 3 && bytes(nickname).length <= 20, "Nickname must be 3-20 characters");
        require(bytes(bio).length <= MAX_BIO_CHARACTERS, "Bio must be 150 characters or less");

        profiles[msg.sender] = Profile({
            storjProfileUrl: storjUrl,
            createdAt: block.timestamp,
            nonce: 0,
            nicknameChangeCount: 0,
            currentNickname: nickname,
            profilePictureId: profilePictureId,
            bio: bio,
            bioChangeCount: 0,
            lastBioChange: block.timestamp
        });

        profileExists[msg.sender] = true;
        nicknameToAddress[nickname] = msg.sender;
        nicknameHistory[msg.sender].push(nickname);

        emit ProfileCreated(msg.sender, storjUrl, profilePictureId, nickname, block.timestamp);
    }

    // Gasless profile creation via relay (owner or relay pays gas in S tokens)
    function adminCreateProfile(
        address user,
        string calldata storjUrl,
        string calldata nickname,
        uint256 profilePictureId,
        string calldata bio
    ) external onlyOwnerOrRelay {
        require(!profileExists[user], "One wallet can only have one profile");
        require(nicknameToAddress[nickname] == address(0), "Nickname taken");
        require(profilePictureId >= 1 && profilePictureId <= MAX_PROFILE_PICTURES, "Invalid profile picture ID");
        require(bytes(nickname).length >= 3 && bytes(nickname).length <= 20, "Nickname must be 3-20 characters");
        require(bytes(bio).length <= MAX_BIO_CHARACTERS, "Bio must be 150 characters or less");

        profiles[user] = Profile({
            storjProfileUrl: storjUrl,
            createdAt: block.timestamp,
            nonce: 0,
            nicknameChangeCount: 0,
            currentNickname: nickname,
            profilePictureId: profilePictureId,
            bio: bio,
            bioChangeCount: 0,
            lastBioChange: block.timestamp
        });

        profileExists[user] = true;
        nicknameToAddress[nickname] = user;
        nicknameHistory[user].push(nickname);

        emit ProfileCreated(user, storjUrl, profilePictureId, nickname, block.timestamp);
    }

    // Update bio with 150 characters limit and 3 change limit
    function updateBio(string calldata newBio) external {
        require(profileExists[msg.sender], "Profile does not exist");

        Profile storage profile = profiles[msg.sender];
        require(profile.bioChangeCount < MAX_BIO_CHANGES, "Max bio changes reached");
        require(block.timestamp >= profile.lastBioChange + MIN_BIO_CHANGE_INTERVAL, "Wait before changing bio again");
        require(bytes(newBio).length <= MAX_BIO_CHARACTERS, "Bio must be 150 characters or less");

        profile.bio = newBio;
        profile.bioChangeCount++;
        profile.lastBioChange = block.timestamp;
        profile.nonce++;

        emit BioUpdated(msg.sender, newBio, profile.bioChangeCount);
    }

    // Change nickname with 3 change limit
    function changeNickname(string calldata newNickname) external {
        require(profileExists[msg.sender], "Profile does not exist");

        Profile storage profile = profiles[msg.sender];
        require(profile.nicknameChangeCount < MAX_NICKNAME_CHANGES, "Max nickname changes reached");
        require(nicknameToAddress[newNickname] == address(0), "Nickname already taken");
        require(bytes(newNickname).length >= 3 && bytes(newNickname).length <= 20, "Nickname must be 3-20 characters");

        string memory oldNickname = profile.currentNickname;

        nicknameToAddress[oldNickname] = address(0);
        profile.currentNickname = newNickname;
        profile.nicknameChangeCount++;
        profile.nonce++;

        nicknameToAddress[newNickname] = msg.sender;
        nicknameHistory[msg.sender].push(newNickname);

        emit NicknameChanged(msg.sender, oldNickname, newNickname, profile.nicknameChangeCount);
    }

    // Update Storj URL
    function updateProfile(string calldata newStorjUrl) external {
        require(profileExists[msg.sender], "Profile does not exist");

        Profile storage profile = profiles[msg.sender];
        profile.storjProfileUrl = newStorjUrl;
        profile.nonce++;

        emit ProfileUpdated(msg.sender, newStorjUrl);
    }

    // View functions
    function isNicknameAvailable(string calldata nickname) external view returns (bool) {
        return nicknameToAddress[nickname] == address(0);
    }

    function getProfile(address user) external view returns (Profile memory) {
        return profiles[user];
    }

    function getNicknameChangeCount(address user) external view returns (uint256) {
        return profiles[user].nicknameChangeCount;
    }

    function getProfilePictureId(address user) external view returns (uint256) {
        return profiles[user].profilePictureId;
    }

    function getNicknameHistory(address user) external view returns (string[] memory) {
        return nicknameHistory[user];
    }

    function getNicknameOwner(string calldata nickname) external view returns (address) {
        return nicknameToAddress[nickname];
    }

    // Bio-related view functions
    function getBio(address user) external view returns (string memory) {
        require(profileExists[user], "Profile does not exist");
        return profiles[user].bio;
    }

    function getBioChangeCount(address user) external view returns (uint256) {
        require(profileExists[user], "Profile does not exist");
        return profiles[user].bioChangeCount;
    }

    function getRemainingBioChanges(address user) external view returns (uint256) {
        require(profileExists[user], "Profile does not exist");
        return MAX_BIO_CHANGES - profiles[user].bioChangeCount;
    }

    function canChangeBio(address user) external view returns (bool) {
        if (!profileExists[user]) return false;
        Profile memory profile = profiles[user];
        return profile.bioChangeCount < MAX_BIO_CHANGES &&
               block.timestamp >= profile.lastBioChange + MIN_BIO_CHANGE_INTERVAL;
    }

    // Admin functions
    function adminUpdateNickname(address user, string calldata newNickname) external onlyOwner {
        require(profileExists[user], "Profile does not exist");
        require(nicknameToAddress[newNickname] == address(0), "Nickname taken");
        require(bytes(newNickname).length >= 3 && bytes(newNickname).length <= 20, "Nickname must be 3-20 characters");

        Profile storage profile = profiles[user];
        string memory oldNickname = profile.currentNickname;

        nicknameToAddress[oldNickname] = address(0);
        profile.currentNickname = newNickname;
        nicknameToAddress[newNickname] = user;
        nicknameHistory[user].push(newNickname);

        emit NicknameChanged(user, oldNickname, newNickname, profile.nicknameChangeCount);
    }

    function adminUpdateBio(address user, string calldata newBio) external onlyOwner {
        require(profileExists[user], "Profile does not exist");
        require(bytes(newBio).length <= MAX_BIO_CHARACTERS, "Bio must be 150 characters or less");

        Profile storage profile = profiles[user];
        profile.bio = newBio;
        profile.lastBioChange = block.timestamp;

        emit BioUpdated(user, newBio, profile.bioChangeCount);
    }

    function adminResetBioChanges(address user) external onlyOwner {
        require(profileExists[user], "Profile does not exist");
        profiles[user].bioChangeCount = 0;
    }

    function adminResetNicknameChanges(address user) external onlyOwner {
        require(profileExists[user], "Profile does not exist");
        profiles[user].nicknameChangeCount = 0;
    }

    function adminDeleteProfile(address user) external onlyOwner {
        require(profileExists[user], "Profile does not exist");

        Profile memory profile = profiles[user];
        nicknameToAddress[profile.currentNickname] = address(0);
        delete profiles[user];
        delete profileExists[user];
        delete nicknameHistory[user];
    }

    // Emergency functions
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "New owner cannot be zero address");
        owner = newOwner;
    }

    // Check if user has a profile
    function hasProfile(address user) external view returns (bool) {
        return profileExists[user];
    }

    // Get profile creation timestamp
    function getProfileCreationTime(address user) external view returns (uint256) {
        require(profileExists[user], "Profile does not exist");
        return profiles[user].createdAt;
    }

    // Get profile nonce
    function getProfileNonce(address user) external view returns (uint256) {
        require(profileExists[user], "Profile does not exist");
        return profiles[user].nonce;
    }
}