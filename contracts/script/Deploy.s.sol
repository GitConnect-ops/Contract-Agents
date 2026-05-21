// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AgentRegistry} from "../src/AgentRegistry.sol";
import {HireEscrow} from "../src/HireEscrow.sol";

/// @notice Deploys AgentRegistry + HireEscrow and wires them together.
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
