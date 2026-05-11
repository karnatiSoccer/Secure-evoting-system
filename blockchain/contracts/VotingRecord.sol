// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./VoterEligibility.sol";
import "./ElectionRules.sol";

contract VotingRecord is Ownable {

    VoterEligibility public eligibilityContract;
    ElectionRules    public rulesContract;

    struct Vote {
        address voter;
        uint256 electionId;
        uint256 candidateId;
        uint256 timestamp;
    }

    mapping(uint256 => mapping(uint256 => uint256)) public voteCounts;
    Vote[] public votes;

    event VoteCast(
        address indexed voter,
        uint256 indexed electionId,
        uint256 indexed candidateId,
        uint256 timestamp
    );

    constructor(
        address _eligibilityContract,
        address _rulesContract
    ) Ownable(msg.sender) {
        eligibilityContract = VoterEligibility(_eligibilityContract);
        rulesContract       = ElectionRules(_rulesContract);
    }

    function castVote(uint256 electionId, uint256 candidateId) external {
        require(
            rulesContract.isVotingOpen(electionId),
            "Voting is not open for this election"
        );
        require(
            eligibilityContract.isRegistered(msg.sender),
            "Voter is not registered"
        );
        require(
            !eligibilityContract.hasVotedInElection(msg.sender, electionId),
            "Already voted in this election"
        );

        eligibilityContract.markVoted(msg.sender, electionId);
        voteCounts[electionId][candidateId]++;

        votes.push(Vote({
            voter:       msg.sender,
            electionId:  electionId,
            candidateId: candidateId,
            timestamp:   block.timestamp
        }));

        emit VoteCast(msg.sender, electionId, candidateId, block.timestamp);
    }

    function getVoteCount(uint256 electionId, uint256 candidateId)
        external view returns (uint256)
    {
        return voteCounts[electionId][candidateId];
    }

    function getTotalVotes(uint256 electionId, uint256[] calldata candidateIds)
        external view returns (uint256 total)
    {
        for (uint256 i = 0; i < candidateIds.length; i++) {
            total += voteCounts[electionId][candidateIds[i]];
        }
    }
}