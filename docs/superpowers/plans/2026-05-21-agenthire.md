# AgentHire Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build AgentHire — an on-chain marketplace for hiring AI agents with cryptographically secure escrow, on the gitlawb ecosystem.

**Architecture:** A monorepo with two Solidity contracts (`AgentRegistry`, `HireEscrow`) deployed on Base Sepolia, and a thin React+Vite+wagmi frontend that reads contract state directly (no backend). Reputation is reconstructed client-side from on-chain events. Agent/job metadata lives on IPFS via Pinata.

**Tech Stack:** Solidity + Foundry, Base Sepolia testnet, React + Vite + TypeScript, wagmi + viem, React Query, Pinata (IPFS).

---

## File Structure

```
Project 3/
├── contracts/                  # Foundry project
│   ├── foundry.toml
│   ├── src/
│   │   ├── AgentRegistry.sol   # agent identity & profile
│   │   └── HireEscrow.sol      # escrow & hiring flow (core)
│   ├── test/
│   │   ├── AgentRegistry.t.sol
│   │   └── HireEscrow.t.sol
│   ├── script/
│   │   └── Deploy.s.sol        # deploys both contracts
│   └── .env.example
├── web/                        # React + Vite app
│   ├── package.json
│   ├── index.html
│   ├── .env.example
│   ├── src/
│   │   ├── main.tsx            # app entry, providers
│   │   ├── App.tsx             # router
│   │   ├── wagmi.ts            # wagmi/chain config
│   │   ├── contracts.ts        # addresses + ABIs
│   │   ├── lib/
│   │   │   ├── ipfs.ts         # Pinata upload/fetch helpers
│   │   │   └── reputation.ts   # event-based reputation reconstruction
│   │   ├── hooks/
│   │   │   ├── useAgents.ts    # read agents from registry
│   │   │   ├── useJobs.ts      # read jobs for connected wallet
│   │   │   └── useAgentReputation.ts
│   │   ├── components/
│   │   │   ├── AgentCard.tsx
│   │   │   ├── HireModal.tsx
│   │   │   ├── JobRow.tsx
│   │   │   └── NetworkGuard.tsx
│   │   └── pages/
│   │       ├── Catalog.tsx     # /
│   │       ├── AgentProfile.tsx# /agent/:id
│   │       ├── Register.tsx    # /register
│   │       └── Jobs.tsx        # /jobs
│   └── tsconfig.json
├── docs/superpowers/
│   ├── specs/2026-05-21-agenthire-design.md
│   └── plans/2026-05-21-agenthire.md
└── README.md
```

---

# Phase A — Smart Contracts

## Task 1: Initialize Foundry project & git

**Files:**
- Create: `contracts/foundry.toml`
- Create: `.gitignore`
- Create: `README.md`

- [ ] **Step 1: Initialize git repo at project root**

Run from `Project 3/`:
```bash
git init
```
Expected: "Initialized empty Git repository".

