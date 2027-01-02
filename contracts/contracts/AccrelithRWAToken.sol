// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "./AccrelithIdentityRegistry.sol";

/**
 * @title AccrelithRWAToken
 * @notice Simplified ERC-3643-style permissioned Real-World Asset (RWA) debt token.
 *         Enforces on-chain KYC verification, wallet freezing, partial token locks,
 *         global pause, hard supply cap, mint/burn, and compliance forced transfers.
 */
contract AccrelithRWAToken is ERC20, ERC20Pausable, AccessControl {
    bytes32 public constant AGENT_ROLE = keccak256("AGENT_ROLE");

    AccrelithIdentityRegistry public identityRegistry;

    string public seriesCode;
    string public dealCode;
    uint256 public dealVersion;
    uint256 public immutable maxSupply; // in wei units (18 decimals)
    uint256 public immutable unitDenominationCents; // e.g. 10000 = $100.00 per unit
    uint256 public totalBurned;

    mapping(address => bool) public frozenAccounts;
    mapping(address => uint256) public frozenBalances;

    bool private _bypassComplianceOnce;

    event TokensMinted(address indexed to, uint256 amount, address indexed agent);
    event TokensBurned(address indexed from, uint256 amount, address indexed agent);
    event ForcedTransfer(
        address indexed from,
        address indexed to,
        uint256 amount,
        string reason,
        address indexed agent
    );
    event AccountFrozen(address indexed account, bool frozen, address indexed agent);
    event PartialTokensFrozen(address indexed account, uint256 amount, address indexed agent);
    event IdentityRegistryUpdated(address indexed newRegistry, address indexed admin);

    error ZeroAddress();
    error CapExceeded(uint256 requested, uint256 remaining);
    error RecipientNotVerified(address wallet);
    error SenderFrozen(address wallet);
    error RecipientFrozen(address wallet);
    error InsufficientUnfrozenBalance(address wallet, uint256 available, uint256 required);

    constructor(
        string memory name_,
        string memory symbol_,
        string memory seriesCode_,
        string memory dealCode_,
        uint256 dealVersion_,
        uint256 maxSupply_,
        uint256 unitDenominationCents_,
        address identityRegistry_,
        address admin_,
        address agent_
    ) ERC20(name_, symbol_) {
        if (identityRegistry_ == address(0) || admin_ == address(0) || agent_ == address(0)) {
            revert ZeroAddress();
        }
        require(maxSupply_ > 0, "Max supply must be > 0");

        seriesCode = seriesCode_;
        dealCode = dealCode_;
        dealVersion = dealVersion_;
        maxSupply = maxSupply_;
        unitDenominationCents = unitDenominationCents_;
        identityRegistry = AccrelithIdentityRegistry(identityRegistry_);

        _grantRole(DEFAULT_ADMIN_ROLE, admin_);
        _grantRole(AGENT_ROLE, admin_);
        if (agent_ != admin_) {
            _grantRole(AGENT_ROLE, agent_);
        }
    }

    function mint(address to, uint256 amount) external onlyRole(AGENT_ROLE) {
        if (to == address(0)) revert ZeroAddress();
        if (!identityRegistry.isVerified(to)) revert RecipientNotVerified(to);
        uint256 remaining = maxSupply - totalSupply();
        if (amount > remaining) revert CapExceeded(amount, remaining);
        _mint(to, amount);
        emit TokensMinted(to, amount, msg.sender);
    }

    function burn(address from, uint256 amount) external onlyRole(AGENT_ROLE) {
        if (from == address(0)) revert ZeroAddress();
        _bypassComplianceOnce = true;
        _burn(from, amount);
        _bypassComplianceOnce = false;
        totalBurned += amount;
        emit TokensBurned(from, amount, msg.sender);
    }

    function forcedTransfer(
        address from,
        address to,
        uint256 amount,
        string calldata reason
    ) external onlyRole(AGENT_ROLE) {
        if (from == address(0) || to == address(0)) revert ZeroAddress();
        if (!identityRegistry.isVerified(to)) revert RecipientNotVerified(to);
        _bypassComplianceOnce = true;
        _transfer(from, to, amount);
        _bypassComplianceOnce = false;
        emit ForcedTransfer(from, to, amount, reason, msg.sender);
    }

    function pause() external onlyRole(AGENT_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(AGENT_ROLE) {
        _unpause();
    }

    function setAccountFrozen(address account, bool frozen) external onlyRole(AGENT_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        frozenAccounts[account] = frozen;
        emit AccountFrozen(account, frozen, msg.sender);
    }

    function setFrozenBalance(address account, uint256 amount) external onlyRole(AGENT_ROLE) {
        if (account == address(0)) revert ZeroAddress();
        frozenBalances[account] = amount;
        emit PartialTokensFrozen(account, amount, msg.sender);
    }

    function setIdentityRegistry(address newRegistry) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (newRegistry == address(0)) revert ZeroAddress();
        identityRegistry = AccrelithIdentityRegistry(newRegistry);
        emit IdentityRegistryUpdated(newRegistry, msg.sender);
    }

    function getSeriesInfo()
        external
        view
        returns (
            string memory _seriesCode,
            string memory _dealCode,
            uint256 _dealVersion,
            uint256 _maxSupply,
            uint256 _totalSupply,
            uint256 _totalBurned,
            uint256 _unitDenominationCents,
            bool _paused,
            address _identityRegistry
        )
    {
        return (
            seriesCode,
            dealCode,
            dealVersion,
            maxSupply,
            totalSupply(),
            totalBurned,
            unitDenominationCents,
            paused(),
            address(identityRegistry)
        );
    }

    function _update(
        address from,
        address to,
        uint256 value
    ) internal override(ERC20, ERC20Pausable) {
        // Skip compliance checks during agent burn or forced transfer
        if (!_bypassComplianceOnce) {
            if (from != address(0)) {
                if (frozenAccounts[from] || identityRegistry.isFrozen(from)) {
                    revert SenderFrozen(from);
                }
                uint256 bal = balanceOf(from);
                uint256 locked = frozenBalances[from];
                uint256 available = bal > locked ? bal - locked : 0;
                if (value > available) {
                    revert InsufficientUnfrozenBalance(from, available, value);
                }
            }
            if (to != address(0)) {
                if (frozenAccounts[to] || identityRegistry.isFrozen(to)) {
                    revert RecipientFrozen(to);
                }
                if (!identityRegistry.isVerified(to)) {
                    revert RecipientNotVerified(to);
                }
            }
        }
        super._update(from, to, value);
    }
}
