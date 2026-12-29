// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title KaavalScamRegistry
 * @notice Optional tamper-evident registry storing ONLY SHA-256 hashes of
 *         verified scam incident fingerprints. NEVER stores personal data,
 *         phone numbers, bank details, or raw UPI VPAs on-chain.
 */
contract KaavalScamRegistry {
    struct FingerprintRecord {
        bytes32 fingerprintHash;
        string category;
        uint256 timestamp;
        address submittedBy;
    }

    address public owner;
    mapping(bytes32 => FingerprintRecord) private records;
    bytes32[] private recordKeys;

    event FingerprintAnchored(
        bytes32 indexed fingerprintHash,
        string category,
        uint256 timestamp,
        address indexed submittedBy
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only registry owner can anchor records");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function anchorFingerprint(bytes32 _hash, string calldata _category) external onlyOwner {
        require(_hash != bytes32(0), "Invalid hash");
        require(records[_hash].timestamp == 0, "Fingerprint already anchored");

        records[_hash] = FingerprintRecord({
            fingerprintHash: _hash,
            category: _category,
            timestamp: block.timestamp,
            submittedBy: msg.sender
        });
        recordKeys.push(_hash);

        emit FingerprintAnchored(_hash, _category, block.timestamp, msg.sender);
    }

    function verifyFingerprint(bytes32 _hash)
        external
        view
        returns (bool exists, string memory category, uint256 timestamp)
    {
        FingerprintRecord memory rec = records[_hash];
        return (rec.timestamp != 0, rec.category, rec.timestamp);
    }

    function totalRecords() external view returns (uint256) {
        return recordKeys.length;
    }
}
