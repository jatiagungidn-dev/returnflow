import { Router } from "express";
import {
  createReturnDocument,
  deleteReturnDocument,
  fetchAllDocuments,
  fetchDocumentById,
  updateReturnDocument,
} from "./return-document.controller.js";
import { validate } from "../../middlewares/validate.js";
import z from "zod";
import {
  createReturnDocumentSchema,
  getReturnDocumentSchema,
  updateReturnDocumentSchema,
} from "./return-document.schema.js";
import { requireRole } from "../../middlewares/auth.js";

const router = Router();

router.get(
  "/",
  validate({ query: getReturnDocumentSchema }),
  fetchAllDocuments,
);

router.get(
  "/:id",
  validate({ params: z.object({ id: z.uuid() }) }),
  fetchDocumentById,
);

router.post(
  "/",
  validate({ body: createReturnDocumentSchema }),
  createReturnDocument,
);

router.patch(
  "/:id",
  validate({
    params: z.object({ id: z.uuid() }),
    body: updateReturnDocumentSchema,
  }),
  updateReturnDocument,
);

router.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: z.object({ id: z.uuid() }) }),
  deleteReturnDocument,
);

export default router;
