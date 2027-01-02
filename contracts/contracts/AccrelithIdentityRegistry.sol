// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title AccrelithIdentityRegistry
 * @notice Simplified ERC-3643-style on-chain KYC/Identity allowlist and compliance freeze registry.
 *         Only wallets registered and not frozen here can receive or transfer Accrelith RWA tokens.
 */
contract AccrelithIdentityRegistry is AccessControl {
    bytes32 public constant AGENT_ROLE = keccak256("AGENT_ROLE");

    struct Identity {
        bool verified;
        bool frozen;
        uint16 countryCode; // ISO 3166-1 numeric code (e.g., 840 = USA, 356 = IND)
        bytes32 identityHash; // SHA-256 / keccak256 hash of off-chain KYC record (no PII on-chain)
        uint64 registeredAt;
        uint64 updatedAt;
    }

    mapping(address => Identity) private _identities;
    address[] private _registeredWallets;
    mapping(address => bool) private _seenWallet;

    event IdentityRegistered(
        address indexed wallet,
        uint16 indexed countryCode,
        bytes32 identityHash,
        address indexed agent
    );
    event IdentityRemoved(address indexed wallet, address indexed agent);
    event WalletFrozen(address indexed wallet, bool frozen, address indexed agent);

    error ZeroAddress();
    error NotRegistered(address wallet);

    constructor(address admin) {
        if (admin == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(AGENT_ROLE, admin);
    }

    function registerIdentity(
        address wallet,
        uint16 countryCode,
        bytes32 identityHash
    ) external onlyRole(AGENT_ROLE) {
        _registerIdentity(wallet, countryCode, identityHash);
    }

    function batchRegisterIdentity(
        address[] calldata wallets,
        uint16[] calldata countryCodes,
        bytes32[] calldata identityHashes
    ) external onlyRole(AGENT_ROLE) {
        require(
            wallets.length == countryCodes.length &&
                wallets.length == identityHashes.length,
            "Array length mismatch"
        );
        for (uint256 i = 0; i < wallets.length; i++) {
            _registerIdentity(wallets[i], countryCodes[i], identityHashes[i]);
        }
    }

    function removeIdentity(address wallet) external onlyRole(AGENT_ROLE) {
        if (!_identities[wallet].verified) revert NotRegistered(wallet);
        _identities[wallet].verified = false;
        _identities[wallet].updatedAt = uint64(block.timestamp);
        emit IdentityRemoved(wallet, msg.sender);
    }

    function setFrozen(address wallet, bool frozen) external onlyRole(AGENT_ROLE) {
        if (wallet == address(0)) revert ZeroAddress();
        _identities[wallet].frozen = frozen;
        _identities[wallet].updatedAt = uint64(block.timestamp);
        emit WalletFrozen(wallet, frozen, msg.sender);
    }

    function isVerified(address wallet) external view returns (bool) {
        return _identities[wallet].verified && !_identities[wallet].frozen;
    }

    function isRegistered(address wallet) external view returns (bool) {
        return _identities[wallet].verified;
    }

    function isFrozen(address wallet) external view returns (bool) {
        return _identities[wallet].frozen;
    }

    function getIdentity(address wallet) external view returns (Identity memory) {
        return _identities[wallet];
    }

    function getWalletCount() external view returns (uint256) {
        return _registeredWallets.length;
    }

    function _registerIdentity(
        address wallet,
        uint16 countryCode,
        bytes32 identityHash
    ) internal {
        if (wallet == address(0)) revert ZeroAddress();
        Identity storage id = _identities[wallet];
        uint64 nowTs = uint64(block.timestamp);
        if (!_seenWallet[wallet]) {
            _seenWallet[wallet] = true;
            _registeredWallets.push(wallet);
            id.registeredAt = nowTs;
        }
        id.verified = true;
        id.countryCode = countryCode;
        id.identityHash = identityHash;
        id.updatedAt = nowTs;

        emit IdentityRegistered(wallet, countryCode, identityHash, msg.sender);
    }
}
