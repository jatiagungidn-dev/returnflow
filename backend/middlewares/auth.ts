import type { RequestHandler } from "express";
import { auth } from "../config/db.js";
import { fromNodeHeaders } from "better-auth/node";
import { AppError } from "../errors/customErrors.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    throw new AppError("Unauthorized. Please sign in first.", 401);
  }

  req.user = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (session.user as { role?: string }).role ?? "STUFF",
  };

  next();
};

export const requireRole =
  (...allowedRoles: string[]): RequestHandler =>
  async (req, _res, next) => {
    if (!req.user) {
      throw new AppError("Unauthorized", 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError("Forbidden. Insufficient permissions.", 403);
    }

    next();
  };