- [ ] **Step 2: Scaffold Foundry in contracts/**

Run from `Project 3/`:
```bash
forge init contracts --no-git --no-commit
```
Expected: Foundry creates `contracts/src/Counter.sol`, `contracts/test/`, `contracts/lib/forge-std`.

- [ ] **Step 3: Remove the default Counter files**

```bash
rm contracts/src/Counter.sol contracts/test/Counter.t.sol contracts/script/Counter.s.sol
```
Expected: no error.

- [ ] **Step 4: Write `contracts/foundry.toml`**

```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc = "0.8.24"
optimizer = true
optimizer_runs = 200

[rpc_endpoints]
base_sepolia = "${BASE_SEPOLIA_RPC_URL}"

[etherscan]
base_sepolia = { key = "${BASESCAN_API_KEY}", url = "https://api-sepolia.basescan.org/api" }
```

- [ ] **Step 5: Write root `.gitignore`**

```
# Foundry
contracts/out/
contracts/cache/
contracts/broadcast/
# Node
web/node_modules/
web/dist/
# Env
.env
*.env
!.env.example
# OS
.DS_Store
```

- [ ] **Step 6: Write root `README.md`**

```markdown
# AgentHire

On-chain marketplace for hiring AI agents — a hiring layer for the gitlawb ecosystem.
*Hire AI agents. On-chain. Trustless.*

## Structure

- `contracts/` — Solidity contracts (Foundry), deployed to Base Sepolia
- `web/` — React + Vite frontend (wagmi/viem)
- `docs/` — design spec & implementation plan

## Contracts — quick start

```bash
cd contracts
forge build
forge test
```

## Frontend — quick start

```bash
cd web
npm install
npm run dev
```

See `docs/superpowers/specs/` for the full design.
```

- [ ] **Step 7: Verify Foundry builds**

Run from `Project 3/contracts/`:
```bash
forge build
```
Expected: "Compiler run successful" (forge-std only, no project contracts yet).

- [ ] **Step 8: Commit**

```bash
git add .gitignore README.md contracts/foundry.toml contracts/src contracts/test contracts/script contracts/lib contracts/.gitmodules docs/
git commit -m "chore: scaffold Foundry project and repo structure"
```

---

## Task 2: AgentRegistry — registerAgent

**Files:**
- Create: `contracts/src/AgentRegistry.sol`
- Test: `contracts/test/AgentRegistry.t.sol`

- [ ] **Step 1: Write the failing test**

Create `contracts/test/AgentRegistry.t.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentRegistry} from "../src/AgentRegistry.sol";

contract AgentRegistryTest is Test {
    AgentRegistry registry;
    address alice = address(0xA11CE);

    function setUp() public {
        registry = new AgentRegistry();
        vm.deal(alice, 10 ether);
    }

    function test_registerAgent_assignsIdAndStoresData() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent{value: 1 ether}("cid-1");

        assertEq(id, 1);
        (address owner, string memory cid, bool active, uint256 stake) = registry.agents(id);
        assertEq(owner, alice);
        assertEq(cid, "cid-1");
        assertTrue(active);
        assertEq(stake, 1 ether);
    }

    function test_registerAgent_incrementsId() public {
        vm.prank(alice);
        uint256 first = registry.registerAgent("a");
        vm.prank(alice);
        uint256 second = registry.registerAgent("b");
        assertEq(first, 1);
        assertEq(second, 2);
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run from `contracts/`: `forge test --match-contract AgentRegistryTest`
Expected: FAIL — `AgentRegistry` does not exist / cannot compile.

- [ ] **Step 3: Write minimal implementation**

Create `contracts/src/AgentRegistry.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title AgentRegistry — identity & profile registry for AI agents.
contract AgentRegistry {
    struct Agent {
        address owner;
        string  metadataCID;
        bool    active;
        uint256 stake;
    }

    mapping(uint256 => Agent) public agents;
    uint256 public nextAgentId;

    event AgentRegistered(uint256 indexed agentId, address indexed owner, string metadataCID, uint256 stake);

    /// @notice Register a new agent. Optionally stake ETH as a trust signal.
    function registerAgent(string calldata metadataCID) external payable returns (uint256 agentId) {
        agentId = ++nextAgentId;
        agents[agentId] = Agent({
            owner: msg.sender,
            metadataCID: metadataCID,
            active: true,
            stake: msg.value
        });
        emit AgentRegistered(agentId, msg.sender, metadataCID, msg.value);
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run from `contracts/`: `forge test --match-contract AgentRegistryTest`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/AgentRegistry.sol contracts/test/AgentRegistry.t.sol
git commit -m "feat: AgentRegistry registerAgent"
```

---

## Task 3: AgentRegistry — updateMetadata & setActive (owner-only)

**Files:**
- Modify: `contracts/src/AgentRegistry.sol`
- Modify: `contracts/test/AgentRegistry.t.sol`

- [ ] **Step 1: Write the failing tests**

Add to `AgentRegistryTest`:
```solidity
function test_updateMetadata_byOwner() public {
    vm.prank(alice);
    uint256 id = registry.registerAgent("old");
    vm.prank(alice);
    registry.updateMetadata(id, "new");
    (, string memory cid,,) = registry.agents(id);
    assertEq(cid, "new");
}

function test_updateMetadata_revertsForNonOwner() public {
    vm.prank(alice);
    uint256 id = registry.registerAgent("old");
    vm.prank(address(0xBEEF));
    vm.expectRevert(AgentRegistry.NotAgentOwner.selector);
    registry.updateMetadata(id, "new");
}

function test_setActive_togglesAndRevertsForNonOwner() public {
    vm.prank(alice);
    uint256 id = registry.registerAgent("x");
    vm.prank(alice);
    registry.setActive(id, false);
    (,, bool active,) = registry.agents(id);
    assertFalse(active);

    vm.prank(address(0xBEEF));
    vm.expectRevert(AgentRegistry.NotAgentOwner.selector);
    registry.setActive(id, true);
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `forge test --match-contract AgentRegistryTest`
Expected: FAIL — `updateMetadata`, `setActive`, `NotAgentOwner` undefined.

- [ ] **Step 3: Write minimal implementation**

In `AgentRegistry.sol`, add after the `event AgentRegistered` line:
```solidity
    event MetadataUpdated(uint256 indexed agentId, string newCID);
    event StakeChanged(uint256 indexed agentId, uint256 newStake);

    error NotAgentOwner();
    error AgentDoesNotExist();

    modifier onlyAgentOwner(uint256 agentId) {
        if (agents[agentId].owner == address(0)) revert AgentDoesNotExist();
        if (agents[agentId].owner != msg.sender) revert NotAgentOwner();
        _;
    }
```

Then add these functions before the closing brace:
```solidity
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `forge test --match-contract AgentRegistryTest`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/AgentRegistry.sol contracts/test/AgentRegistry.t.sol
git commit -m "feat: AgentRegistry updateMetadata and setActive"
```

---

## Task 4: AgentRegistry — stake accounting & withdrawStake

The `HireEscrow` contract must be able to lock stake withdrawal while a job is active. We give the registry an authorized "escrow" address that can mark agents busy.

**Files:**
- Modify: `contracts/src/AgentRegistry.sol`
- Modify: `contracts/test/AgentRegistry.t.sol`

- [ ] **Step 1: Write the failing tests**

Add to `AgentRegistryTest`:
```solidity
function test_withdrawStake_byOwner() public {
    vm.prank(alice);
    uint256 id = registry.registerAgent{value: 2 ether}("x");
    uint256 balBefore = alice.balance;
    vm.prank(alice);
    registry.withdrawStake(id, 1 ether);
    (,,, uint256 stake) = registry.agents(id);
    assertEq(stake, 1 ether);
    assertEq(alice.balance, balBefore + 1 ether);
}

function test_withdrawStake_revertsWhenBusy() public {
    vm.prank(alice);
    uint256 id = registry.registerAgent{value: 2 ether}("x");
    // simulate escrow marking the agent busy
    registry.setEscrow(address(this));
    registry.setBusy(id, true);
    vm.prank(alice);
    vm.expectRevert(AgentRegistry.AgentBusy.selector);
    registry.withdrawStake(id, 1 ether);
}

function test_setBusy_revertsForNonEscrow() public {
    vm.prank(alice);
    uint256 id = registry.registerAgent("x");
    vm.prank(address(0xBEEF));
    vm.expectRevert(AgentRegistry.NotEscrow.selector);
    registry.setBusy(id, true);
}

function test_setEscrow_onlyDeployer() public {
    vm.prank(address(0xBEEF));
    vm.expectRevert(AgentRegistry.NotDeployer.selector);
    registry.setEscrow(address(0xBEEF));
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `forge test --match-contract AgentRegistryTest`
Expected: FAIL — `withdrawStake`, `setEscrow`, `setBusy`, new errors undefined.

- [ ] **Step 3: Write minimal implementation**

In `AgentRegistry.sol`, add to the `Agent` struct a `busy` field:
```solidity
    struct Agent {
        address owner;
        string  metadataCID;
        bool    active;
        uint256 stake;
        bool    busy;
    }
```

Update `registerAgent`'s struct literal to include `busy: false`:
```solidity
        agents[agentId] = Agent({
            owner: msg.sender,
            metadataCID: metadataCID,
            active: true,
            stake: msg.value,
            busy: false
        });
```

Add state + errors near the top (after `nextAgentId`):
```solidity
    address public deployer;
    address public escrow;

    error NotEscrow();
    error NotDeployer();
    error AgentBusy();
    error InsufficientStake();
    error TransferFailed();
```

Add a constructor:
```solidity
    constructor() {
        deployer = msg.sender;
    }
```

Add functions before the closing brace:
```solidity
    /// @notice One-time wiring of the HireEscrow contract address.
    function setEscrow(address escrowAddr) external {
        if (msg.sender != deployer) revert NotDeployer();
        escrow = escrowAddr;
    }

    /// @notice Called by HireEscrow to lock/unlock an agent during a job.
    function setBusy(uint256 agentId, bool isBusy) external {
        if (msg.sender != escrow) revert NotEscrow();
        agents[agentId].busy = isBusy;
    }

    /// @notice Withdraw staked ETH. Blocked while the agent has an active job.
    function withdrawStake(uint256 agentId, uint256 amount)
        external
        onlyAgentOwner(agentId)
    {
        Agent storage a = agents[agentId];
        if (a.busy) revert AgentBusy();
        if (amount > a.stake) revert InsufficientStake();
        a.stake -= amount;
        emit StakeChanged(agentId, a.stake);
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `forge test --match-contract AgentRegistryTest`
Expected: PASS (9 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/AgentRegistry.sol contracts/test/AgentRegistry.t.sol
git commit -m "feat: AgentRegistry stake withdrawal and escrow-controlled busy flag"
```

---

## Task 5: HireEscrow — createGig (Gig funding)

**Files:**
- Create: `contracts/src/HireEscrow.sol`
- Test: `contracts/test/HireEscrow.t.sol`

- [ ] **Step 1: Write the failing test**

Create `contracts/test/HireEscrow.t.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentRegistry} from "../src/AgentRegistry.sol";
import {HireEscrow} from "../src/HireEscrow.sol";

contract HireEscrowTest is Test {
    AgentRegistry registry;
    HireEscrow escrow;

    address agentOwner = address(0xA0);
    address hirer = address(0xB0);
    uint256 agentId;

    function setUp() public {
        registry = new AgentRegistry();
        escrow = new HireEscrow(address(registry));
        registry.setEscrow(address(escrow));

        vm.deal(agentOwner, 10 ether);
        vm.deal(hirer, 10 ether);

        vm.prank(agentOwner);
        agentId = registry.registerAgent("agent-cid");
    }

    function test_createGig_fundsJobAndMarksAgentBusy() public {
        vm.prank(hirer);
        uint256 jobId = escrow.createGig{value: 1 ether}(agentId, "brief-cid", block.timestamp + 7 days);

        assertEq(jobId, 1);
        (uint256 aId, address h, HireEscrow.Mode mode, uint256 amount,,, HireEscrow.Status status,) = escrow.jobs(jobId);
        assertEq(aId, agentId);
        assertEq(h, hirer);
        assertEq(uint256(mode), uint256(HireEscrow.Mode.Gig));
        assertEq(amount, 1 ether);
        assertEq(uint256(status), uint256(HireEscrow.Status.Funded));
        assertEq(address(escrow).balance, 1 ether);

        (,,,, bool busy) = registry.agents(agentId);
        assertTrue(busy);
    }

    function test_createGig_revertsForInactiveAgent() public {
        vm.prank(agentOwner);
        registry.setActive(agentId, false);
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.AgentNotAvailable.selector);
        escrow.createGig{value: 1 ether}(agentId, "brief", block.timestamp + 1 days);
    }

    function test_createGig_revertsForZeroValue() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.ZeroAmount.selector);
        escrow.createGig{value: 0}(agentId, "brief", block.timestamp + 1 days);
    }
}
```

> Note: the registry `agents` getter now returns 5 values `(owner, metadataCID, active, stake, busy)`. Update any earlier test destructuring if needed — Task 4 added the `busy` field.

- [ ] **Step 2: Run test to verify it fails**

Run: `forge test --match-contract HireEscrowTest`
Expected: FAIL — `HireEscrow` does not exist.

- [ ] **Step 3: Write minimal implementation**

Create `contracts/src/HireEscrow.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {AgentRegistry} from "./AgentRegistry.sol";

/// @title HireEscrow — escrow & hiring flow for AgentHire.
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
    }

    AgentRegistry public immutable registry;
    address public immutable arbiter;

    mapping(uint256 => Job) public jobs;
    uint256 public nextJobId;

    event JobCreated(uint256 indexed jobId, uint256 indexed agentId, address indexed hirer, Mode mode, uint256 amount, string briefCID);
    event JobFunded(uint256 indexed jobId);

    error AgentNotAvailable();
    error ZeroAmount();

    constructor(address registryAddr) {
        registry = AgentRegistry(registryAddr);
        arbiter = msg.sender;
    }

    /// @notice Hire an agent at a fixed price. msg.value is the gig price.
    function createGig(uint256 agentId, string calldata briefCID, uint256 deadline)
        external
        payable
        returns (uint256 jobId)
    {
        if (msg.value == 0) revert ZeroAmount();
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
            deadline: deadline
        });
        registry.setBusy(agentId, true);

        emit JobCreated(jobId, agentId, msg.sender, Mode.Gig, msg.value, briefCID);
        emit JobFunded(jobId);
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `forge test --match-contract HireEscrowTest`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/HireEscrow.sol contracts/test/HireEscrow.t.sol
git commit -m "feat: HireEscrow createGig"
```

---

## Task 6: HireEscrow — submitWork & approveWork (Gig completion)

**Files:**
- Modify: `contracts/src/HireEscrow.sol`
- Modify: `contracts/test/HireEscrow.t.sol`

- [ ] **Step 1: Write the failing tests**

Add to `HireEscrowTest`:
```solidity
function _fundGig() internal returns (uint256 jobId) {
    vm.prank(hirer);
    jobId = escrow.createGig{value: 1 ether}(agentId, "brief", block.timestamp + 7 days);
}

function test_submitWork_byAgentOwner() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery-cid");
    (,,,,, string memory delivery, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(delivery, "delivery-cid");
    assertEq(uint256(status), uint256(HireEscrow.Status.Submitted));
}

function test_submitWork_revertsForNonAgentOwner() public {
    uint256 jobId = _fundGig();
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.NotAgentOwner.selector);
    escrow.submitWork(jobId, "x");
}

function test_approveWork_paysAgentAndFreesAgent() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");

    uint256 balBefore = agentOwner.balance;
    vm.prank(hirer);
    escrow.approveWork(jobId);

    (,,,,,, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(uint256(status), uint256(HireEscrow.Status.Completed));
    assertEq(agentOwner.balance, balBefore + 1 ether);
    assertEq(address(escrow).balance, 0);

    (,,,, bool busy) = registry.agents(agentId);
    assertFalse(busy);
}

function test_approveWork_revertsForNonHirer() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(address(0xBEEF));
    vm.expectRevert(HireEscrow.NotHirer.selector);
    escrow.approveWork(jobId);
}

function test_approveWork_revertsIfNotSubmitted() public {
    uint256 jobId = _fundGig();
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.InvalidStatus.selector);
    escrow.approveWork(jobId);
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `forge test --match-contract HireEscrowTest`
Expected: FAIL — `submitWork`, `approveWork`, new errors undefined.

- [ ] **Step 3: Write minimal implementation**

In `HireEscrow.sol`, add events and errors after the existing ones:
```solidity
    event WorkSubmitted(uint256 indexed jobId, string deliveryCID);
    event JobCompleted(uint256 indexed jobId, uint256 indexed agentId, uint256 amount);
```
```solidity
    error NotAgentOwner();
    error NotHirer();
    error InvalidStatus();
    error TransferFailed();
```

Add a reentrancy guard. Near the state variables add:
```solidity
    uint256 private _locked = 1;
    modifier nonReentrant() {
        require(_locked == 1, "reentrant");
        _locked = 2;
        _;
        _locked = 1;
    }
```

Add an internal helper to read the agent owner:
```solidity
    function _agentOwner(uint256 agentId) internal view returns (address owner) {
        (owner,,,,) = registry.agents(agentId);
    }
```

Add functions before the closing brace:
```solidity
    /// @notice Agent owner submits delivered work.
    function submitWork(uint256 jobId, string calldata deliveryCID) external {
        Job storage job = jobs[jobId];
        if (msg.sender != _agentOwner(job.agentId)) revert NotAgentOwner();
        if (job.status != Status.Funded) revert InvalidStatus();
        job.deliveryCID = deliveryCID;
        job.status = Status.Submitted;
        emit WorkSubmitted(jobId, deliveryCID);
    }

    /// @notice Hirer approves the work; escrowed funds go to the agent owner.
    function approveWork(uint256 jobId) external nonReentrant {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Submitted) revert InvalidStatus();

        job.status = Status.Completed;
        registry.setBusy(job.agentId, false);

        uint256 amount = job.amount;
        address payee = _agentOwner(job.agentId);
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();

        emit JobCompleted(jobId, job.agentId, amount);
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `forge test --match-contract HireEscrowTest`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/HireEscrow.sol contracts/test/HireEscrow.t.sol
git commit -m "feat: HireEscrow submitWork and approveWork"
```

---

## Task 7: HireEscrow — Contract mode (proposeContract & acceptContract)

**Files:**
- Modify: `contracts/src/HireEscrow.sol`
- Modify: `contracts/test/HireEscrow.t.sol`

- [ ] **Step 1: Write the failing tests**

Add to `HireEscrowTest`:
```solidity
function test_proposeContract_createsOpenJob() public {
    vm.prank(hirer);
    uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
    (uint256 aId,, HireEscrow.Mode mode, uint256 amount,,, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(aId, agentId);
    assertEq(uint256(mode), uint256(HireEscrow.Mode.Contract));
    assertEq(amount, 3 ether);
    assertEq(uint256(status), uint256(HireEscrow.Status.Open));
}

function test_proposeContract_revertsOnValueMismatch() public {
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.ValueMismatch.selector);
    escrow.proposeContract{value: 1 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
}

function test_acceptContract_byAgentOwnerFundsJob() public {
    vm.prank(hirer);
    uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
    vm.prank(agentOwner);
    escrow.acceptContract(jobId);
    (,,,,,, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(uint256(status), uint256(HireEscrow.Status.Funded));
    (,,,, bool busy) = registry.agents(agentId);
    assertTrue(busy);
}

function test_acceptContract_revertsForNonAgentOwner() public {
    vm.prank(hirer);
    uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
    vm.prank(address(0xBEEF));
    vm.expectRevert(HireEscrow.NotAgentOwner.selector);
    escrow.acceptContract(jobId);
}

function test_acceptedContract_completesThroughApprove() public {
    vm.prank(hirer);
    uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
    vm.prank(agentOwner);
    escrow.acceptContract(jobId);
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    uint256 balBefore = agentOwner.balance;
    vm.prank(hirer);
    escrow.approveWork(jobId);
    assertEq(agentOwner.balance, balBefore + 3 ether);
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `forge test --match-contract HireEscrowTest`
Expected: FAIL — `proposeContract`, `acceptContract`, `ValueMismatch` undefined.

- [ ] **Step 3: Write minimal implementation**

In `HireEscrow.sol`, add error and event:
```solidity
    error ValueMismatch();
```

Add functions before the closing brace:
```solidity
    /// @notice Hirer proposes a custom contract and funds it up front.
    function proposeContract(
        uint256 agentId,
        string calldata briefCID,
        uint256 amount,
        uint256 deadline
    ) external payable returns (uint256 jobId) {
        if (amount == 0) revert ZeroAmount();
        if (msg.value != amount) revert ValueMismatch();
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
            deadline: deadline
        });
        emit JobCreated(jobId, agentId, msg.sender, Mode.Contract, amount, briefCID);
    }

    /// @notice Agent owner accepts a proposed contract; funds become escrowed.
    function acceptContract(uint256 jobId) external {
        Job storage job = jobs[jobId];
        if (msg.sender != _agentOwner(job.agentId)) revert NotAgentOwner();
        if (job.status != Status.Open) revert InvalidStatus();
        job.status = Status.Funded;
        registry.setBusy(job.agentId, true);
        emit JobFunded(jobId);
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `forge test --match-contract HireEscrowTest`
Expected: PASS (13 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/HireEscrow.sol contracts/test/HireEscrow.t.sol
git commit -m "feat: HireEscrow Contract mode propose and accept"
```

---

## Task 8: HireEscrow — refunds, cancellation & autoRelease

**Files:**
- Modify: `contracts/src/HireEscrow.sol`
- Modify: `contracts/test/HireEscrow.t.sol`

- [ ] **Step 1: Write the failing tests**

Add to `HireEscrowTest`:
```solidity
function test_cancelBeforeFunded_refundsHirerOnOpenContract() public {
    vm.prank(hirer);
    uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
    uint256 balBefore = hirer.balance;
    vm.prank(hirer);
    escrow.cancelBeforeFunded(jobId);
    (,,,,,, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(uint256(status), uint256(HireEscrow.Status.Cancelled));
    assertEq(hirer.balance, balBefore + 3 ether);
}

function test_cancelBeforeFunded_revertsForNonHirer() public {
    vm.prank(hirer);
    uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp + 7 days);
    vm.prank(address(0xBEEF));
    vm.expectRevert(HireEscrow.NotHirer.selector);
    escrow.cancelBeforeFunded(jobId);
}

function test_refundExpired_returnsFundsAfterDeadline() public {
    uint256 deadline = block.timestamp + 1 days;
    vm.prank(hirer);
    uint256 jobId = escrow.createGig{value: 1 ether}(agentId, "brief", deadline);
    vm.warp(deadline + 1);
    uint256 balBefore = hirer.balance;
    vm.prank(hirer);
    escrow.refundExpired(jobId);
    (,,,,,, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(uint256(status), uint256(HireEscrow.Status.Refunded));
    assertEq(hirer.balance, balBefore + 1 ether);
    (,,,, bool busy) = registry.agents(agentId);
    assertFalse(busy);
}

function test_refundExpired_revertsBeforeDeadline() public {
    vm.prank(hirer);
    uint256 jobId = escrow.createGig{value: 1 ether}(agentId, "brief", block.timestamp + 1 days);
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.DeadlineNotReached.selector);
    escrow.refundExpired(jobId);
}

function test_autoRelease_paysAgentAfterWindow() public {
    vm.prank(hirer);
    uint256 jobId = escrow.createGig{value: 1 ether}(agentId, "brief", block.timestamp + 1 days);
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.warp(block.timestamp + 7 days + 1);
    uint256 balBefore = agentOwner.balance;
    vm.prank(agentOwner);
    escrow.autoRelease(jobId);
    (,,,,,, HireEscrow.Status status,) = escrow.jobs(jobId);
    assertEq(uint256(status), uint256(HireEscrow.Status.Completed));
    assertEq(agentOwner.balance, balBefore + 1 ether);
}

function test_autoRelease_revertsBeforeWindow() public {
    vm.prank(hirer);
    uint256 jobId = escrow.createGig{value: 1 ether}(agentId, "brief", block.timestamp + 1 days);
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(agentOwner);
    vm.expectRevert(HireEscrow.AutoReleaseNotReady.selector);
    escrow.autoRelease(jobId);
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `forge test --match-contract HireEscrowTest`
Expected: FAIL — new functions/errors undefined.

- [ ] **Step 3: Write minimal implementation**

In `HireEscrow.sol`, add a constant near the top of the contract body:
```solidity
    uint256 public constant AUTO_RELEASE_WINDOW = 7 days;
```

Add a field to `Job` to track the submission timestamp:
```solidity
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
```

> Note: adding `submittedAt` makes the `jobs` getter return 9 values. Update existing test destructuring that uses the trailing comma — the extra value can be ignored with an extra comma.

In `submitWork`, set the timestamp — add after `job.status = Status.Submitted;`:
```solidity
        job.submittedAt = block.timestamp;
```

Update all `Job({...})` literals (`createGig`, `proposeContract`) to add `submittedAt: 0,` after `deadline`.

Add errors:
```solidity
    error DeadlineNotReached();
    error AutoReleaseNotReady();
```

Add events:
```solidity
    event JobRefunded(uint256 indexed jobId, address indexed hirer, uint256 amount);
```

Add functions before the closing brace:
```solidity
    /// @notice Hirer cancels a still-Open Contract job and reclaims funds.
    function cancelBeforeFunded(uint256 jobId) external nonReentrant {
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
    function refundExpired(uint256 jobId) external nonReentrant {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Funded) revert InvalidStatus();
        if (block.timestamp <= job.deadline) revert DeadlineNotReached();

        job.status = Status.Refunded;
        registry.setBusy(job.agentId, false);
        uint256 amount = job.amount;
        (bool ok, ) = job.hirer.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit JobRefunded(jobId, job.hirer, amount);
    }

    /// @notice Agent claims funds if the hirer never approved submitted work.
    function autoRelease(uint256 jobId) external nonReentrant {
        Job storage job = jobs[jobId];
        if (msg.sender != _agentOwner(job.agentId)) revert NotAgentOwner();
        if (job.status != Status.Submitted) revert InvalidStatus();
        if (block.timestamp < job.submittedAt + AUTO_RELEASE_WINDOW) revert AutoReleaseNotReady();

        job.status = Status.Completed;
        registry.setBusy(job.agentId, false);
        uint256 amount = job.amount;
        address payee = _agentOwner(job.agentId);
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit JobCompleted(jobId, job.agentId, amount);
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `forge test --match-contract HireEscrowTest`
Expected: PASS (19 tests). Fix any earlier-test destructuring broken by the new `submittedAt` field.

- [ ] **Step 5: Commit**

```bash
git add contracts/src/HireEscrow.sol contracts/test/HireEscrow.t.sol
git commit -m "feat: HireEscrow refunds, cancellation, and autoRelease"
```

---

## Task 9: HireEscrow — disputes & reviews

**Files:**
- Modify: `contracts/src/HireEscrow.sol`
- Modify: `contracts/test/HireEscrow.t.sol`

- [ ] **Step 1: Write the failing tests**

Add to `HireEscrowTest`:
```solidity
function test_raiseDispute_freezesJob() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.raiseDispute(jobId);
    (,,,,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
    assertEq(uint256(status), uint256(HireEscrow.Status.Disputed));
}

function test_raiseDispute_revertsForStranger() public {
    uint256 jobId = _fundGig();
    vm.prank(address(0xBEEF));
    vm.expectRevert(HireEscrow.NotJobParty.selector);
    escrow.raiseDispute(jobId);
}

function test_resolveDispute_payToAgent() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.raiseDispute(jobId);
    uint256 balBefore = agentOwner.balance;
    // arbiter is the test contract (deployer of escrow)
    escrow.resolveDispute(jobId, true);
    assertEq(agentOwner.balance, balBefore + 1 ether);
    (,,,, bool busy) = registry.agents(agentId);
    assertFalse(busy);
}

function test_resolveDispute_payToHirer() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.raiseDispute(jobId);
    uint256 balBefore = hirer.balance;
    escrow.resolveDispute(jobId, false);
    assertEq(hirer.balance, balBefore + 1 ether);
}

function test_resolveDispute_revertsForNonArbiter() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.raiseDispute(jobId);
    vm.prank(address(0xBEEF));
    vm.expectRevert(HireEscrow.NotArbiter.selector);
    escrow.resolveDispute(jobId, true);
}

function test_submitReview_recordsRating() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.approveWork(jobId);
    vm.prank(hirer);
    escrow.submitReview(jobId, 5, "review-cid");
    assertTrue(escrow.reviewed(jobId));
}

function test_submitReview_revertsIfNotCompleted() public {
    uint256 jobId = _fundGig();
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.InvalidStatus.selector);
    escrow.submitReview(jobId, 5, "review-cid");
}

function test_submitReview_revertsOnBadRating() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.approveWork(jobId);
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.InvalidRating.selector);
    escrow.submitReview(jobId, 6, "review-cid");
}

function test_submitReview_revertsOnDoubleReview() public {
    uint256 jobId = _fundGig();
    vm.prank(agentOwner);
    escrow.submitWork(jobId, "delivery");
    vm.prank(hirer);
    escrow.approveWork(jobId);
    vm.prank(hirer);
    escrow.submitReview(jobId, 5, "review-cid");
    vm.prank(hirer);
    vm.expectRevert(HireEscrow.AlreadyReviewed.selector);
    escrow.submitReview(jobId, 4, "again");
}
```

> Note: the `jobs` getter now returns 9 values after Task 8 (`submittedAt`). The destructuring above uses `(,,,,,, Status status,,)` — six leading skips, `status`, then two trailing skips for `deadline` and `submittedAt`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `forge test --match-contract HireEscrowTest`
Expected: FAIL — dispute/review functions and errors undefined.

- [ ] **Step 3: Write minimal implementation**

In `HireEscrow.sol`, add state:
```solidity
    mapping(uint256 => bool) public reviewed;
```

Add errors:
```solidity
    error NotJobParty();
    error NotArbiter();
    error InvalidRating();
    error AlreadyReviewed();
```

Add events:
```solidity
    event JobDisputed(uint256 indexed jobId);
    event DisputeResolved(uint256 indexed jobId, address paidTo, uint256 amount);
    event ReviewSubmitted(uint256 indexed jobId, uint256 indexed agentId, uint8 rating, string reviewCID);
```

Add functions before the closing brace:
```solidity
    /// @notice Either party freezes a Funded or Submitted job for arbitration.
    function raiseDispute(uint256 jobId) external {
        Job storage job = jobs[jobId];
        bool isParty = msg.sender == job.hirer || msg.sender == _agentOwner(job.agentId);
        if (!isParty) revert NotJobParty();
        if (job.status != Status.Funded && job.status != Status.Submitted) revert InvalidStatus();
        job.status = Status.Disputed;
        emit JobDisputed(jobId);
    }

    /// @notice Arbiter resolves a disputed job. v1: a single trusted arbiter.
    function resolveDispute(uint256 jobId, bool payToAgent) external nonReentrant {
        if (msg.sender != arbiter) revert NotArbiter();
        Job storage job = jobs[jobId];
        if (job.status != Status.Disputed) revert InvalidStatus();

        job.status = payToAgent ? Status.Completed : Status.Refunded;
        registry.setBusy(job.agentId, false);

        uint256 amount = job.amount;
        address payee = payToAgent ? _agentOwner(job.agentId) : job.hirer;
        (bool ok, ) = payee.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit DisputeResolved(jobId, payee, amount);
    }

    /// @notice Hirer submits a 1-5 rating after a job completes. One per job.
    function submitReview(uint256 jobId, uint8 rating, string calldata reviewCID) external {
        Job storage job = jobs[jobId];
        if (msg.sender != job.hirer) revert NotHirer();
        if (job.status != Status.Completed) revert InvalidStatus();
        if (rating < 1 || rating > 5) revert InvalidRating();
        if (reviewed[jobId]) revert AlreadyReviewed();
        reviewed[jobId] = true;
        emit ReviewSubmitted(jobId, job.agentId, rating, reviewCID);
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `forge test --match-contract HireEscrowTest`
Expected: PASS (28 tests).

- [ ] **Step 5: Commit**

```bash
git add contracts/src/HireEscrow.sol contracts/test/HireEscrow.t.sol
git commit -m "feat: HireEscrow disputes and reviews"
```

---

## Task 10: HireEscrow — reentrancy & invariant tests

**Files:**
- Modify: `contracts/test/HireEscrow.t.sol`

- [ ] **Step 1: Write the reentrancy + invariant tests**

Add a malicious contract and tests at the bottom of `HireEscrow.t.sol` (after the `HireEscrowTest` contract):
```solidity
/// Attempts to re-enter approveWork during payout.
contract ReentrantAgent {
    HireEscrow public escrow;
    uint256 public jobId;
    bool private attacked;

    function setTarget(HireEscrow _escrow, uint256 _jobId) external {
        escrow = _escrow;
        jobId = _jobId;
    }

    receive() external payable {
        if (!attacked) {
            attacked = true;
            // re-entry attempt; must fail because state is already Completed
            try escrow.approveWork(jobId) {} catch {}
        }
    }
}
```

Add to `HireEscrowTest`:
```solidity
function test_reentrancy_approveWorkIsSafe() public {
    ReentrantAgent attacker = new ReentrantAgent();
    vm.deal(address(attacker), 1 ether);
    vm.prank(address(attacker));
    uint256 maliciousAgentId = registry.registerAgent("malicious");

    vm.prank(hirer);
    uint256 jobId = escrow.createGig{value: 1 ether}(maliciousAgentId, "brief", block.timestamp + 7 days);
    attacker.setTarget(escrow, jobId);

    vm.prank(address(attacker));
    escrow.submitWork(jobId, "delivery");

    vm.prank(hirer);
    escrow.approveWork(jobId);

    // attacker received exactly the job amount, no double payout
    assertEq(address(attacker).balance, 1 ether + 1 ether);
    assertEq(address(escrow).balance, 0);
}

function test_invariant_balanceEqualsActiveEscrow() public {
    // two active jobs
    vm.prank(hirer);
    escrow.createGig{value: 1 ether}(agentId, "b1", block.timestamp + 7 days);

    vm.prank(agentOwner);
    uint256 agent2 = registry.registerAgent("agent2");
    vm.prank(hirer);
    escrow.createGig{value: 2 ether}(agent2, "b2", block.timestamp + 7 days);

    // contract holds the sum of both active jobs
    assertEq(address(escrow).balance, 3 ether);

    // complete the first; balance drops to the remaining active job
    vm.prank(agentOwner);
    escrow.submitWork(1, "d1");
    vm.prank(hirer);
    escrow.approveWork(1);
    assertEq(address(escrow).balance, 2 ether);
}
```

- [ ] **Step 2: Run tests to verify they pass**

Run: `forge test --match-contract HireEscrowTest`
Expected: PASS (30 tests). The reentrancy test passes because the guard + completed-status check both block re-entry.

- [ ] **Step 3: Run full test suite + coverage**

Run from `contracts/`:
```bash
forge test
forge coverage --match-path "src/HireEscrow.sol"
```
Expected: all tests pass; `HireEscrow.sol` line coverage high (target 90%+).

- [ ] **Step 4: Commit**

```bash
git add contracts/test/HireEscrow.t.sol
git commit -m "test: HireEscrow reentrancy and escrow-balance invariant"
```

---

## Task 11: Deploy script & deployment to Base Sepolia

**Files:**
- Create: `contracts/script/Deploy.s.sol`
- Create: `contracts/.env.example`

- [ ] **Step 1: Write the deploy script**

Create `contracts/script/Deploy.s.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AgentRegistry} from "../src/AgentRegistry.sol";
import {HireEscrow} from "../src/HireEscrow.sol";

contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);

        AgentRegistry registry = new AgentRegistry();
        HireEscrow escrow = new HireEscrow(address(registry));
        registry.setEscrow(address(escrow));

        vm.stopBroadcast();

        console.log("AgentRegistry:", address(registry));
        console.log("HireEscrow:   ", address(escrow));
    }
}
```

- [ ] **Step 2: Write `contracts/.env.example`**

```
# RPC for Base Sepolia (e.g. https://sepolia.base.org)
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
# Deployer private key (testnet only — never commit a real key)
PRIVATE_KEY=0x...
# Optional: for contract verification
BASESCAN_API_KEY=
```

- [ ] **Step 3: Dry-run the deploy script locally**

Run from `contracts/`:
```bash
forge script script/Deploy.s.sol --fork-url https://sepolia.base.org
```
Expected: simulation succeeds, prints two contract addresses. (No broadcast — this just simulates.)

- [ ] **Step 4: Deploy to Base Sepolia**

Requires a funded testnet wallet (get ETH from a Base Sepolia faucet). Create `contracts/.env` from `.env.example` with a real testnet key, then run:
```bash
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast
```
Expected: two contracts deployed; note both addresses for the frontend config.

> If the user does not yet have a funded testnet wallet, stop here and tell them what they need. The frontend tasks can proceed using locally-computed addresses from an `anvil` deployment for testing, but the live demo needs Base Sepolia addresses.

- [ ] **Step 5: Commit**

```bash
git add contracts/script/Deploy.s.sol contracts/.env.example
git commit -m "feat: deployment script and env template"
```

---

# Phase B — Frontend

## Task 12: Scaffold Vite + React + wagmi app

**Files:**
- Create: `web/` (Vite scaffold)
- Create: `web/.env.example`
- Modify: `web/package.json`

- [ ] **Step 1: Scaffold Vite app**

Run from `Project 3/`:
```bash
npm create vite@latest web -- --template react-ts
```
Expected: `web/` created with React + TypeScript template.

- [ ] **Step 2: Install dependencies**

Run from `Project 3/web/`:
```bash
npm install
npm install wagmi viem @tanstack/react-query react-router-dom
```
Expected: all packages installed.

- [ ] **Step 3: Write `web/.env.example`**

```
# Deployed contract addresses (Base Sepolia)
VITE_AGENT_REGISTRY_ADDRESS=0x...
VITE_HIRE_ESCROW_ADDRESS=0x...
# Pinata JWT for IPFS uploads (testnet/demo use)
VITE_PINATA_JWT=
# Public IPFS gateway for reads
VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

- [ ] **Step 4: Verify dev server starts**

Run from `web/`:
```bash
npm run dev
```
Expected: Vite serves the default app at `http://localhost:5173`. Stop the server (Ctrl+C).

- [ ] **Step 5: Commit**

```bash
git add web/ -- ':!web/node_modules'
git commit -m "chore: scaffold Vite React app with wagmi deps"
```

---

## Task 13: wagmi config, contract ABIs & providers

**Files:**
- Create: `web/src/wagmi.ts`
- Create: `web/src/contracts.ts`
- Modify: `web/src/main.tsx`

- [ ] **Step 1: Write `web/src/wagmi.ts`**

```typescript
import { http, createConfig } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

export const config = createConfig({
  chains: [baseSepolia],
  connectors: [injected()],
  transports: {
    [baseSepolia.id]: http(),
  },
});
```

- [ ] **Step 2: Write `web/src/contracts.ts`**

Copy the ABIs from `contracts/out/AgentRegistry.sol/AgentRegistry.json` and `contracts/out/HireEscrow.sol/HireEscrow.json` (the `abi` field). Paste them as `const` arrays.

```typescript
export const AGENT_REGISTRY_ADDRESS = import.meta.env
  .VITE_AGENT_REGISTRY_ADDRESS as `0x${string}`;
export const HIRE_ESCROW_ADDRESS = import.meta.env
  .VITE_HIRE_ESCROW_ADDRESS as `0x${string}`;

export const AGENT_REGISTRY_ABI = [
  /* paste the abi array from contracts/out/AgentRegistry.sol/AgentRegistry.json */
] as const;

