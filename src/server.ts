import "dotenv/config";
import { buildApp } from "./app";

const app = buildApp();

async function start() {
  try {
    await app.listen({
      port: 8080,
      host: "0.0.0.0",
    });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

start();