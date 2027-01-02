// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title AccrelithAuditAnchor
 * @notice Tamper-evident on-chain registry for anchoring SHA-256 / keccak256 hashes of
 *         deal documents, loan servicing reports, repayments, and compliance events.
 */
contract AccrelithAuditAnchor is AccessControl {
    bytes32 public constant ANCHOR_ROLE = keccak256("ANCHOR_ROLE");

    struct AnchorRecord {
        bytes32 contentHash;
        string dealCode;
        string eventType;
        string metadataRef;
        uint64 anchoredAt;
        address submitter;
        bool exists;
    }

    mapping(bytes32 => AnchorRecord) private _recordsByHash;
    bytes32[] private _allHashes;
    mapping(bytes32 => bytes32[]) private _hashesByDeal;

    event AuditRecordAnchored(
        bytes32 indexed contentHash,
        bytes32 indexed dealKey,
        string dealCode,
        string eventType,
        string metadataRef,
        uint64 anchoredAt,
        address indexed submitter
    );

    error ZeroHash();
    error HashAlreadyAnchored(bytes32 contentHash);

    constructor(address admin) {
        require(admin != address(0), "Zero admin address");
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ANCHOR_ROLE, admin);
    }

    function anchorRecord(
        string calldata dealCode,
        string calldata eventType,
        bytes32 contentHash,
        string calldata metadataRef
    ) external onlyRole(ANCHOR_ROLE) {
        if (contentHash == bytes32(0)) revert ZeroHash();
        if (_recordsByHash[contentHash].exists) revert HashAlreadyAnchored(contentHash);

        uint64 nowTs = uint64(block.timestamp);
        bytes32 dealKey = keccak256(bytes(dealCode));

        _recordsByHash[contentHash] = AnchorRecord({
            contentHash: contentHash,
            dealCode: dealCode,
            eventType: eventType,
            metadataRef: metadataRef,
            anchoredAt: nowTs,
            submitter: msg.sender,
            exists: true
        });
        _allHashes.push(contentHash);
        _hashesByDeal[dealKey].push(contentHash);

        emit AuditRecordAnchored(
            contentHash,
            dealKey,
            dealCode,
            eventType,
            metadataRef,
            nowTs,
            msg.sender
        );
    }

    function verifyHash(bytes32 contentHash)
        external
        view
        returns (
            bool exists,
            uint64 anchoredAt,
            address submitter,
            string memory dealCode,
            string memory eventType,
            string memory metadataRef
        )
    {
        AnchorRecord memory rec = _recordsByHash[contentHash];
        return (
            rec.exists,
            rec.anchoredAt,
            rec.submitter,
            rec.dealCode,
            rec.eventType,
            rec.metadataRef
        );
    }

    function getDealAnchorHashes(string calldata dealCode)
        external
        view
        returns (bytes32[] memory)
    {
        return _hashesByDeal[keccak256(bytes(dealCode))];
    }

    function getTotalAnchors() external view returns (uint256) {
        return _allHashes.length;
    }
}
