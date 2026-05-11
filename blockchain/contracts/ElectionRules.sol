// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";

contract ElectionRules is Ownable {

    struct Election {
        uint256 id;
        string  title;
        uint256 startTime;
        uint256 endTime;
        bool    exists;
        bool    cancelled;
    }

    mapping(uint256 => Election) public elections;
    uint256 public electionCount;

    event ElectionCreated(uint256 indexed id, string title, uint256 startTime, uint256 endTime);
    event ElectionCancelled(uint256 indexed id);

    constructor() Ownable(msg.sender) {}

    function createElection(
        string calldata title,
        uint256 startTime,
        uint256 endTime
    ) external onlyOwner returns (uint256) {
        require(startTime < endTime, "Invalid time range");
        require(endTime > block.timestamp, "Election already ended");

        electionCount++;
        elections[electionCount] = Election({
            id:        electionCount,
            title:     title,
            startTime: startTime,
            endTime:   endTime,
            exists:    true,
            cancelled: false
        });

        emit ElectionCreated(electionCount, title, startTime, endTime);
        return electionCount;
    }

    function isVotingOpen(uint256 electionId) external view returns (bool) {
        Election memory e = elections[electionId];
        return (
            e.exists &&
            !e.cancelled &&
            block.timestamp >= e.startTime &&
            block.timestamp <= e.endTime
        );
    }

    function getElection(uint256 electionId)
        external view
        returns (string memory title, uint256 startTime, uint256 endTime, bool cancelled)
    {
        Election memory e = elections[electionId];
        require(e.exists, "Election does not exist");
        return (e.title, e.startTime, e.endTime, e.cancelled);
    }

    function cancelElection(uint256 electionId) external onlyOwner {
        require(elections[electionId].exists, "Election does not exist");
        elections[electionId].cancelled = true;
        emit ElectionCancelled(electionId);
    }
}