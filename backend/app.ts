import express, { type RequestHandler } from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { errorHandler } from "./middlewares/errorHandler.js";
import itemRouter from "./modules/items/item.route.js";
import returnDocumentRouter from "./modules/return-documents/return-document.route.js";
import returnItemRouter from "./modules/return-items/return-item.route.js";
import { pinoHttp } from "pino-http";
import { logger } from "./config/logger.js";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { auth } from "./config/db.js";
import { requireAuth } from "./middlewares/auth.js";
import { openApiSpec } from "./docs/openapi.js";

export function createApp(authMiddleware: RequestHandler = requireAuth) {
  const app = express();

  app.use(
    cors({
      origin:
        env.NODE_ENV === "production"
          ? env.BETTER_AUTH_URL
          : "http://localhost:5173",
      credentials: true,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      serializers: {
        req(req) {
          return {
            method: req.method,
            url: req.url,
          };
        },
        res(res) {
          return {
            statusCode: res.statusCode,
          };
        },
      },
      customSuccessMessage(req, res) {
        return `${req.method} ${req.originalUrl} ${res.statusCode}`;
      },
    }),
  );
  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use(express.json());

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use(authMiddleware);
  app.use("/items", itemRouter);
  app.use("/return-documents", returnDocumentRouter);
  app.use("/return-items", returnItemRouter);

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
