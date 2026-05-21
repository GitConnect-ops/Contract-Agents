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

    function _deadline() internal view returns (uint256) {
        return block.timestamp + 7 days;
    }

    function _fundGig() internal returns (uint256 jobId) {
        vm.prank(hirer);
        jobId = escrow.createGig{value: 1 ether}(agentId, "brief", _deadline());
    }

    // --- createGig ---

    function test_createGig_fundsJobAndMarksAgentBusy() public {
        vm.prank(hirer);
        uint256 jobId = escrow.createGig{value: 1 ether}(agentId, "brief-cid", _deadline());

        assertEq(jobId, 1);
        (uint256 aId, address h, HireEscrow.Mode mode, uint256 amount,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
        assertEq(aId, agentId);
        assertEq(h, hirer);
        assertEq(uint256(mode), uint256(HireEscrow.Mode.Gig));
        assertEq(amount, 1 ether);
        assertEq(uint256(status), uint256(HireEscrow.Status.Funded));
        assertEq(address(escrow).balance, 1 ether);

        assertTrue(registry.isBusy(agentId));
    }

    function test_createGig_revertsForInactiveAgent() public {
        vm.prank(agentOwner);
        registry.setActive(agentId, false);
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.AgentNotAvailable.selector);
        escrow.createGig{value: 1 ether}(agentId, "brief", _deadline());
    }

    function test_createGig_revertsForZeroValue() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.ZeroAmount.selector);
        escrow.createGig{value: 0}(agentId, "brief", _deadline());
    }

    function test_createGig_revertsForPastDeadline() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.InvalidDeadline.selector);
        escrow.createGig{value: 1 ether}(agentId, "brief", block.timestamp);
    }

    // --- submitWork / approveWork ---

    function test_submitWork_byAgentOwner() public {
        uint256 jobId = _fundGig();
        vm.prank(agentOwner);
        escrow.submitWork(jobId, "delivery-cid");
        (,,,,, string memory delivery, HireEscrow.Status status,,) = escrow.jobs(jobId);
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

        (,,,,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
        assertEq(uint256(status), uint256(HireEscrow.Status.Completed));
        assertEq(agentOwner.balance, balBefore + 1 ether);
        assertEq(address(escrow).balance, 0);

        assertFalse(registry.isBusy(agentId));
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

    // --- Contract mode ---

    function test_proposeContract_createsOpenJob() public {
        vm.prank(hirer);
        uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, _deadline());
        (uint256 aId,, HireEscrow.Mode mode, uint256 amount,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
        assertEq(aId, agentId);
        assertEq(uint256(mode), uint256(HireEscrow.Mode.Contract));
        assertEq(amount, 3 ether);
        assertEq(uint256(status), uint256(HireEscrow.Status.Open));
    }

    function test_proposeContract_revertsOnValueMismatch() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.ValueMismatch.selector);
        escrow.proposeContract{value: 1 ether}(agentId, "brief", 3 ether, _deadline());
    }

    function test_proposeContract_revertsForPastDeadline() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.InvalidDeadline.selector);
        escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, block.timestamp);
    }

    function test_acceptContract_byAgentOwnerFundsJob() public {
        vm.prank(hirer);
        uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, _deadline());
        vm.prank(agentOwner);
        escrow.acceptContract(jobId);
        (,,,,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
        assertEq(uint256(status), uint256(HireEscrow.Status.Funded));
        assertTrue(registry.isBusy(agentId));
    }

    function test_acceptContract_revertsForNonAgentOwner() public {
        vm.prank(hirer);
        uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, _deadline());
        vm.prank(address(0xBEEF));
        vm.expectRevert(HireEscrow.NotAgentOwner.selector);
        escrow.acceptContract(jobId);
    }

    function test_acceptedContract_completesThroughApprove() public {
        vm.prank(hirer);
        uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, _deadline());
        vm.prank(agentOwner);
        escrow.acceptContract(jobId);
        vm.prank(agentOwner);
        escrow.submitWork(jobId, "delivery");
        uint256 balBefore = agentOwner.balance;
        vm.prank(hirer);
        escrow.approveWork(jobId);
        assertEq(agentOwner.balance, balBefore + 3 ether);
    }

    // --- refunds / cancellation / autoRelease ---

    function test_cancelBeforeFunded_refundsHirerOnOpenContract() public {
        vm.prank(hirer);
        uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, _deadline());
        uint256 balBefore = hirer.balance;
        vm.prank(hirer);
        escrow.cancelBeforeFunded(jobId);
        (,,,,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
        assertEq(uint256(status), uint256(HireEscrow.Status.Cancelled));
        assertEq(hirer.balance, balBefore + 3 ether);
    }

    function test_cancelBeforeFunded_revertsForNonHirer() public {
        vm.prank(hirer);
        uint256 jobId = escrow.proposeContract{value: 3 ether}(agentId, "brief", 3 ether, _deadline());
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
        (,,,,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
        assertEq(uint256(status), uint256(HireEscrow.Status.Refunded));
        assertEq(hirer.balance, balBefore + 1 ether);
        assertFalse(registry.isBusy(agentId));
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
        (,,,,,, HireEscrow.Status status,,) = escrow.jobs(jobId);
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

    // --- disputes / reviews ---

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
        escrow.resolveDispute(jobId, true);
        assertEq(agentOwner.balance, balBefore + 1 ether);
        assertFalse(registry.isBusy(agentId));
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

    // --- job existence (H-1) ---

    function test_approveWork_revertsForNonexistentJob() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.JobNotFound.selector);
        escrow.approveWork(999);
    }

    function test_cancelBeforeFunded_revertsForNonexistentJob() public {
        vm.prank(hirer);
        vm.expectRevert(HireEscrow.JobNotFound.selector);
        escrow.cancelBeforeFunded(0);
    }

    function test_submitWork_revertsForNonexistentJob() public {
        vm.prank(agentOwner);
        vm.expectRevert(HireEscrow.JobNotFound.selector);
        escrow.submitWork(0, "x");
    }

    // --- multi-job busy tracking (C-1) ---

    function test_agentWithTwoActiveJobsStaysBusyUntilBothEnd() public {
        // two gigs to the same agent
        uint256 job1 = _fundGig();
        uint256 job2 = _fundGig();
        assertTrue(registry.isBusy(agentId));

        // complete the first
        vm.prank(agentOwner);
        escrow.submitWork(job1, "d1");
        vm.prank(hirer);
        escrow.approveWork(job1);
        // still busy — job2 is active
        assertTrue(registry.isBusy(agentId));

        // complete the second
        vm.prank(agentOwner);
        escrow.submitWork(job2, "d2");
        vm.prank(hirer);
        escrow.approveWork(job2);
        // now free
        assertFalse(registry.isBusy(agentId));
    }

    // --- reentrancy / invariant ---

    function test_reentrancy_approveWorkIsSafe() public {
        ReentrantAgent attacker = new ReentrantAgent();
        vm.deal(address(attacker), 1 ether);
        vm.prank(address(attacker));
        uint256 maliciousAgentId = registry.registerAgent("malicious");

        vm.prank(hirer);
        uint256 jobId = escrow.createGig{value: 1 ether}(maliciousAgentId, "brief", _deadline());
        attacker.setTarget(escrow, jobId);

        vm.prank(address(attacker));
        escrow.submitWork(jobId, "delivery");

        vm.prank(hirer);
        escrow.approveWork(jobId);

        assertEq(address(attacker).balance, 1 ether + 1 ether);
        assertEq(address(escrow).balance, 0);
    }

    function test_invariant_balanceEqualsActiveEscrow() public {
        vm.prank(hirer);
        escrow.createGig{value: 1 ether}(agentId, "b1", _deadline());

        vm.prank(agentOwner);
        uint256 agent2 = registry.registerAgent("agent2");
        vm.prank(hirer);
        escrow.createGig{value: 2 ether}(agent2, "b2", _deadline());

        assertEq(address(escrow).balance, 3 ether);

        vm.prank(agentOwner);
        escrow.submitWork(1, "d1");
        vm.prank(hirer);
        escrow.approveWork(1);
        assertEq(address(escrow).balance, 2 ether);
    }
}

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
            try escrow.approveWork(jobId) {} catch {}
        }
    }
}
