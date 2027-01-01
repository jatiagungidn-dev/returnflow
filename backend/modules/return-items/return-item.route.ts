import { Router } from "express";
import z from "zod";
import { validate } from "../../middlewares/validate.js";
import {
  createReturnBulkSchema,
  createReturnItemSchema,
  getReturnItemSchema,
  updateReturnItemSchema,
} from "./return-item.schema.js";
import {
  createReturnItem,
  createReturnItemsBulk,
  deleteReturnItemById,
  getAllReturnItems,
  getReturnItemById,
  getReturnItemsByReturnDocument,
  updateReturnItemById,
} from "./return-item.controller.js";
import { requireRole } from "../../middlewares/auth.js";

const router = Router();

router.get("/", validate({ query: getReturnItemSchema }), getAllReturnItems);

router.get(
  "/:id",
  validate({ params: z.object({ id: z.uuid() }) }),
  getReturnItemById,
);

router.get(
  "/return-documents/:id",
  validate({ params: z.object({ id: z.uuid() }) }),
  getReturnItemsByReturnDocument,
);

router.post("/", validate({ body: createReturnItemSchema }), createReturnItem);

router.post(
  "/bulk",
  validate({ body: createReturnBulkSchema }),
  createReturnItemsBulk,
);

router.patch(
  "/:id",
  validate({
    params: z.object({ id: z.uuid() }),
    body: updateReturnItemSchema,
  }),
  updateReturnItemById,
);

router.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: z.object({ id: z.uuid() }) }),
  deleteReturnItemById,
);
export default router;
