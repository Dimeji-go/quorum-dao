import { expect } from "chai";
import { ethers } from "hardhat";
import { mine, time } from "@nomicfoundation/hardhat-network-helpers";

describe("QuorumDAO Governance Loop", function () {
  async function deployFixture() {
    const [deployer, alice, bob] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("QuorumToken");
    const token = await Token.deploy(deployer.address);
    await token.waitForDeployment();

    const minDelay = 3600n;
    const Timelock = await ethers.getContractFactory("QuorumTimelock");
    const timelock = await Timelock.deploy(
      minDelay,
      [],
      [ethers.ZeroAddress],
      deployer.address
    );
    await timelock.waitForDeployment();

    const totalSupply = await token.totalSupply();
    const proposalThreshold = totalSupply / 100n; // 1%
    const votingDelay = 1n;
    const votingPeriod = 20n;
    const quorumPercentage = 4n; // 4%

    const Governor = await ethers.getContractFactory("QuorumGovernor");
    const governor = await Governor.deploy(
      await token.getAddress(),
      await timelock.getAddress(),
      votingDelay,
      votingPeriod,
      proposalThreshold,
      quorumPercentage
    );
    await governor.waitForDeployment();

    await timelock.grantRole(await timelock.PROPOSER_ROLE(), await governor.getAddress());
    await timelock.grantRole(await timelock.CANCELLER_ROLE(), await governor.getAddress());
    await timelock.revokeRole(await timelock.DEFAULT_ADMIN_ROLE(), deployer.address);

    // Seed accounts & delegate
    await token.mint(alice.address, ethers.parseEther("50000"));
    await token.mint(bob.address, ethers.parseEther("25000"));
    await token.connect(deployer).delegate(deployer.address);
    await token.connect(alice).delegate(alice.address);
    await token.connect(bob).delegate(alice.address); // Bob delegates to Alice

    return { token, timelock, governor, deployer, alice, bob, minDelay, votingPeriod };
  }

  it("executes full loop: propose -> vote -> quorum -> queue -> timelock -> execute", async function () {
    const { token, timelock, governor, alice, bob, minDelay, votingPeriod } = await deployFixture();

    // Check transitive/delegated voting power: Alice has 50k + 25k = 75k
    expect(await token.getVotes(alice.address)).to.equal(ethers.parseEther("75000"));
    expect(await token.getVotes(bob.address)).to.equal(0n);

    // Proposal action: benign call to token.balanceOf(timelock)
    const target = await token.getAddress();
    const calldata = token.interface.encodeFunctionData("balanceOf", [await timelock.getAddress()]);
    const description = "# Treasury Check\nVerify timelock balance.";
    const descriptionHash = ethers.id(description);

    const tx = await governor.connect(alice).propose([target], [0n], [calldata], description);
    const receipt = await tx.wait();
    const event = receipt!.logs
      .map((l) => {
        try { return governor.interface.parseLog(l); } catch { return null; }
      })
      .find((e) => e?.name === "ProposalCreated");
    const proposalId = event!.args.proposalId;

    // Pending = 0
    expect(await governor.state(proposalId)).to.equal(0n);

    // Move past 1-block delay → Active = 1
    await mine(2);
    expect(await governor.state(proposalId)).to.equal(1n);

    // Alice casts For vote with 75,000 QRM (exceeds 4% quorum of 1,075,000 = 43,000 QRM)
    await governor.connect(alice).castVote(proposalId, 1);
    const [, forVotes] = await governor.proposalVotes(proposalId);
    expect(forVotes).to.equal(ethers.parseEther("75000"));

    // Move past voting period → Succeeded = 4
    await mine(Number(votingPeriod) + 1);
    expect(await governor.state(proposalId)).to.equal(4n);

    // Queue → Queued = 5
    await governor.queue([target], [0n], [calldata], descriptionHash);
    expect(await governor.state(proposalId)).to.equal(5n);

    // Advance past timelock delay
    await time.increase(Number(minDelay) + 1);

    // Execute → Executed = 7
    await governor.execute([target], [0n], [calldata], descriptionHash);
    expect(await governor.state(proposalId)).to.equal(7n);
  });

  it("rejects proposal creation below 1% threshold", async function () {
    const { token, governor, bob } = await deployFixture();
    const calldata = token.interface.encodeFunctionData("balanceOf", [bob.address]);
    await expect(
      governor.connect(bob).propose([await token.getAddress()], [0n], [calldata], "Low power")
    ).to.be.reverted;
  });
});
