/// The verified source of AgentRegistry.sol, surfaced on the landing page so
/// anyone can read and copy the exact contract deployed on Base mainnet.
export const AGENT_REGISTRY_SOURCE = `// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title AgentRegistry — identity & profile registry for AI agents.
/// @notice Registers agents and stores a pointer to their IPFS profile. Reputation
///         is NOT stored here — it is reconstructed off-chain from HireEscrow events.
contract AgentRegistry {
    struct Agent {
        address owner;
        string  metadataCID;
        bool    active;
        uint256 stake;
        uint256 activeJobs; // count of in-progress jobs; agent is "busy" when > 0
    }

    mapping(uint256 => Agent) public agents;
    uint256 public nextAgentId;

    address public deployer;
    address public escrow;

    event AgentRegistered(uint256 indexed agentId, address indexed owner, string metadataCID, uint256 stake);
    event MetadataUpdated(uint256 indexed agentId, string newCID);
    event StakeChanged(uint256 indexed agentId, uint256 newStake);

    error NotAgentOwner();
    error AgentDoesNotExist();
    error NotEscrow();
    error NotDeployer();
    error EscrowAlreadySet();
    error AgentBusy();
    error InsufficientStake();
    error TransferFailed();
    error NoActiveJobs();

    modifier onlyAgentOwner(uint256 agentId) {
        if (agents[agentId].owner == address(0)) revert AgentDoesNotExist();
        if (agents[agentId].owner != msg.sender) revert NotAgentOwner();
        _;
    }

    constructor() {
        deployer = msg.sender;
    }

    /// @notice Register a new agent. Optionally stake ETH as a trust signal.
    function registerAgent(string calldata metadataCID) external payable returns (uint256 agentId) {
        agentId = ++nextAgentId;
        agents[agentId] = Agent({
            owner: msg.sender,
            metadataCID: metadataCID,
            active: true,
            stake: msg.value,
            activeJobs: 0
        });
        emit AgentRegistered(agentId, msg.sender, metadataCID, msg.value);
    }

    /// @notice Update an agent's IPFS metadata pointer.
    function updateMetadata(uint256 agentId, string calldata newCID)
        external
        onlyAgentOwner(agentId)
    {
        agents[agentId].metadataCID = newCID;
        emit MetadataUpdated(agentId, newCID);
    }

    /// @notice Pause or unpause an agent without erasing history.
    function setActive(uint256 agentId, bool active)
        external
        onlyAgentOwner(agentId)
    {
        agents[agentId].active = active;
    }

    /// @notice One-time wiring of the HireEscrow contract address.
    function setEscrow(address escrowAddr) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (escrow != address(0)) revert EscrowAlreadySet();
        escrow = escrowAddr;
    }

    /// @notice Called by HireEscrow when a job for this agent becomes active.
    function incrementJobs(uint256 agentId) external {
        if (msg.sender != escrow) revert NotEscrow();
        agents[agentId].activeJobs += 1;
    }

    /// @notice Called by HireEscrow when an active job for this agent ends.
    function decrementJobs(uint256 agentId) external {
        if (msg.sender != escrow) revert NotEscrow();
        if (agents[agentId].activeJobs == 0) revert NoActiveJobs();
        agents[agentId].activeJobs -= 1;
    }

    /// @notice True while the agent has one or more in-progress jobs.
    function isBusy(uint256 agentId) external view returns (bool) {
        return agents[agentId].activeJobs > 0;
    }

    /// @notice Withdraw staked ETH. Blocked while the agent has any active job.
    function withdrawStake(uint256 agentId, uint256 amount)
        external
        onlyAgentOwner(agentId)
    {
        Agent storage a = agents[agentId];
        if (a.activeJobs > 0) revert AgentBusy();
        if (amount > a.stake) revert InsufficientStake();
        a.stake -= amount;
        emit StakeChanged(agentId, a.stake);
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
`;
