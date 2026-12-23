
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import Deal from "./models/Deal.js";

dotenv.config();

const sampleDeals = [
  {
    dealCode: "CRD-0042",
    title: "Austin Multifamily Bridge Loan",
    borrowerName: "Accrelith Series 042 LLC",
    assetType: "multifamily",
    location: "Austin, Texas, USA",
    description:
      "A bridge loan for a 48-unit multifamily residential property in Austin, Texas.",
    targetAPY: 11.25,
    durationMonths: 18,
    minimumInvestment: 100,
    targetAmount: 1000000,
    fundedAmount: 780000,
    LTV: 58.4,
    status: "open",
  },
  {
    dealCode: "CRD-0043",
    title: "Dallas Commercial Property Loan",
    borrowerName: "Accrelith Series 043 LLC",
    assetType: "commercial",
    location: "Dallas, Texas, USA",
    description:
      "A commercial real estate financing opportunity backed by a commercial property.",
    targetAPY: 10.5,
    durationMonths: 24,
    minimumInvestment: 250,
    targetAmount: 1500000,
    fundedAmount: 900000,
    LTV: 62.5,
    status: "open",
  },
  {
    dealCode: "CRD-0044",
    title: "Phoenix Residential Development Loan",
    borrowerName: "Accrelith Series 044 LLC",
    assetType: "residential",
    location: "Phoenix, Arizona, USA",
    description:
      "Development financing for a residential property project in Phoenix.",
    targetAPY: 12.0,
    durationMonths: 12,
    minimumInvestment: 100,
    targetAmount: 800000,
    fundedAmount: 320000,
    LTV: 55.0,
    status: "open",
  },
];

const seedDeals = async () => {
  if (
    process.env.NODE_ENV === "production" &&
    !process.argv.includes("--force")
  ) {
    console.error(
      "Refusing to run seedDeals in production without --force flag."
    );
    process.exit(1);
  }

  try {
    await connectDB();

    // Avoid duplicate deals when running this script again.
    for (const deal of sampleDeals) {
      await Deal.updateOne(
        { dealCode: deal.dealCode },
        { $set: deal },
        { upsert: true, runValidators: true }
      );
    }

    console.log("Sample deals inserted successfully!");

  } catch (error) {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedDeals();
