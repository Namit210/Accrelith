const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Accrelith Permissioned ERC-3643-style Tokenization", function () {
  async function deployFixture() {
    const [admin, investorA, investorB, unverified, outsider] = await ethers.getSigners();

    const IdentityRegistry = await ethers.getContractFactory("AccrelithIdentityRegistry");
    const registry = await IdentityRegistry.deploy(admin.address);
    await registry.waitForDeployment();

    const TokenFactory = await ethers.getContractFactory("AccrelithTokenFactory");
    const factory = await TokenFactory.deploy(await registry.getAddress(), admin.address);
    await factory.waitForDeployment();

    const AuditAnchor = await ethers.getContractFactory("AccrelithAuditAnchor");
    const anchor = await AuditAnchor.deploy(admin.address);
    await anchor.waitForDeployment();

    // Register investorA (USA=840) and investorB (IND=356)
    await registry.registerIdentity(
      investorA.address,
      840,
      ethers.keccak256(ethers.toUtf8Bytes("kyc-investor-a"))
    );
    await registry.registerIdentity(
      investorB.address,
      356,
      ethers.keccak256(ethers.toUtf8Bytes("kyc-investor-b"))
    );

    return { admin, investorA, investorB, unverified, outsider, registry, factory, anchor };
  }

  it("enforces identity allowlist and wallet freeze", async function () {
    const { registry, investorA, unverified, outsider } = await deployFixture();

    expect(await registry.isVerified(investorA.address)).to.equal(true);
    expect(await registry.isVerified(unverified.address)).to.equal(false);

    await expect(
      registry.connect(outsider).registerIdentity(unverified.address, 840, ethers.ZeroHash)
    ).to.be.reverted;

    await registry.setFrozen(investorA.address, true);
    expect(await registry.isFrozen(investorA.address)).to.equal(true);
    expect(await registry.isVerified(investorA.address)).to.equal(false);

    await registry.setFrozen(investorA.address, false);
    expect(await registry.isVerified(investorA.address)).to.equal(true);
  });

  it("deploys a permissioned RWA token series via factory and prevents duplicates", async function () {
    const { factory, admin } = await deployFixture();
    const maxSupply = ethers.parseUnits("10000", 18);

    const tx = await factory.deployTokenSeries(
      "CRD-0042-V1-SIM1",
      "Austin Multifamily Bridge Loan",
      "CRD42V1",
      "CRD-0042",
      1,
      maxSupply,
      10000, // $100.00
      admin.address
    );
    await tx.wait();

    const tokenAddr = await factory.getTokenBySeriesCode("CRD-0042-V1-SIM1");
    expect(tokenAddr).to.not.equal(ethers.ZeroAddress);
    expect(await factory.getDeployedCount()).to.equal(1n);

    await expect(
      factory.deployTokenSeries(
        "CRD-0042-V1-SIM1",
        "Duplicate",
        "DUP",
        "CRD-0042",
        1,
        maxSupply,
        10000,
        admin.address
      )
    ).to.be.revertedWithCustomError(factory, "SeriesAlreadyDeployed");
  });

  it("mints, restricts transfers to verified wallets, respects freeze/pause, supports forcedTransfer & burn", async function () {
    const { factory, registry, admin, investorA, investorB, unverified } = await deployFixture();
    const maxSupply = ethers.parseUnits("1000", 18);

    await factory.deployTokenSeries(
      "CRD-0043-V1-S1",
      "Dallas Commercial Loan",
      "CRD43V1",
      "CRD-0043",
      1,
      maxSupply,
      10000,
      admin.address
    );
    const tokenAddr = await factory.getTokenBySeriesCode("CRD-0043-V1-S1");
    const token = await ethers.getContractAt("AccrelithRWAToken", tokenAddr);

    // Unverified mint rejected
    await expect(
      token.mint(unverified.address, ethers.parseUnits("10", 18))
    ).to.be.revertedWithCustomError(token, "RecipientNotVerified");

    // Verified mint succeeds
    await token.mint(investorA.address, ethers.parseUnits("100", 18));
    expect(await token.balanceOf(investorA.address)).to.equal(ethers.parseUnits("100", 18));

    // Cap enforcement
    await expect(
      token.mint(investorA.address, ethers.parseUnits("950", 18))
    ).to.be.revertedWithCustomError(token, "CapExceeded");

    // Transfer to unverified wallet rejected
    await expect(
      token.connect(investorA).transfer(unverified.address, ethers.parseUnits("10", 18))
    ).to.be.revertedWithCustomError(token, "RecipientNotVerified");

    // Transfer to verified wallet succeeds
    await token.connect(investorA).transfer(investorB.address, ethers.parseUnits("25", 18));
    expect(await token.balanceOf(investorB.address)).to.equal(ethers.parseUnits("25", 18));

    // Partial freeze enforcement
    await token.setFrozenBalance(investorA.address, ethers.parseUnits("60", 18));
    await expect(
      token.connect(investorA).transfer(investorB.address, ethers.parseUnits("20", 18))
    ).to.be.revertedWithCustomError(token, "InsufficientUnfrozenBalance");

    // Global freeze in identity registry blocks normal transfer
    await registry.setFrozen(investorA.address, true);
    await expect(
      token.connect(investorA).transfer(investorB.address, ethers.parseUnits("1", 18))
    ).to.be.revertedWithCustomError(token, "SenderFrozen");

    // Agent forcedTransfer still works for compliance recovery to a verified wallet
    await token.forcedTransfer(
      investorA.address,
      investorB.address,
      ethers.parseUnits("10", 18),
      "Compliance recovery"
    );
    expect(await token.balanceOf(investorB.address)).to.equal(ethers.parseUnits("35", 18));

    // Unfreeze investorA and test global pause
    await registry.setFrozen(investorA.address, false);
    await token.pause();
    await expect(
      token.connect(investorB).transfer(investorA.address, ethers.parseUnits("1", 18))
    ).to.be.revertedWithCustomError(token, "EnforcedPause");
    await token.unpause();

    // Agent burn works
    await token.burn(investorB.address, ethers.parseUnits("5", 18));
    expect(await token.balanceOf(investorB.address)).to.equal(ethers.parseUnits("30", 18));
    expect(await token.totalBurned()).to.equal(ethers.parseUnits("5", 18));
  });

  it("anchors and verifies tamper-evident audit hashes", async function () {
    const { anchor, admin, outsider } = await deployFixture();
    const docHash = ethers.sha256(ethers.toUtf8Bytes("Q4-2026-Austin-Servicing-Report.pdf"));

    await expect(
      anchor.connect(outsider).anchorRecord("CRD-0042", "REPORT_ANCHORED", docHash, "rep-1")
    ).to.be.reverted;

    await anchor.anchorRecord("CRD-0042", "REPORT_ANCHORED", docHash, "rep-1");

    const res = await anchor.verifyHash(docHash);
    expect(res.exists).to.equal(true);
    expect(res.dealCode).to.equal("CRD-0042");
    expect(res.eventType).to.equal("REPORT_ANCHORED");
    expect(res.submitter).to.equal(admin.address);

    await expect(
      anchor.anchorRecord("CRD-0042", "REPORT_ANCHORED", docHash, "dup")
    ).to.be.revertedWithCustomError(anchor, "HashAlreadyAnchored");

    const missing = await anchor.verifyHash(ethers.keccak256(ethers.toUtf8Bytes("other")));
    expect(missing.exists).to.equal(false);
  });
});
