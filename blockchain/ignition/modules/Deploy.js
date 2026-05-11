const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("VotingModule", (m) => {
  const voterEligibility = m.contract("VoterEligibility");
  const electionRules = m.contract("ElectionRules");

  const votingRecord = m.contract("VotingRecord", [
    voterEligibility,
    electionRules,
  ]);

  return { voterEligibility, electionRules, votingRecord };
});
