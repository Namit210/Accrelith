// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "./AccrelithRWAToken.sol";

/**
 * @title AccrelithTokenFactory
 * @notice Deploys and tracks one permissioned AccrelithRWAToken contract per approved TokenSeries.
 */
contract AccrelithTokenFactory is AccessControl {
    bytes32 public constant DEPLOYER_ROLE = keccak256("DEPLOYER_ROLE");

    address public identityRegistry;
    mapping(bytes32 => address) public seriesTokens;
    address[] public allTokens;

    event TokenSeriesDeployed(
        string seriesCode,
        string dealCode,
        uint256 dealVersion,
        address indexed tokenAddress,
        string name,
        string symbol,
        uint256 maxSupply,
        uint256 unitDenominationCents,
        address indexed deployedBy
    );
    event IdentityRegistryUpdated(address indexed newRegistry);

    error ZeroAddress();
    error SeriesAlreadyDeployed(string seriesCode, address existingToken);

    constructor(address identityRegistry_, address admin_) {
        if (identityRegistry_ == address(0) || admin_ == address(0)) revert ZeroAddress();
        identityRegistry = identityRegistry_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin_);
        _grantRole(DEPLOYER_ROLE, admin_);
    }

    function deployTokenSeries(
        string calldata seriesCode,
        string calldata name,
        string calldata symbol,
        string calldata dealCode,
        uint256 dealVersion,
        uint256 maxSupply,
        uint256 unitDenominationCents,
        address agent
    ) external onlyRole(DEPLOYER_ROLE) returns (address tokenAddress) {
        bytes32 key = keccak256(bytes(seriesCode));
        if (seriesTokens[key] != address(0)) {
            revert SeriesAlreadyDeployed(seriesCode, seriesTokens[key]);
        }

        address resolvedAgent = agent == address(0) ? msg.sender : agent;

        AccrelithRWAToken token = new AccrelithRWAToken(
            name,
            symbol,
            seriesCode,
            dealCode,
            dealVersion,
            maxSupply,
            unitDenominationCents,
            identityRegistry,
            msg.sender,
            resolvedAgent
        );

        tokenAddress = address(token);
        seriesTokens[key] = tokenAddress;
        allTokens.push(tokenAddress);

        emit TokenSeriesDeployed(
            seriesCode,
            dealCode,
            dealVersion,
            tokenAddress,
            name,
            symbol,
            maxSupply,
            unitDenominationCents,
            msg.sender
        );
    }

    function getTokenBySeriesCode(string calldata seriesCode) external view returns (address) {
        return seriesTokens[keccak256(bytes(seriesCode))];
    }

    function getDeployedCount() external view returns (uint256) {
        return allTokens.length;
    }

    function setIdentityRegistry(address newRegistry) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (newRegistry == address(0)) revert ZeroAddress();
        identityRegistry = newRegistry;
        emit IdentityRegistryUpdated(newRegistry);
    }
}
