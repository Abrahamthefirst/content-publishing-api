import "dotenv/config";
// import "./telemetry";
import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";
import { Logger } from "nestjs-pino";
import { GlobalExceptionFilter } from "./filters/global-exception.filter";
async function bootstrap() {
  // const isProd = process.env.NODE_ENV === "development" ? false : true
  // const devLogLevels = [ "error", "warn", "log", "debug", "verbose"]
  // const prodLogLevels = ["error", "warn", "log"]

  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  // app.useLogger(app.get(Logger));

  app.enableCors({
    origin: ["http://localhost:3001"],
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"],
    allowedHeaders: "Content-Type, Authorization",
    credentials: true,
  });

  app.useGlobalFilters(new GlobalExceptionFilter())
  app.setGlobalPrefix('api');

  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  const rawPort = (process.env.PORT ?? "").trim();
  const parsedPort = rawPort.length > 0 ? Number(rawPort) : Number.NaN;
  const port =
    Number.isFinite(parsedPort) && parsedPort >= 0 && parsedPort <= 65535
      ? parsedPort
      : 3000;

  await app.listen(port);
}

bootstrap().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
