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
        (address owner, string memory cid, bool active, uint256 stake, uint256 activeJobs) =
            registry.agents(id);
        assertEq(owner, alice);
        assertEq(cid, "cid-1");
        assertTrue(active);
        assertEq(stake, 1 ether);
        assertEq(activeJobs, 0);
    }

    function test_registerAgent_incrementsId() public {
        vm.prank(alice);
        uint256 first = registry.registerAgent("a");
        vm.prank(alice);
        uint256 second = registry.registerAgent("b");
        assertEq(first, 1);
        assertEq(second, 2);
    }

    function test_updateMetadata_byOwner() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent("old");
        vm.prank(alice);
        registry.updateMetadata(id, "new");
        (, string memory cid,,,) = registry.agents(id);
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
        (,, bool active,,) = registry.agents(id);
        assertFalse(active);

        vm.prank(address(0xBEEF));
        vm.expectRevert(AgentRegistry.NotAgentOwner.selector);
        registry.setActive(id, true);
    }

    function test_withdrawStake_byOwner() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent{value: 2 ether}("x");
        uint256 balBefore = alice.balance;
        vm.prank(alice);
        registry.withdrawStake(id, 1 ether);
        (,,, uint256 stake,) = registry.agents(id);
        assertEq(stake, 1 ether);
        assertEq(alice.balance, balBefore + 1 ether);
    }

    function test_withdrawStake_revertsWhenBusy() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent{value: 2 ether}("x");
        // simulate escrow marking the agent busy via an active job
        registry.setEscrow(address(this));
        registry.incrementJobs(id);
        vm.prank(alice);
        vm.expectRevert(AgentRegistry.AgentBusy.selector);
        registry.withdrawStake(id, 1 ether);
    }

    function test_incrementJobs_revertsForNonEscrow() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent("x");
        vm.prank(address(0xBEEF));
        vm.expectRevert(AgentRegistry.NotEscrow.selector);
        registry.incrementJobs(id);
    }

    function test_setEscrow_onlyDeployer() public {
        vm.prank(address(0xBEEF));
        vm.expectRevert(AgentRegistry.NotDeployer.selector);
        registry.setEscrow(address(0xBEEF));
    }

    function test_setEscrow_isOneTime() public {
        registry.setEscrow(address(0xE5C0));
        vm.expectRevert(AgentRegistry.EscrowAlreadySet.selector);
        registry.setEscrow(address(0xBEEF));
    }

    function test_jobCounter_busyTrackingAcrossMultipleJobs() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent{value: 1 ether}("x");
        registry.setEscrow(address(this));

        registry.incrementJobs(id);
        registry.incrementJobs(id);
        assertTrue(registry.isBusy(id));

        // one job ends — agent is still busy because another is active
        registry.decrementJobs(id);
        assertTrue(registry.isBusy(id));
        vm.prank(alice);
        vm.expectRevert(AgentRegistry.AgentBusy.selector);
        registry.withdrawStake(id, 1 ether);

        // last job ends — agent is free again
        registry.decrementJobs(id);
        assertFalse(registry.isBusy(id));
        vm.prank(alice);
        registry.withdrawStake(id, 1 ether);
        (,,, uint256 stake,) = registry.agents(id);
        assertEq(stake, 0);
    }

    function test_decrementJobs_revertsWhenNoActiveJobs() public {
        vm.prank(alice);
        uint256 id = registry.registerAgent("x");
        registry.setEscrow(address(this));
        vm.expectRevert(AgentRegistry.NoActiveJobs.selector);
        registry.decrementJobs(id);
    }
}
