import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "./index";

async function main() {
  try {
    await migrate(db, {
      migrationsFolder: "./src/db/migrations",
    });

    console.log("Database migrations completed successfully");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Database migration failed:", error);
  process.exit(1);
});