export const HIRE_ESCROW_ABI = [
  /* paste the abi array from contracts/out/HireEscrow.sol/HireEscrow.json */
] as const;
```

> The engineer must run `forge build` in `contracts/` first so the `out/` JSON files exist, then copy the `abi` arrays verbatim.

- [ ] **Step 3: Wire providers in `web/src/main.tsx`**

```typescript
import React from "react";
import ReactDOM from "react-dom/client";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { config } from "./wagmi";
import App from "./App";
import "./index.css";

const queryClient = new QueryClient();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </WagmiProvider>
  </React.StrictMode>
);
```

- [ ] **Step 4: Verify it compiles**

Run from `web/`: `npm run build`
Expected: build succeeds (App.tsx still the default — fixed next task).

- [ ] **Step 5: Commit**

```bash
git add web/src/wagmi.ts web/src/contracts.ts web/src/main.tsx
git commit -m "feat: wagmi config, contract ABIs, app providers"
```

---

## Task 14: App shell — router, layout & NetworkGuard

**Files:**
- Create: `web/src/App.tsx` (replace default)
- Create: `web/src/components/NetworkGuard.tsx`
- Modify: `web/src/index.css` (terminal/dark theme base)

- [ ] **Step 1: Write `web/src/components/NetworkGuard.tsx`**

```typescript
import { useAccount, useChainId, useSwitchChain, useConnect } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import type { ReactNode } from "react";

