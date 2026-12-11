import dotenv from "dotenv";
import fs from "fs";
import { fileURLToPath } from "url";

const backendEnvPath = fileURLToPath(new URL("../../.env", import.meta.url));

if (fs.existsSync(backendEnvPath)) {
    dotenv.config({
        path: backendEnvPath,
        override: process.env.NODE_ENV !== "production"
    });
}
