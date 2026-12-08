import "dotenv/config";
import { createApp } from "./src/app.js";
import { loadConfig } from "./src/config/env.js";

const config = loadConfig();
const app = createApp({ config });

const server = app.listen(config.port, () => {
  console.log(
    `Microservicio Agente Hermanos Jota escuchando en puerto ${config.port} (modo: ${config.modelProvider})`
  );
});

function shutdown(signal) {
  console.log(`Recibida señal ${signal}, cerrando Agente...`);
  server.close(() => {
    app.locals.cleanup();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
