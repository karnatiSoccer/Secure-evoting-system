const hre = require("hardhat");

async function main() {
  console.log("Deploying contracts...");

  const VoterEligibility = await hre.ethers.getContractFactory("VoterEligibility");
  const eligibility = await VoterEligibility.deploy();
  await eligibility.waitForDeployment();
  console.log("VoterEligibility deployed to:", await eligibility.getAddress());

  const ElectionRules = await hre.ethers.getContractFactory("ElectionRules");
  const rules = await ElectionRules.deploy();
  await rules.waitForDeployment();
  console.log("ElectionRules deployed to:", await rules.getAddress());

  const VotingRecord = await hre.ethers.getContractFactory("VotingRecord");
  const record = await VotingRecord.deploy(
    await eligibility.getAddress(),
    await rules.getAddress()
  );
  await record.waitForDeployment();
  console.log("VotingRecord deployed to:", await record.getAddress());

  console.log("\n--- Copy these into your .env ---");
  console.log(`ELIGIBILITY_CONTRACT=${await eligibility.getAddress()}`);
  console.log(`RULES_CONTRACT=${await rules.getAddress()}`);
  console.log(`VOTING_RECORD_CONTRACT=${await record.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});