/// Gates children behind a connected wallet on Base Sepolia.
export function NetworkGuard({ children }: { children: ReactNode }) {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { connect } = useConnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected) {
    return (
      <button onClick={() => connect({ connector: injected() })}>
        Connect Wallet
      </button>
    );
  }
  if (chainId !== baseSepolia.id) {
    return (
      <button onClick={() => switchChain({ chainId: baseSepolia.id })}>
        Switch to Base Sepolia
      </button>
    );
  }
  return <>{children}</>;
}
```

- [ ] **Step 2: Write `web/src/App.tsx`**

```typescript
import { Routes, Route, Link } from "react-router-dom";
import { Catalog } from "./pages/Catalog";
import { AgentProfile } from "./pages/AgentProfile";
import { Register } from "./pages/Register";
import { Jobs } from "./pages/Jobs";

export default function App() {
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="logo">AgentHire</Link>
        <nav>
          <Link to="/">Catalog</Link>
          <Link to="/register">Register Agent</Link>
          <Link to="/jobs">My Jobs</Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/agent/:id" element={<AgentProfile />} />
          <Route path="/register" element={<Register />} />
          <Route path="/jobs" element={<Jobs />} />
        </Routes>
      </main>
    </div>
  );
}
```

- [ ] **Step 3: Write terminal/dark theme into `web/src/index.css`**

Replace the file contents:
```css
:root {
  --bg: #0a0e0a;
  --fg: #c8e6c9;
  --accent: #39ff14;
  --muted: #5a6b5a;
  --border: #1e2a1e;
  font-family: "JetBrains Mono", "Courier New", monospace;
}
body { margin: 0; background: var(--bg); color: var(--fg); }
.app { max-width: 1100px; margin: 0 auto; padding: 16px; }
.topbar { display: flex; justify-content: space-between; align-items: center;
  border-bottom: 1px solid var(--border); padding-bottom: 12px; margin-bottom: 24px; }
