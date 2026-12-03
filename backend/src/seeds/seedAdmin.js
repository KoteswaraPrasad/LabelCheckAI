import crypto from "crypto";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import User from "../models/User.js";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--email=")) {
      args.email = token.slice("--email=".length);
    } else if (token === "--email" && argv[i + 1]) {
      args.email = argv[++i];
    } else if (token.startsWith("--password=")) {
      args.password = token.slice("--password=".length);
    } else if (token === "--password" && argv[i + 1]) {
      args.password = argv[++i];
    } else if (token.startsWith("--name=")) {
      args.name = token.slice("--name=".length);
    } else if (token === "--name" && argv[i + 1]) {
      args.name = argv[++i];
    }
  }
  return args;
};

const generateStrongPassword = () => {
  // Generate a 14-character readable alphanumeric + symbol password
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
  const bytes = crypto.randomBytes(14);
  let pwd = "";
  for (let i = 0; i < 14; i += 1) {
    pwd += chars[bytes[i] % chars.length];
  }
  return pwd;
};

const seedAdmin = async () => {
  try {
    const cli = parseArgs(process.argv.slice(2));

    const email = (
      cli.email ||
      process.env.ADMIN_EMAIL ||
      "admin@labelcheck.ai"
    )
      .trim()
      .toLowerCase();

    const name = (
      cli.name ||
      process.env.ADMIN_NAME ||
      "LabelCheck Admin"
    ).trim();

    const explicitPassword = cli.password || process.env.ADMIN_PASSWORD;

    await connectDB();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      existingUser.role = "admin";
      existingUser.isActive = true;
      if (cli.name || process.env.ADMIN_NAME) {
        existingUser.name = name;
      }
      if (explicitPassword) {
        existingUser.password = await bcrypt.hash(explicitPassword, 12);
        if (!existingUser.authProvider) {
          existingUser.authProvider = "local";
        }
      }
      await existingUser.save();

      console.log("Admin privileges granted to existing account:");
      console.log(`  ID:       ${existingUser._id}`);
      console.log(`  Name:     ${existingUser.name}`);
      console.log(`  Email:    ${existingUser.email}`);
      console.log(`  Role:     ${existingUser.role}`);
      console.log(`  Provider: ${existingUser.authProvider || "local"}`);
    } else {
      const passwordToUse = explicitPassword || generateStrongPassword();
      const hashedPassword = await bcrypt.hash(passwordToUse, 12);

      const adminUser = await User.create({
        name,
        email,
        password: hashedPassword,
        authProvider: "local",
        role: "admin",
        isActive: true,
      });

      console.log("Created new Admin account successfully:");
      console.log(`  ID:       ${adminUser._id}`);
      console.log(`  Name:     ${adminUser.name}`);
      console.log(`  Email:    ${adminUser.email}`);
      console.log(`  Password: ${passwordToUse}`);
      console.log(`  Role:     ${adminUser.role}`);
    }
  } catch (error) {
    console.error("Failed to create/promote admin user:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
};

seedAdmin();
