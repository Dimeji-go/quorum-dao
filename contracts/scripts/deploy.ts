import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * Deploys QuorumToken (ERC-20Votes) → QuorumTimelock → QuorumGovernor,
 * wires timelock roles, seeds test accounts, self-delegates deployer votes,
 * and exports addresses + deployment metadata for the frontend.
 *
 * Usage:
 *   npx hardhat run scripts/deploy.ts --network sepolia
 *
 * Optional env vars:
 *   TIMELOCK_DELAY_SECONDS  (default: 3600 = 1 hour on Sepolia)
 *   VOTING_DELAY_BLOCKS     (default: 1 block)
 *   VOTING_PERIOD_BLOCKS    (default: 7200 blocks ≈ 1 day on Ethereum/Sepolia)
 *   QUORUM_PERCENTAGE       (default: 4 = 4% of total supply at snapshot)
 *   TEST_ACCOUNTS           comma-separated addresses to receive 50,000 QRM each
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Deploying QuorumDAO on "${network.name}" with deployer: ${deployer.address}`);

  const timelockDelay = BigInt(process.env.TIMELOCK_DELAY_SECONDS || "3600");
  const votingDelay = BigInt(process.env.VOTING_DELAY_BLOCKS || "1");
  const votingPeriod = BigInt(process.env.VOTING_PERIOD_BLOCKS || "7200");
  const quorumPercentage = BigInt(process.env.QUORUM_PERCENTAGE || "4");

  // 1. Deploy ERC-20Votes Token (1,000,000 QRM initial supply)
  const TokenFactory = await ethers.getContractFactory("QuorumToken");
  const token = await TokenFactory.deploy(deployer.address);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  const totalSupply = await token.totalSupply();
  // Proposal threshold = 1% of total supply
  const proposalThreshold = totalSupply / 100n;
  console.log(`QuorumToken deployed:    ${tokenAddress}`);

  // 2. Deploy TimelockController (separate contract)
  const TimelockFactory = await ethers.getContractFactory("QuorumTimelock");
  const timelock = await TimelockFactory.deploy(
    timelockDelay,
    [], // proposers added below
    [ethers.ZeroAddress], // anyone may execute once timelock expires
    deployer.address // temporary admin to wire roles
  );
  await timelock.waitForDeployment();
  const timelockAddress = await timelock.getAddress();
  console.log(`QuorumTimelock deployed: ${timelockAddress}`);

  // 3. Deploy Governor wired to token + timelock
  const GovernorFactory = await ethers.getContractFactory("QuorumGovernor");
  const governor = await GovernorFactory.deploy(
    tokenAddress,
    timelockAddress,
    votingDelay,
    votingPeriod,
    proposalThreshold,
    quorumPercentage
  );
  await governor.waitForDeployment();
  const governorAddress = await governor.getAddress();
  console.log(`QuorumGovernor deployed: ${governorAddress}`);

  // 4. Wire Timelock roles so only the Governor can propose/cancel
  const proposerRole = await timelock.PROPOSER_ROLE();
  const cancellerRole = await timelock.CANCELLER_ROLE();
  const adminRole = await timelock.DEFAULT_ADMIN_ROLE();

  await (await timelock.grantRole(proposerRole, governorAddress)).wait();
  await (await timelock.grantRole(cancellerRole, governorAddress)).wait();
  await (await timelock.revokeRole(adminRole, deployer.address)).wait();
  console.log("Timelock roles configured (deployer admin role revoked).");

  // 5. Optional: seed test accounts with voting tokens
  const testAccounts = (process.env.TEST_ACCOUNTS || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => ethers.isAddress(s));

  const seedAmount = ethers.parseEther("50000");
  for (const addr of testAccounts) {
    await (await token.mint(addr, seedAmount)).wait();
    console.log(`Minted 50,000 QRM to test account: ${addr}`);
  }

  // 6. Self-delegate deployer so deployer immediately holds effective voting power
  await (await token.delegate(deployer.address)).wait();
  console.log(`Deployer self-delegated. Votes: ${ethers.formatEther(await token.getVotes(deployer.address))} QRM`);

  // 7. Write deployment manifest
  const deployBlock = await ethers.provider.getBlockNumber();
  const manifest = {
    network: network.name,
    chainId: network.config.chainId ?? 11155111,
    deployBlock,
    deployedAt: new Date().toISOString(),
    contracts: {
      token: tokenAddress,
      timelock: timelockAddress,
      governor: governorAddress,
    },
    params: {
      timelockDelaySeconds: timelockDelay.toString(),
      votingDelayBlocks: votingDelay.toString(),
      votingPeriodBlocks: votingPeriod.toString(),
      proposalThreshold: proposalThreshold.toString(),
      quorumPercentage: quorumPercentage.toString(),
    },
  };

  const outDir = path.resolve(__dirname, "../../src/contracts");
  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, "deployment.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nDeployment manifest written to ${manifestPath}`);
  console.log("\nAdd these values to your .env file:");
  console.log(`VITE_TOKEN_ADDRESS=${tokenAddress}`);
  console.log(`VITE_TIMELOCK_ADDRESS=${timelockAddress}`);
  console.log(`VITE_GOVERNOR_ADDRESS=${governorAddress}`);
  console.log(`VITE_DEPLOY_BLOCK=${deployBlock}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