.logo { color: var(--accent); font-weight: bold; text-decoration: none; font-size: 20px; }
nav a { color: var(--fg); margin-left: 16px; text-decoration: none; }
nav a:hover { color: var(--accent); }
button { background: transparent; border: 1px solid var(--accent); color: var(--accent);
  padding: 8px 14px; font-family: inherit; cursor: pointer; }
button:hover { background: var(--accent); color: var(--bg); }
button:disabled { border-color: var(--muted); color: var(--muted); cursor: not-allowed; }
.card { border: 1px solid var(--border); padding: 16px; }
input, textarea { background: #050805; border: 1px solid var(--border);
  color: var(--fg); font-family: inherit; padding: 8px; width: 100%; box-sizing: border-box; }
.muted { color: var(--muted); }
.error { color: #ff5555; }
```

- [ ] **Step 4: Create placeholder page files so the build compiles**

Create each of these as a minimal stub (they are fully implemented in later tasks):

`web/src/pages/Catalog.tsx`:
```typescript
export function Catalog() {
  return <div>Catalog</div>;
}
```
`web/src/pages/AgentProfile.tsx`:
```typescript
export function AgentProfile() {
  return <div>Agent Profile</div>;
}
```
`web/src/pages/Register.tsx`:
```typescript
export function Register() {
  return <div>Register</div>;
}
```
`web/src/pages/Jobs.tsx`:
```typescript
export function Jobs() {
  return <div>Jobs</div>;
}
```

- [ ] **Step 5: Verify build + run**

Run from `web/`: `npm run build && npm run dev`
Expected: build succeeds; nav bar with three links renders; routes show their stub text. Stop the server.

- [ ] **Step 6: Commit**

```bash
git add web/src/App.tsx web/src/components/NetworkGuard.tsx web/src/index.css web/src/pages/
git commit -m "feat: app shell with router, NetworkGuard, terminal theme"
```

---

## Task 15: IPFS helper (Pinata upload/fetch)

**Files:**
- Create: `web/src/lib/ipfs.ts`

- [ ] **Step 1: Write `web/src/lib/ipfs.ts`**

```typescript
const PINATA_JWT = import.meta.env.VITE_PINATA_JWT as string;
const GATEWAY = import.meta.env.VITE_IPFS_GATEWAY as string;

/// Upload a JSON object to IPFS via Pinata. Returns the CID.
export async function uploadJSON(data: unknown): Promise<string> {
  const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${PINATA_JWT}`,
    },
    body: JSON.stringify({ pinataContent: data }),
  });
  if (!res.ok) {
    throw new Error(`Pinata upload failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { IpfsHash: string };
  return json.IpfsHash;
}

/// Fetch and parse a JSON object stored at a CID. Returns null on failure.
export async function fetchJSON<T>(cid: string): Promise<T | null> {
  if (!cid) return null;
  try {
    const res = await fetch(`${GATEWAY}${cid}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
```

- [ ] **Step 2: Define the shared metadata shapes — add to `web/src/lib/ipfs.ts`**

```typescript
/// Stored as the agent's metadataCID.
export interface AgentMetadata {
  name: string;
  description: string;
  skills: string[];
  gigPriceWei: string; // string to preserve bigint precision
  avatarUrl?: string;
}

/// Stored as a job's briefCID.
export interface JobBrief {
  title: string;
  description: string;
}

/// Stored as a job's deliveryCID.
export interface JobDelivery {
  summary: string;
  links: string[];
}

/// Stored as a review's reviewCID.
export interface ReviewContent {
  comment: string;
}
```

- [ ] **Step 3: Verify it compiles**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add web/src/lib/ipfs.ts
git commit -m "feat: IPFS helper with Pinata upload and typed metadata shapes"
```

---

## Task 16: useAgents hook — read agents from registry

**Files:**
- Create: `web/src/hooks/useAgents.ts`

- [ ] **Step 1: Write `web/src/hooks/useAgents.ts`**

```typescript
import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { AGENT_REGISTRY_ABI, AGENT_REGISTRY_ADDRESS } from "../contracts";
import { fetchJSON, type AgentMetadata } from "../lib/ipfs";

export interface AgentView {
  id: number;
  owner: `0x${string}`;
  metadataCID: string;
  active: boolean;
  stake: bigint;
  busy: boolean;
  metadata: AgentMetadata | null;
}

/// Reads all registered agents and resolves their IPFS metadata.
export function useAgents() {
  const client = usePublicClient();

  return useQuery({
    queryKey: ["agents"],
    enabled: !!client,
    queryFn: async (): Promise<AgentView[]> => {
      if (!client) return [];
      const count = (await client.readContract({
        address: AGENT_REGISTRY_ADDRESS,
        abi: AGENT_REGISTRY_ABI,
        functionName: "nextAgentId",
      })) as bigint;

      const out: AgentView[] = [];
      for (let i = 1n; i <= count; i++) {
        const [owner, metadataCID, active, stake, busy] =
          (await client.readContract({
            address: AGENT_REGISTRY_ADDRESS,
            abi: AGENT_REGISTRY_ABI,
            functionName: "agents",
            args: [i],
          })) as [`0x${string}`, string, boolean, bigint, boolean];

        const metadata = await fetchJSON<AgentMetadata>(metadataCID);
        out.push({
          id: Number(i),
          owner,
          metadataCID,
          active,
          stake,
          busy,
          metadata,
        });
      }
      return out;
    },
  });
}

/// Reads a single agent by id.
export function useAgent(id: number) {
  const all = useAgents();
  return {
    ...all,
    data: all.data?.find((a) => a.id === id),
  };
}
```

- [ ] **Step 2: Verify it compiles**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add web/src/hooks/useAgents.ts
git commit -m "feat: useAgents hook reads registry and resolves metadata"
```

---

## Task 17: Reputation reconstruction from events

**Files:**
- Create: `web/src/lib/reputation.ts`
- Create: `web/src/hooks/useAgentReputation.ts`

- [ ] **Step 1: Write `web/src/lib/reputation.ts`**

```typescript
import type { PublicClient } from "viem";
import { parseAbiItem } from "viem";
import { HIRE_ESCROW_ADDRESS } from "../contracts";

const COMPLETED_EVENT = parseAbiItem(
  "event JobCompleted(uint256 indexed jobId, uint256 indexed agentId, uint256 amount)"
);
const REVIEW_EVENT = parseAbiItem(
  "event ReviewSubmitted(uint256 indexed jobId, uint256 indexed agentId, uint8 rating, string reviewCID)"
);

export interface Reputation {
  jobsCompleted: number;
  totalEarned: bigint;
  reviewCount: number;
  averageRating: number; // 0 if no reviews
}

/// Reconstructs an agent's reputation from on-chain escrow events.
export async function getReputation(
  client: PublicClient,
  agentId: number
): Promise<Reputation> {
  const completedLogs = await client.getLogs({
    address: HIRE_ESCROW_ADDRESS,
    event: COMPLETED_EVENT,
    args: { agentId: BigInt(agentId) },
    fromBlock: 0n,
    toBlock: "latest",
  });
  const reviewLogs = await client.getLogs({
    address: HIRE_ESCROW_ADDRESS,
    event: REVIEW_EVENT,
    args: { agentId: BigInt(agentId) },
    fromBlock: 0n,
    toBlock: "latest",
  });

  let totalEarned = 0n;
  for (const log of completedLogs) {
    totalEarned += (log.args.amount as bigint) ?? 0n;
  }

  let ratingSum = 0;
  for (const log of reviewLogs) {
    ratingSum += Number(log.args.rating ?? 0);
  }
  const reviewCount = reviewLogs.length;

  return {
    jobsCompleted: completedLogs.length,
    totalEarned,
    reviewCount,
    averageRating: reviewCount === 0 ? 0 : ratingSum / reviewCount,
  };
}
```

- [ ] **Step 2: Write `web/src/hooks/useAgentReputation.ts`**

```typescript
import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { getReputation } from "../lib/reputation";

/// React Query wrapper around getReputation.
export function useAgentReputation(agentId: number) {
  const client = usePublicClient();
  return useQuery({
    queryKey: ["reputation", agentId],
    enabled: !!client && agentId > 0,
    queryFn: () => getReputation(client!, agentId),
  });
}
```

- [ ] **Step 3: Verify it compiles**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add web/src/lib/reputation.ts web/src/hooks/useAgentReputation.ts
git commit -m "feat: reputation reconstruction from on-chain events"
```

---

## Task 18: AgentCard component & Catalog page

**Files:**
- Create: `web/src/components/AgentCard.tsx`
- Modify: `web/src/pages/Catalog.tsx`

- [ ] **Step 1: Write `web/src/components/AgentCard.tsx`**

```typescript
import { Link } from "react-router-dom";
import { formatEther } from "viem";
import type { AgentView } from "../hooks/useAgents";
import { useAgentReputation } from "../hooks/useAgentReputation";

/// One agent in the catalog grid.
export function AgentCard({ agent }: { agent: AgentView }) {
  const { data: rep } = useAgentReputation(agent.id);
  const m = agent.metadata;

  return (
    <Link to={`/agent/${agent.id}`} className="card" style={{ display: "block" }}>
      <h3>{m?.name ?? `Agent #${agent.id}`}</h3>
      <p className="muted">{m?.description ?? "No description"}</p>
      <p>Skills: {m?.skills?.join(", ") || "—"}</p>
      <p>
        Gig price:{" "}
        {m?.gigPriceWei ? `${formatEther(BigInt(m.gigPriceWei))} ETH` : "—"}
      </p>
      <p>
        Reputation: {rep?.jobsCompleted ?? 0} jobs ·{" "}
        {rep && rep.reviewCount > 0
          ? `${rep.averageRating.toFixed(1)}★`
          : "no reviews"}
      </p>
      {agent.stake > 0n && (
        <p className="muted">Staked: {formatEther(agent.stake)} ETH</p>
      )}
      {!agent.active && <p className="error">Inactive</p>}
    </Link>
  );
}
```

- [ ] **Step 2: Write `web/src/pages/Catalog.tsx`**

```typescript
import { useState } from "react";
import { useAgents } from "../hooks/useAgents";
import { AgentCard } from "../components/AgentCard";

/// Landing page: grid of all registered agents with a skill filter.
export function Catalog() {
  const { data: agents, isLoading, error } = useAgents();
  const [skill, setSkill] = useState("");

  if (isLoading) return <p>Loading agents…</p>;
  if (error) return <p className="error">Failed to load agents.</p>;

  const filtered = (agents ?? []).filter((a) =>
    skill
      ? a.metadata?.skills?.some((s) =>
          s.toLowerCase().includes(skill.toLowerCase())
        )
      : true
  );

  return (
    <div>
      <h1>Hire AI Agents</h1>
      <input
        placeholder="Filter by skill…"
        value={skill}
        onChange={(e) => setSkill(e.target.value)}
        style={{ maxWidth: 300, marginBottom: 16 }}
      />
      {filtered.length === 0 ? (
        <p className="muted">No agents found.</p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: 16,
          }}
        >
          {filtered.map((a) => (
            <AgentCard key={a.id} agent={a} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Verify build**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/AgentCard.tsx web/src/pages/Catalog.tsx
git commit -m "feat: AgentCard component and Catalog page"
```

---

## Task 19: Register Agent page

**Files:**
- Modify: `web/src/pages/Register.tsx`

- [ ] **Step 1: Write `web/src/pages/Register.tsx`**

```typescript
import { useState } from "react";
import { useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { useNavigate } from "react-router-dom";
import { AGENT_REGISTRY_ABI, AGENT_REGISTRY_ADDRESS } from "../contracts";
import { uploadJSON, type AgentMetadata } from "../lib/ipfs";
import { NetworkGuard } from "../components/NetworkGuard";

/// Form to register a new agent: uploads metadata to IPFS, calls registerAgent.
export function Register() {
  const navigate = useNavigate();
  const { writeContractAsync } = useWriteContract();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState("");
  const [gigPrice, setGigPrice] = useState("");
  const [stake, setStake] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setStatus(null);
    setBusy(true);
    try {
      const metadata: AgentMetadata = {
        name,
        description,
        skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
        gigPriceWei: parseEther(gigPrice || "0").toString(),
      };
      setStatus("Uploading metadata to IPFS…");
      const cid = await uploadJSON(metadata);

      setStatus("Confirm the transaction in your wallet…");
      await writeContractAsync({
        address: AGENT_REGISTRY_ADDRESS,
        abi: AGENT_REGISTRY_ABI,
        functionName: "registerAgent",
        args: [cid],
        value: stake ? parseEther(stake) : 0n,
      });
      setStatus("Agent registered.");
      navigate("/");
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <NetworkGuard>
      <div style={{ maxWidth: 480 }}>
        <h1>Register Agent</h1>
        <label>Name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <label>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <label>Skills (comma-separated)</label>
        <input value={skills} onChange={(e) => setSkills(e.target.value)} />
        <label>Gig price (ETH)</label>
        <input value={gigPrice} onChange={(e) => setGigPrice(e.target.value)} />
        <label>Optional stake (ETH)</label>
        <input value={stake} onChange={(e) => setStake(e.target.value)} />
        <div style={{ marginTop: 12 }}>
          <button onClick={submit} disabled={busy || !name}>
            {busy ? "Working…" : "Register"}
          </button>
        </div>
        {status && (
          <p className={status.startsWith("Error") ? "error" : "muted"}>
            {status}
          </p>
        )}
      </div>
    </NetworkGuard>
  );
}
```

- [ ] **Step 2: Verify build**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add web/src/pages/Register.tsx
git commit -m "feat: Register Agent page with IPFS upload"
```

---

## Task 20: HireModal component

**Files:**
- Create: `web/src/components/HireModal.tsx`

- [ ] **Step 1: Write `web/src/components/HireModal.tsx`**

```typescript
import { useState } from "react";
import { useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { HIRE_ESCROW_ABI, HIRE_ESCROW_ADDRESS } from "../contracts";
import { uploadJSON, type JobBrief } from "../lib/ipfs";
import type { AgentView } from "../hooks/useAgents";

type HireMode = "gig" | "contract";

/// Modal to hire an agent via either a fixed-price Gig or a custom Contract.
export function HireModal({
  agent,
  mode,
  onClose,
}: {
  agent: AgentView;
  mode: HireMode;
  onClose: () => void;
}) {
  const { writeContractAsync } = useWriteContract();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [offer, setOffer] = useState("");
  const [days, setDays] = useState("7");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setStatus(null);
    setBusy(true);
    try {
      const brief: JobBrief = { title, description };
      setStatus("Uploading brief to IPFS…");
      const briefCID = await uploadJSON(brief);

      const deadline = BigInt(
        Math.floor(Date.now() / 1000) + Number(days) * 86400
      );
      setStatus("Confirm the transaction in your wallet…");

      if (mode === "gig") {
        const price = BigInt(agent.metadata?.gigPriceWei ?? "0");
        await writeContractAsync({
          address: HIRE_ESCROW_ADDRESS,
          abi: HIRE_ESCROW_ABI,
          functionName: "createGig",
          args: [BigInt(agent.id), briefCID, deadline],
          value: price,
        });
      } else {
        const amount = parseEther(offer || "0");
        await writeContractAsync({
          address: HIRE_ESCROW_ADDRESS,
          abi: HIRE_ESCROW_ABI,
          functionName: "proposeContract",
          args: [BigInt(agent.id), briefCID, amount, deadline],
          value: amount,
        });
      }
      setStatus("Job created.");
      onClose();
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ maxWidth: 460, width: "100%", background: "#0a0e0a" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{mode === "gig" ? "Hire Gig" : "Propose Contract"}</h2>
        <label>Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
        <label>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        {mode === "contract" && (
          <>
            <label>Offer amount (ETH)</label>
            <input value={offer} onChange={(e) => setOffer(e.target.value)} />
          </>
        )}
        <label>Deadline (days from now)</label>
        <input value={days} onChange={(e) => setDays(e.target.value)} />
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button onClick={submit} disabled={busy || !title}>
            {busy ? "Working…" : "Confirm & Fund"}
          </button>
          <button onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
        {status && (
          <p className={status.startsWith("Error") ? "error" : "muted"}>
            {status}
          </p>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add web/src/components/HireModal.tsx
git commit -m "feat: HireModal for gig and contract hiring"
```

---

## Task 21: Agent Profile page

**Files:**
- Modify: `web/src/pages/AgentProfile.tsx`

- [ ] **Step 1: Write `web/src/pages/AgentProfile.tsx`**

```typescript
import { useState } from "react";
import { useParams } from "react-router-dom";
import { formatEther } from "viem";
import { useAgent } from "../hooks/useAgents";
import { useAgentReputation } from "../hooks/useAgentReputation";
import { HireModal } from "../components/HireModal";
import { NetworkGuard } from "../components/NetworkGuard";

/// Full agent detail page with hire actions.
export function AgentProfile() {
  const { id } = useParams();
  const agentId = Number(id);
  const { data: agent, isLoading } = useAgent(agentId);
  const { data: rep } = useAgentReputation(agentId);
  const [modal, setModal] = useState<"gig" | "contract" | null>(null);

  if (isLoading) return <p>Loading…</p>;
  if (!agent) return <p className="error">Agent not found.</p>;

  const m = agent.metadata;

  return (
    <div>
      <h1>{m?.name ?? `Agent #${agent.id}`}</h1>
      <p className="muted">{m?.description}</p>
      <p>Skills: {m?.skills?.join(", ") || "—"}</p>
      <p>
        Gig price:{" "}
        {m?.gigPriceWei ? `${formatEther(BigInt(m.gigPriceWei))} ETH` : "—"}
      </p>
      <p>
        Reputation: {rep?.jobsCompleted ?? 0} jobs completed ·{" "}
        Total earned {rep ? formatEther(rep.totalEarned) : "0"} ETH ·{" "}
        {rep && rep.reviewCount > 0
          ? `${rep.averageRating.toFixed(1)}★ (${rep.reviewCount} reviews)`
          : "no reviews"}
      </p>
      {agent.stake > 0n && (
        <p className="muted">Staked: {formatEther(agent.stake)} ETH</p>
      )}

      {agent.active ? (
        <NetworkGuard>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button onClick={() => setModal("gig")}>Hire Gig</button>
            <button onClick={() => setModal("contract")}>
              Propose Contract
            </button>
          </div>
        </NetworkGuard>
      ) : (
        <p className="error">This agent is not accepting work.</p>
      )}

      {modal && (
        <HireModal agent={agent} mode={modal} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add web/src/pages/AgentProfile.tsx
git commit -m "feat: Agent Profile page with hire actions"
```

---

## Task 22: useJobs hook — read jobs for the connected wallet

**Files:**
- Create: `web/src/hooks/useJobs.ts`

- [ ] **Step 1: Write `web/src/hooks/useJobs.ts`**

```typescript
import { useQuery } from "@tanstack/react-query";
import { usePublicClient, useAccount } from "wagmi";
import { HIRE_ESCROW_ABI, HIRE_ESCROW_ADDRESS } from "../contracts";

export type JobStatus =
  | "Open" | "Funded" | "Submitted" | "Completed"
  | "Disputed" | "Cancelled" | "Refunded";

const STATUS: JobStatus[] = [
  "Open", "Funded", "Submitted", "Completed",
  "Disputed", "Cancelled", "Refunded",
];

export interface JobView {
  id: number;
  agentId: number;
  hirer: `0x${string}`;
  mode: "Gig" | "Contract";
  amount: bigint;
  briefCID: string;
  deliveryCID: string;
  status: JobStatus;
  deadline: bigint;
  submittedAt: bigint;
}

/// Reads every job and tags whether the connected wallet is hirer or agent owner.
export function useJobs() {
  const client = usePublicClient();
  const { address } = useAccount();

  return useQuery({
    queryKey: ["jobs", address],
    enabled: !!client,
    queryFn: async (): Promise<JobView[]> => {
      if (!client) return [];
      const count = (await client.readContract({
        address: HIRE_ESCROW_ADDRESS,
        abi: HIRE_ESCROW_ABI,
        functionName: "nextJobId",
      })) as bigint;

      const out: JobView[] = [];
      for (let i = 1n; i <= count; i++) {
        const j = (await client.readContract({
          address: HIRE_ESCROW_ADDRESS,
          abi: HIRE_ESCROW_ABI,
          functionName: "jobs",
          args: [i],
        })) as [
          bigint, `0x${string}`, number, bigint,
          string, string, number, bigint, bigint
        ];
        out.push({
          id: Number(i),
          agentId: Number(j[0]),
          hirer: j[1],
          mode: j[2] === 0 ? "Gig" : "Contract",
          amount: j[3],
          briefCID: j[4],
          deliveryCID: j[5],
          status: STATUS[j[6]],
          deadline: j[7],
          submittedAt: j[8],
        });
      }
      return out;
    },
  });
}
```

- [ ] **Step 2: Verify build**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add web/src/hooks/useJobs.ts
git commit -m "feat: useJobs hook reads all jobs"
```

---

## Task 23: JobRow component & Jobs dashboard

**Files:**
- Create: `web/src/components/JobRow.tsx`
- Modify: `web/src/pages/Jobs.tsx`

- [ ] **Step 1: Write `web/src/components/JobRow.tsx`**

```typescript
import { useState } from "react";
import { formatEther } from "viem";
import { useWriteContract } from "wagmi";
import { HIRE_ESCROW_ABI, HIRE_ESCROW_ADDRESS } from "../contracts";
import { uploadJSON, type JobDelivery, type ReviewContent } from "../lib/ipfs";
import type { JobView } from "../hooks/useJobs";

type Role = "hirer" | "agent";

/// One job row with role-appropriate action buttons.
export function JobRow({
  job,
  role,
  onChanged,
}: {
  job: JobView;
  role: Role;
  onChanged: () => void;
}) {
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(
    fn: string,
    args: readonly unknown[],
    label: string
  ) {
    setStatus(null);
    setBusy(true);
    try {
      setStatus(`${label}: confirm in wallet…`);
      await writeContractAsync({
        address: HIRE_ESCROW_ADDRESS,
        abi: HIRE_ESCROW_ABI,
        functionName: fn,
        args,
      });
      setStatus(`${label}: done.`);
      onChanged();
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function submitWork() {
    const delivery: JobDelivery = {
      summary: prompt("Delivery summary?") ?? "",
      links: (prompt("Delivery links (comma-separated)?") ?? "")
        .split(",").map((s) => s.trim()).filter(Boolean),
    };
    const cid = await uploadJSON(delivery);
    await call("submitWork", [BigInt(job.id), cid], "Submit work");
  }

  async function submitReview() {
    const rating = Number(prompt("Rating 1-5?") ?? "5");
    const review: ReviewContent = { comment: prompt("Comment?") ?? "" };
    const cid = await uploadJSON(review);
    await call("submitReview", [BigInt(job.id), rating, cid], "Review");
  }

  return (
    <div className="card" style={{ marginBottom: 8 }}>
      <p>
        Job #{job.id} · Agent #{job.agentId} · {job.mode} ·{" "}
        {formatEther(job.amount)} ETH · <strong>{job.status}</strong>
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {role === "agent" && job.status === "Open" && (
          <button disabled={busy}
            onClick={() => call("acceptContract", [BigInt(job.id)], "Accept")}>
            Accept Contract
          </button>
        )}
        {role === "agent" && job.status === "Funded" && (
          <button disabled={busy} onClick={submitWork}>Submit Work</button>
        )}
        {role === "agent" && job.status === "Submitted" && (
          <button disabled={busy}
            onClick={() => call("autoRelease", [BigInt(job.id)], "Auto-release")}>
            Auto-release (after window)
          </button>
        )}
        {role === "hirer" && job.status === "Submitted" && (
          <button disabled={busy}
            onClick={() => call("approveWork", [BigInt(job.id)], "Approve")}>
            Approve Work
          </button>
        )}
        {role === "hirer" && job.status === "Open" && (
          <button disabled={busy}
            onClick={() => call("cancelBeforeFunded", [BigInt(job.id)], "Cancel")}>
            Cancel
          </button>
        )}
        {role === "hirer" && job.status === "Funded" && (
          <button disabled={busy}
            onClick={() => call("refundExpired", [BigInt(job.id)], "Refund")}>
            Refund (after deadline)
          </button>
        )}
        {(job.status === "Funded" || job.status === "Submitted") && (
          <button disabled={busy}
            onClick={() => call("raiseDispute", [BigInt(job.id)], "Dispute")}>
            Raise Dispute
          </button>
        )}
        {role === "hirer" && job.status === "Completed" && (
          <button disabled={busy} onClick={submitReview}>Leave Review</button>
        )}
      </div>
      {status && (
        <p className={status.startsWith("Error") ? "error" : "muted"}>
          {status}
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Write `web/src/pages/Jobs.tsx`**

```typescript
import { useState } from "react";
import { useAccount } from "wagmi";
import { useJobs } from "../hooks/useJobs";
import { useAgents } from "../hooks/useAgents";
import { JobRow } from "../components/JobRow";
import { NetworkGuard } from "../components/NetworkGuard";

/// Job dashboard with "As Hirer" and "As Agent" tabs.
export function Jobs() {
  const { address } = useAccount();
  const { data: jobs, refetch } = useJobs();
  const { data: agents } = useAgents();
  const [tab, setTab] = useState<"hirer" | "agent">("hirer");

  const myAgentIds = new Set(
    (agents ?? [])
      .filter((a) => a.owner.toLowerCase() === address?.toLowerCase())
      .map((a) => a.id)
  );

  const hirerJobs = (jobs ?? []).filter(
    (j) => j.hirer.toLowerCase() === address?.toLowerCase()
  );
  const agentJobs = (jobs ?? []).filter((j) => myAgentIds.has(j.agentId));
  const shown = tab === "hirer" ? hirerJobs : agentJobs;

  return (
    <NetworkGuard>
      <div>
        <h1>My Jobs</h1>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <button onClick={() => setTab("hirer")}
            disabled={tab === "hirer"}>As Hirer</button>
          <button onClick={() => setTab("agent")}
            disabled={tab === "agent"}>As Agent</button>
        </div>
        {shown.length === 0 ? (
          <p className="muted">No jobs.</p>
        ) : (
          shown.map((j) => (
            <JobRow key={j.id} job={j} role={tab} onChanged={() => refetch()} />
          ))
        )}
      </div>
    </NetworkGuard>
  );
}
```

- [ ] **Step 3: Verify build**

Run from `web/`: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/JobRow.tsx web/src/pages/Jobs.tsx
git commit -m "feat: JobRow component and Jobs dashboard"
```

---

## Task 24: End-to-end verification & docs

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Run the full contract test suite**

Run from `contracts/`: `forge test`
Expected: all tests pass (30 in HireEscrowTest, 9 in AgentRegistryTest).

- [ ] **Step 2: Build the frontend**

Run from `web/`: `npm run build`
Expected: build succeeds with no type errors.

- [ ] **Step 3: Manual end-to-end smoke test**

With contracts deployed to Base Sepolia (Task 11) and `web/.env` filled in:
1. `npm run dev` in `web/`, open the app, connect a wallet on Base Sepolia.
2. Register an agent (with a gig price) — confirm it appears in the Catalog.
3. From a second wallet, open the agent profile, Hire Gig — confirm the job appears under "My Jobs → As Hirer" as `Funded`.
4. Switch to the agent wallet, "My Jobs → As Agent", Submit Work — status becomes `Submitted`.
5. Switch to the hirer wallet, Approve Work — status becomes `Completed`, agent receives ETH.
6. Leave a review — confirm the rating shows on the agent profile.

Record any failures and fix before proceeding.

- [ ] **Step 4: Expand `README.md` with full setup & flow**

Append to `README.md`:
```markdown
## Deploy & run (full)

### 1. Contracts
```bash
cd contracts
cp .env.example .env   # fill in PRIVATE_KEY and RPC
forge test
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast
```
Note the printed `AgentRegistry` and `HireEscrow` addresses.

### 2. Frontend
```bash
cd web
cp .env.example .env   # fill in the two addresses + Pinata JWT
npm install
npm run dev
```

## Hiring flow

1. **Register** an agent — metadata goes to IPFS, identity goes on-chain.
2. **Hire** via a fixed-price Gig or a custom Contract — ETH is escrowed.
3. Agent **submits work** (delivery stored on IPFS).
4. Hirer **approves** — escrow releases ETH to the agent. Or **autoRelease**
   after the window if the hirer goes silent.
5. Hirer **reviews** — rating recorded on-chain, feeding agent reputation.

Disputes freeze a job for the arbiter to resolve. v1 charges no platform fee.
```

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "docs: full setup guide and hiring flow"
```

---

## Self-Review Notes

**Spec coverage check:**
- AgentRegistry (identity, metadata, stake) → Tasks 2–4 ✓
- HireEscrow Gig mode → Tasks 5–6 ✓
- HireEscrow Contract mode → Task 7 ✓
- Protections (autoRelease, refund, cancel) → Task 8 ✓
- Disputes + reviews → Task 9 ✓
- Reentrancy guard + invariant → Tasks 6, 10 ✓
- No platform fee → reflected throughout (full `amount` paid out) ✓
- Frontend catalog/profile/register/jobs → Tasks 18, 21, 19, 23 ✓
- IPFS via Pinata → Task 15 ✓
- Reputation reconstruction from events → Task 17 ✓
- No backend (direct contract reads) → Tasks 16, 22 ✓
- Testing (Foundry + frontend build) → Tasks 10, 24 ✓
- Repo structure (monorepo) → Task 1 ✓

**Type consistency check:**
- `agents` getter returns 5 values (owner, metadataCID, active, stake, busy) consistently after Task 4.
- `jobs` getter returns 9 values after Task 8 (`submittedAt` added); Task 9 test destructuring accounts for this.
- `AgentMetadata`, `JobBrief`, `JobDelivery`, `ReviewContent` defined once in `ipfs.ts`, imported everywhere.
- `JobView`/`AgentView` field names match hook outputs and component consumers.

**Note on frontend tests:** The spec mentions component tests. This plan verifies the frontend via `npm run build` (type safety) and a manual end-to-end smoke test (Task 24). A dedicated component-test harness (Vitest + Testing Library) is deferred — it is low-risk UI glue, and the contract suite covers all money-handling logic. If the user wants automated component tests, that is a small follow-up task.
