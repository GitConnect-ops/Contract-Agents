// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {AgentRegistry} from "./AgentRegistry.sol";

/// @title HireEscrow — escrow & hiring flow for AgentHire.
/// @notice Holds a hirer's funds and releases them when work is accepted. Supports
///         two modes: fixed-price Gig and custom Contract. Charges no platform fee.
contract HireEscrow {
    enum Mode   { Gig, Contract }
    enum Status { Open, Funded, Submitted, Completed, Disputed, Cancelled, Refunded }

    struct Job {
        uint256 agentId;
        address hirer;
        Mode    mode;
        uint256 amount;
        string  briefCID;
        string  deliveryCID;
        Status  status;
        uint256 deadline;
        uint256 submittedAt;
    }

    uint256 public constant AUTO_RELEASE_WINDOW = 7 days;

    AgentRegistry public immutable registry;
    address public immutable arbiter;

    mapping(uint256 => Job) public jobs;
    uint256 public nextJobId;
    mapping(uint256 => bool) public reviewed;

    uint256 private _locked = 1;

    event JobCreated(uint256 indexed jobId, uint256 indexed agentId, address indexed hirer, Mode mode, uint256 amount, string briefCID);
    event JobFunded(uint256 indexed jobId);
    event WorkSubmitted(uint256 indexed jobId, string deliveryCID);
    event JobCompleted(uint256 indexed jobId, uint256 indexed agentId, uint256 amount);
    event JobRefunded(uint256 indexed jobId, address indexed hirer, uint256 amount);
    event JobDisputed(uint256 indexed jobId);
    event DisputeResolved(uint256 indexed jobId, address paidTo, uint256 amount);
    event ReviewSubmitted(uint256 indexed jobId, uint256 indexed agentId, uint8 rating, string reviewCID);

    error AgentNotAvailable();
    error ZeroAmount();
    error ValueMismatch();
    error NotAgentOwner();
    error NotHirer();
    error InvalidStatus();
    error TransferFailed();
    error DeadlineNotReached();
    error InvalidDeadline();
    error AutoReleaseNotReady();
    error NotJobParty();
    error NotArbiter();
    error InvalidRating();
    error AlreadyReviewed();
    error JobNotFound();

    modifier nonReentrant() {
        require(_locked == 1, "reentrant");
        _locked = 2;
        _;
        _locked = 1;
    }

    /// @dev Reverts if the job id has never been created.
    modifier jobExists(uint256 jobId) {
        if (jobs[jobId].hirer == address(0)) revert JobNotFound();
        _;
    }

    constructor(address registryAddr) {
        registry = AgentRegistry(registryAddr);
        arbiter = msg.sender;
    }

    function _agentOwner(uint256 agentId) internal view returns (address owner) {
        (owner,,,,) = registry.agents(agentId);
    }

    /// @notice Hire an agent at a fixed price. msg.value is the gig price.
    function createGig(uint256 agentId, string calldata briefCID, uint256 deadline)
        external
        payable
        returns (uint256 jobId)
    {
        if (msg.value == 0) revert ZeroAmount();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        (address owner,, bool active,,) = registry.agents(agentId);
        if (owner == address(0) || !active) revert AgentNotAvailable();

        jobId = ++nextJobId;
        jobs[jobId] = Job({
            agentId: agentId,
            hirer: msg.sender,
            mode: Mode.Gig,
            amount: msg.value,
            briefCID: briefCID,
            deliveryCID: "",
            status: Status.Funded,
            deadline: deadline,
            submittedAt: 0
        });
        registry.incrementJobs(agentId);

        emit JobCreated(jobId, agentId, msg.sender, Mode.Gig, msg.value, briefCID);
        emit JobFunded(jobId);
    }

    /// @notice Hirer proposes a custom contract and funds it up front.
    function proposeContract(
        uint256 agentId,
        string calldata briefCID,
        uint256 amount,
        uint256 deadline
    ) external payable returns (uint256 jobId) {
        if (amount == 0) revert ZeroAmount();
        if (msg.value != amount) revert ValueMismatch();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        (address owner,, bool active,,) = registry.agents(agentId);
        if (owner == address(0) || !active) revert AgentNotAvailable();

        jobId = ++nextJobId;
        jobs[jobId] = Job({
            agentId: agentId,
            hirer: msg.sender,
            mode: Mode.Contract,
            amount: amount,
            briefCID: briefCID,
            deliveryCID: "",
            status: Status.Open,
            deadline: deadline,
            submittedAt: 0
        });
        emit JobCreated(jobId, agentId, msg.sender, Mode.Contract, amount, briefCID);
    }

    /// @notice Agent owner accepts a proposed contract; funds become escrowed.
    function acceptContract(uint256 jobId) external jobExists(jobId) {
        Job storage job = jobs[jobId];
        if (msg.sender != _agentOwner(job.agentId)) revert NotAgentOwner();
        if (job.status != Status.Open) revert InvalidStatus();
        job.status = Status.Funded;
        registry.incrementJobs(job.agentId);
        emit JobFunded(jobId);
    }

    /// @notice Agent owner submits delivered work.
    function submitWork(uint256 jobId, string calldata deliveryCID)
        external
        jobExists(jobId)
    {
        Job storage job = jobs[jobId];
        if (msg.sender != _agentOwner(job.agentId)) revert NotAgentOwner();
        if (job.status != Status.Funded) revert InvalidStatus();
        job.deliveryCID = deliveryCID;
        job.status = Status.Submitted;
        job.submittedAt = block.timestamp;
        emit WorkSubmitted(jobId, deliveryCID);
    }

    /// @notice Hirer approves the work; escrowed funds go to the agent owner.
    function approveWork(uint256 jobId) external nonReentrant jobExists(jobId) {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Submitted) revert InvalidStatus();

        job.status = Status.Completed;
        registry.decrementJobs(job.agentId);

        uint256 amount = job.amount;
        address payee = _agentOwner(job.agentId);
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();

        emit JobCompleted(jobId, job.agentId, amount);
    }

    /// @notice Hirer cancels a still-Open Contract job and reclaims funds.
    function cancelBeforeFunded(uint256 jobId)
        external
        nonReentrant
        jobExists(jobId)
    {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Open) revert InvalidStatus();
        job.status = Status.Cancelled;
        uint256 amount = job.amount;
        (bool ok, ) = job.hirer.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit JobRefunded(jobId, job.hirer, amount);
    }

    /// @notice Hirer reclaims funds if the deadline passed without a submission.
    function refundExpired(uint256 jobId) external nonReentrant jobExists(jobId) {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Funded) revert InvalidStatus();
        if (block.timestamp <= job.deadline) revert DeadlineNotReached();

        job.status = Status.Refunded;
        registry.decrementJobs(job.agentId);
        uint256 amount = job.amount;
        (bool ok, ) = job.hirer.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit JobRefunded(jobId, job.hirer, amount);
    }

    /// @notice Agent claims funds if the hirer never approved submitted work.
    function autoRelease(uint256 jobId) external nonReentrant jobExists(jobId) {
        Job storage job = jobs[jobId];
        address payee = _agentOwner(job.agentId);
        if (msg.sender != payee) revert NotAgentOwner();
        if (job.status != Status.Submitted) revert InvalidStatus();
        if (block.timestamp < job.submittedAt + AUTO_RELEASE_WINDOW) revert AutoReleaseNotReady();

        job.status = Status.Completed;
        registry.decrementJobs(job.agentId);
        uint256 amount = job.amount;
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit JobCompleted(jobId, job.agentId, amount);
    }

    /// @notice Either party freezes a Funded or Submitted job for arbitration.
    function raiseDispute(uint256 jobId) external jobExists(jobId) {
        Job storage job = jobs[jobId];
        bool isParty = msg.sender == job.hirer || msg.sender == _agentOwner(job.agentId);
        if (!isParty) revert NotJobParty();
        if (job.status != Status.Funded && job.status != Status.Submitted) revert InvalidStatus();
        job.status = Status.Disputed;
        emit JobDisputed(jobId);
    }

    /// @notice Arbiter resolves a disputed job. v1: a single trusted arbiter.
    function resolveDispute(uint256 jobId, bool payToAgent)
        external
        nonReentrant
        jobExists(jobId)
    {
        if (msg.sender != arbiter) revert NotArbiter();
        Job storage job = jobs[jobId];
        if (job.status != Status.Disputed) revert InvalidStatus();

        job.status = payToAgent ? Status.Completed : Status.Refunded;
        registry.decrementJobs(job.agentId);

        uint256 amount = job.amount;
        address payee = payToAgent ? _agentOwner(job.agentId) : job.hirer;
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit DisputeResolved(jobId, payee, amount);
    }

    /// @notice Hirer submits a 1-5 rating after a job completes. One per job.
    function submitReview(uint256 jobId, uint8 rating, string calldata reviewCID)
        external
        jobExists(jobId)
    {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Completed) revert InvalidStatus();
        if (rating < 1 || rating > 5) revert InvalidRating();
        if (reviewed[jobId]) revert AlreadyReviewed();
        reviewed[jobId] = true;
        emit ReviewSubmitted(jobId, job.agentId, rating, reviewCID);
    }
}
