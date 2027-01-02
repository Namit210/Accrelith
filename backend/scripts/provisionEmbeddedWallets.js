import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import { backfillInvestorEmbeddedWallets } from "../services/embeddedWalletService.js";

dotenv.config();

async function run() {
  try {
    await connectDB();
    const results = await backfillInvestorEmbeddedWallets();
    console.log(`Provisioned/verified embedded wallets for ${results.length} investor(s).`);
    for (const r of results) {
      console.log(`  - ${r.email}: ${r.walletAddress} (${r.created ? "created" : "restored"})`);
    }
  } catch (err) {
    console.error("Embedded wallet backfill failed:", err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

run();
