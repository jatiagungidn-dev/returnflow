import { DatabaseError } from "pg";
import { returnItemRepository } from "./return-item.repository.js";
import type {
  CreateReturnDocumentBulkItemInput,
  CreateReturnItemInput,
  UpdateReturnItemInput,
} from "./return-item.schema.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../errors/customErrors.js";
import type { CreateReturnDocumentInput } from "../return-documents/return-document.schema.js";
import { pool } from "../../config/db.js";

export const returnItemService = {
  async getAllReturnItems() {
    return await returnItemRepository.getAllReturnItems();
  },

  async getReturnItemById(id: string) {
    const result = await returnItemRepository.getReturnItemById(id);

    if (!result) {
      throw new NotFoundError("Return item not found");
    }

    return result;
  },

  async getReturnItemsByReturnDocument(id: string) {
    return await returnItemRepository.getReturnItemsByReturnDocumentId(id);
  },

  async createReturnItem(input: CreateReturnItemInput) {
    try {
      const result = await returnItemRepository.createReturnItem(input);

      if (
        (input.good_qty ?? 0) + (input.damaged_qty ?? 0) >
        input.expected_qty
      ) {
        throw new BadRequestError(
          "Total received quantity cannot exceed expected quantity",
        );
      }

      return result;
    } catch (err) {
      if (err instanceof DatabaseError && err.code === "23503") {
        throw new NotFoundError("Invalid item id or return document id");
      }

      if (err instanceof DatabaseError && err.code === "23505") {
        throw new ConflictError("Unique field cannot be duplicated");
      }

      throw err;
    }
  },

  async createReturnItemsBulk(
    document: CreateReturnDocumentInput,
    items: CreateReturnDocumentBulkItemInput[],
  ) {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const returnDocument =
        await returnItemRepository.createReturnDocumentBulk(client, document);

      const insertedItems = [];

      for (const item of items) {
        const result = await returnItemRepository.createReturnItemsBulk(
          client,
          returnDocument.id,
          item,
        );

        insertedItems.push(result);
      }

      await client.query("COMMIT");

      return { document: returnDocument, items: insertedItems };
    } catch (err) {
      await client.query("ROLLBACK");

      if (err instanceof DatabaseError && err.code === "23503") {
        throw new NotFoundError("Invalid item id in bulk return items");
      }

      if (err instanceof DatabaseError && err.code === "23505") {
        throw new ConflictError("Unique field cannot be duplicated");
      }

      throw err;
    } finally {
      client.release();
    }
  },

  async updateReturnItemById(id: string, input: UpdateReturnItemInput) {
    const data = await returnItemRepository.getReturnItemById(id);

    if (!data) {
      throw new NotFoundError("Return item not found");
    }

    const good_qty =
      input.good_qty !== undefined ? input.good_qty : data.good_qty;
    const damaged_qty =
      input.damaged_qty !== undefined ? input.damaged_qty : data.damaged_qty;
    const expected_qty =
      input.expected_qty !== undefined ? input.expected_qty : data.expected_qty;

    if ((good_qty ?? 0) + (damaged_qty ?? 0) > expected_qty) {
      throw new BadRequestError(
        "Total received quantity cannot exceed expected quantity",
      );
    }

    const result = await returnItemRepository.updateReturnItemById(id, input);

    return result;
  },

  async deleteReturnItemById(id: string) {
    const result = await returnItemRepository.deleteReturnItemById(id);

    if (!result) {
      throw new NotFoundError("Return item not found");
    }

    return result;
  },
};
