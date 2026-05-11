// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";

contract VoterEligibility is Ownable {

    mapping(address => bool) private registeredVoters;
    mapping(address => mapping(uint256 => bool)) private hasVoted;

    event VoterRegistered(address indexed voter);
    event VoterDeregistered(address indexed voter);

    constructor() Ownable(msg.sender) {}

    function registerVoter(address voter) external onlyOwner {
        require(!registeredVoters[voter], "Voter already registered");
        registeredVoters[voter] = true;
        emit VoterRegistered(voter);
    }

    function registerVotersBatch(address[] calldata voters) external onlyOwner {
        for (uint256 i = 0; i < voters.length; i++) {
            if (!registeredVoters[voters[i]]) {
                registeredVoters[voters[i]] = true;
                emit VoterRegistered(voters[i]);
            }
        }
    }

    function isRegistered(address voter) external view returns (bool) {
        return registeredVoters[voter];
    }

    function hasVotedInElection(address voter, uint256 electionId)
        external view returns (bool)
    {
        return hasVoted[voter][electionId];
    }

    function markVoted(address voter, uint256 electionId) external onlyOwner {
        require(registeredVoters[voter], "Voter not registered");
        require(!hasVoted[voter][electionId], "Already voted");
        hasVoted[voter][electionId] = true;
    }

    function deregisterVoter(address voter) external onlyOwner {
        registeredVoters[voter] = false;
        emit VoterDeregistered(voter);
    }
}