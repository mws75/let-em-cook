#!/usr/bin/env node
// Ticket CLI for the ticket-support-agent (see docs/Tickets_Implementation_Guide.md).
//
//   node scripts/tickets-cli.mjs list-ready
//   node scripts/tickets-cli.mjs start <id>
//   node scripts/tickets-cli.mjs complete <id> --commit <sha> --notes "<text>"
//   node scripts/tickets-cli.mjs block <id> --notes "<text>"
//
// Loads env like Next.js (.env.local, then .env; existing vars win) and uses
// the app's DATABASE_* connection settings. Stdout is JSON; errors go to
// stderr with exit code 1.

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import { CliError, parseArgs, runCommand } from "./tickets-cli-core.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = join(repoRoot, name);
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  loadEnv();

  const connection = await mysql.createConnection({
    host: process.env.DATABASE_HOST,
    user: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    ssl: { rejectUnauthorized: true }, // PlanetScale requires SSL
  });
  try {
    const result = await runCommand(
      (sql, params) => connection.execute(sql, params),
      parsed,
      { warn: (msg) => process.stderr.write(`${msg}\n`) },
    );
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  const message = error instanceof CliError ? error.message : `Error: ${error?.message ?? error}`;
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
