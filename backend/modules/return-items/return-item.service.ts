import { DatabaseError, type PoolClient } from "pg";
import { returnItemRepository } from "./return-item.repository.js";
import type {
  CreateReturnDocumentBulkItemInput,
  CreateReturnItemInput,
  GetReturnItemQuery,
  UpdateReturnItemInput,
} from "./return-item.schema.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../errors/customErrors.js";
import type { CreateReturnDocumentInput } from "../return-documents/return-document.schema.js";
import { pool } from "../../config/db.js";

function validateQuantity(
  goodQty: number | null | undefined,
  damagedQty: number | null | undefined,
  expectedQty: number,
) {
  if ((goodQty ?? 0) + (damagedQty ?? 0) > expectedQty) {
    throw new BadRequestError(
      "Total received quantity cannot exceed expected quantity",
    );
  }
}

function determineDocumentStatus(
  items: {
    expected_qty: number;
    good_qty: number | null;
    damaged_qty: number | null;
  }[],
): "PENDING" | "MATCHED" | "DISCREPANCY" {
  if (items.length === 0) {
    return "PENDING";
  } else if (
    items.some((item) => item.good_qty === null && item.damaged_qty === null)
  ) {
    return "PENDING";
  } else if (
    items.every(
      (item) =>
        (item.good_qty ?? 0) + (item.damaged_qty ?? 0) === item.expected_qty,
    )
  ) {
    return "MATCHED";
  } else {
    return "DISCREPANCY";
  }
}

async function syncDocumentStatus(
  client: PoolClient,
  returnDocumentId: string,
) {
  const items = await returnItemRepository.fetchQuantities(
    client,
    returnDocumentId,
  );
  const status = determineDocumentStatus(items);

  await returnItemRepository.updateReturnDocumentStatus(
    client,
    status,
    returnDocumentId,
  );

  return status;
}

export const returnItemService = {
  async getAllReturnItems(query: GetReturnItemQuery) {
    const { rows, total } = await returnItemRepository.getAllReturnItems(
      query.page,
      query.limit,
    );

    const totalPages = Math.ceil(total / query.limit);

    return {
      data: rows,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: totalPages,
      },
    };
  },

  async getReturnItemById(id: string) {
    const result = await returnItemRepository.getReturnItemById(pool, id);

    if (!result) {
      throw new NotFoundError("Return item not found");
    }

    return result;
  },

  async getReturnItemsByReturnDocument(id: string) {
    return await returnItemRepository.getReturnItemsByReturnDocumentId(id);
  },

  async createReturnItem(input: CreateReturnItemInput) {
    validateQuantity(input.good_qty, input.damaged_qty, input.expected_qty);

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const result = await returnItemRepository.createReturnItem(client, input);
      await syncDocumentStatus(client, input.return_document_id);

      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");

      if (err instanceof DatabaseError && err.code === "23503") {
        throw new NotFoundError("Invalid item id or return document id");
      }

      if (err instanceof DatabaseError && err.code === "23505") {
        throw new ConflictError("Unique field cannot be duplicated");
      }

      throw err;
    } finally {
      client.release();
    }
  },

  async createReturnItemsBulk(
    document: CreateReturnDocumentInput,
    items: CreateReturnDocumentBulkItemInput[],
  ) {
    for (const item of items) {
      validateQuantity(item.good_qty, item.damaged_qty, item.expected_qty);
    }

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

      const updatedStatus = await syncDocumentStatus(client, returnDocument.id);

      await client.query("COMMIT");

      return {
        document: { ...returnDocument, status: updatedStatus },
        items: insertedItems,
      };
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
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const data = await returnItemRepository.getReturnItemById(client, id);

      if (!data) {
        throw new NotFoundError("Return item not found");
      }

      const good_qty =
        input.good_qty !== undefined ? input.good_qty : data.good_qty;
      const damaged_qty =
        input.damaged_qty !== undefined ? input.damaged_qty : data.damaged_qty;
      const expected_qty =
        input.expected_qty !== undefined
          ? input.expected_qty
          : data.expected_qty;

      validateQuantity(good_qty, damaged_qty, expected_qty);

      const result = await returnItemRepository.updateReturnItemById(
        client,
        id,
        input,
      );
      await syncDocumentStatus(client, data.return_document_id);

      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },

  async deleteReturnItemById(id: string) {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const result = await returnItemRepository.deleteReturnItemById(
        client,
        id,
      );

      if (!result) {
        throw new NotFoundError("Return item not found");
      }

      await syncDocumentStatus(client, result.return_document_id);

      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },
};
