import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../app.js";
import { env } from "../../config/env.js";
import { pool } from "../../config/db.js";
import { testAuth } from "../../test/test-auth.js";

const app = createApp(testAuth);

beforeEach(async () => {
  if (env.NODE_ENV !== "test") {
    throw new Error("Invalid environment");
  }

  await pool.query("DELETE FROM return_items");
  await pool.query("DELETE FROM return_documents");
  await pool.query("DELETE FROM items");
});

afterAll(async () => {
  await pool.end();
});

const createItemInput = {
  sku: "GP-001",
  name: "Gear Paket",
  brand: "Fujishin",
  model: "Vixion",
  variant: "14T/42T",
};

const createReturnDocumentInput = {
  document_number: "123ABC",
  notes: "Kemasan rusak",
  returned_from: "Maju Jaya Motor",
  received_date: "2026-12-19",
  status: "PENDING",
};

async function createItemId() {
  const response = await request(app).post("/items").send(createItemInput);

  expect(response.statusCode).toBe(201);
  return response.body.data.id;
}

async function createReturnDocumentId() {
  const response = await request(app)
    .post("/return-documents")
    .send(createReturnDocumentInput);

  expect(response.statusCode).toBe(201);
  return response.body.data.id;
}

async function createReturnItemTest() {
  const itemId = await createItemId();
  const returnDocumentId = await createReturnDocumentId();

  const response = await request(app).post("/return-items").send({
    item_id: itemId,
    return_document_id: returnDocumentId,
    expected_qty: 10,
    good_qty: 9,
    damaged_qty: 1,
  });

  expect(response.statusCode).toBe(201);

  return response.body.data.id;
}

const NOT_EXISTS_ID = "1052668e-b6df-4d26-88cf-ec90ace33f95";

describe("GET /return-items", () => {
  it("should return fetched return items with empty array", async () => {
    const response = await request(app).get("/return-items");

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual([]);
  });
});

describe("GET /return-items/:id", () => {
  it("should return fetched return item by id", async () => {
    const id = await createReturnItemTest();

    const response = await request(app).get(`/return-items/${id}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.data.id).toBe(id);
  });

  it("should return 404 return item not found", async () => {
    const response = await request(app).get(`/return-items/${NOT_EXISTS_ID}`);

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Return item not found");
  });

  it("should reject invalid ID", async () => {
    const response = await request(app).get(`/return-items/123ABC`);

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request params");
  });
});

describe("GET /return-items/return-documents/:id", () => {
  let itemId: string;
  let returnDocumentId: string;

  beforeEach(async () => {
    itemId = await createItemId();
    returnDocumentId = await createReturnDocumentId();

    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: returnDocumentId,
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(response.statusCode).toBe(201);
  });

  it("should return fetched return document successfully", async () => {
    const response = await request(app).get(
      `/return-items/return-documents/${returnDocumentId}`,
    );

    expect(response.statusCode).toBe(200);
    expect(response.body.data[0].return_document_id).toBe(returnDocumentId);
  });

  it("should return empty array when document not found", async () => {
    const response = await request(app).get(
      `/return-items/return-documents/${NOT_EXISTS_ID}`,
    );

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  it("should reject invalid ID", async () => {
    const response = await request(app).get(
      `/return-items/return-documents/123ABC`,
    );

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request params");
  });
});

describe("POST /return-items", () => {
  let itemId: string;
  let returnDocumentId: string;

  beforeEach(async () => {
    itemId = await createItemId();
    returnDocumentId = await createReturnDocumentId();
  });

  it("should create a return item successfully", async () => {
    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: returnDocumentId,
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(response.statusCode).toBe(201);
    expect(response.body.data.item_id).toBe(itemId);
    expect(response.body.data.return_document_id).toBe(returnDocumentId);

    const result = await pool.query(`
      SELECT
        COALESCE(good_qty, 0) + COALESCE(damaged_qty, 0) AS total_qty
      FROM return_items
    `);

    expect(result.rowCount).toBe(1);
  });

  it("should reject invalid return item data", async () => {
    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: returnDocumentId,
      expected_qty: -5,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request body data");
    expect(response.body.details.fieldErrors).toHaveProperty("expected_qty");
  });

  it("should reject a duplicated item and document combination", async () => {
    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: returnDocumentId,
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(response.statusCode).toBe(201);

    const duplicate = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: returnDocumentId,
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.body.message).toBe("Unique field cannot be duplicated");
  });

  it("should reject an invalid item foreign key", async () => {
    const response = await request(app).post("/return-items").send({
      item_id: "1052668e-b6df-4d26-88cf-ec90ace33f95",
      return_document_id: returnDocumentId,
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Invalid item id or return document id");
  });

  it("should reject an invalid return document foreign key", async () => {
    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: "1052668e-b6df-4d26-88cf-ec90ace33f95",
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 1,
    });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Invalid item id or return document id");
  });

  it("should reject when total received quantity exceed expected quantity", async () => {
    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: returnDocumentId,
      expected_qty: 10,
      good_qty: 9,
      damaged_qty: 5,
    });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
      "Total received quantity cannot exceed expected quantity",
    );
  });
});

describe("POST /return-items/bulk", () => {
  const createSecondItemInput = {
    sku: "GP-002",
    name: "Kampas Rem",
    brand: "Yamaha",
    model: "Vixion",
    variant: "Depan",
  };

  async function createSecondItemId() {
    const response = await request(app)
      .post("/items")
      .send(createSecondItemInput);

    expect(response.statusCode).toBe(201);
    return response.body.data.id;
  }

  it("should create a return document and multiple return items atomically", async () => {
    const itemId1 = await createItemId();
    const itemId2 = await createSecondItemId();

    const response = await request(app)
      .post("/return-items/bulk")
      .send({
        document: {
          document_number: "BULK-001",
          notes: "Bulk return test",
          returned_from: "Maju Jaya Motor",
          received_date: "2026-12-27",
          status: "PENDING",
        },
        items: [
          {
            item_id: itemId1,
            expected_qty: 10,
            good_qty: 9,
            damaged_qty: 1,
          },
          {
            item_id: itemId2,
            expected_qty: 5,
            good_qty: 5,
            damaged_qty: 0,
          },
        ],
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.data.document.document_number).toBe("BULK-001");
    expect(response.body.data.items).toHaveLength(2);

    const docResult = await pool.query(
      "SELECT id FROM return_documents WHERE document_number = $1",
      ["BULK-001"],
    );
    expect(docResult.rowCount).toBe(1);

    const itemsResult = await pool.query(
      "SELECT id FROM return_items WHERE return_document_id = $1",
      [response.body.data.document.id],
    );
    expect(itemsResult.rowCount).toBe(2);
  });

  it("should rollback document and items when one item has an invalid item_id", async () => {
    const itemId1 = await createItemId();

    const response = await request(app)
      .post("/return-items/bulk")
      .send({
        document: {
          document_number: "BULK-ROLLBACK-001",
          notes: "Should rollback",
          returned_from: "Maju Jaya Motor",
          received_date: "2026-12-27",
          status: "PENDING",
        },
        items: [
          {
            item_id: itemId1,
            expected_qty: 10,
            good_qty: 10,
            damaged_qty: 0,
          },
          {
            item_id: NOT_EXISTS_ID,
            expected_qty: 5,
            good_qty: 5,
            damaged_qty: 0,
          },
        ],
      });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Invalid item id in bulk return items");

    const docResult = await pool.query(
      "SELECT id FROM return_documents WHERE document_number = $1",
      ["BULK-ROLLBACK-001"],
    );
    expect(docResult.rowCount).toBe(0);

    const itemsResult = await pool.query("SELECT id FROM return_items");
    expect(itemsResult.rowCount).toBe(0);
  });

  it("should rollback when duplicate item_id is provided in the same bulk request", async () => {
    const itemId1 = await createItemId();

    const response = await request(app)
      .post("/return-items/bulk")
      .send({
        document: {
          document_number: "BULK-DUP-001",
          notes: "Duplicate item in same document",
          returned_from: "Maju Jaya Motor",
          received_date: "2026-12-27",
          status: "PENDING",
        },
        items: [
          {
            item_id: itemId1,
            expected_qty: 5,
            good_qty: 5,
            damaged_qty: 0,
          },
          {
            item_id: itemId1,
            expected_qty: 3,
            good_qty: 3,
            damaged_qty: 0,
          },
        ],
      });

    expect(response.statusCode).toBe(409);
    expect(response.body.message).toBe("Unique field cannot be duplicated");

    const docResult = await pool.query(
      "SELECT id FROM return_documents WHERE document_number = $1",
      ["BULK-DUP-001"],
    );
    expect(docResult.rowCount).toBe(0);
  });

  it("should reject empty items array", async () => {
    const response = await request(app)
      .post("/return-items/bulk")
      .send({
        document: {
          document_number: "BULK-EMPTY-001",
          notes: "No items",
          returned_from: "Maju Jaya Motor",
          received_date: "2026-12-27",
          status: "PENDING",
        },
        items: [],
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request body data");
  });

  it("should reject when received quantity exceed expected quantity", async () => {
    const itemId1 = await createItemId();
    const itemId2 = await createSecondItemId();

    const response = await request(app)
      .post("/return-items/bulk")
      .send({
        document: {
          document_number: "BULK-001",
          notes: "Bulk return test",
          returned_from: "Maju Jaya Motor",
          received_date: "2026-12-27",
          status: "PENDING",
        },
        items: [
          {
            item_id: itemId1,
            expected_qty: 10,
            good_qty: 9,
            damaged_qty: 1,
          },
          {
            item_id: itemId2,
            expected_qty: 5,
            good_qty: 5,
            damaged_qty: 1,
          },
        ],
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
      "Total received quantity cannot exceed expected quantity",
    );

    const docResult = await pool.query(
      "SELECT id FROM return_documents WHERE document_number = $1",
      ["BULK-001"],
    );
    expect(docResult.rowCount).toBe(0);

    const itemResult = await pool.query(
      "SELECT id FROM return_items WHERE item_id = $1",
      [itemId1],
    );
    expect(itemResult.rowCount).toBe(0);
  });
});

describe("PATCH /return-items/:id", () => {
  it("should return updated return item successfully", async () => {
    const id = await createReturnItemTest();

    const response = await request(app).patch(`/return-items/${id}`).send({
      good_qty: 8,
    });

    expect(response.statusCode).toBe(200);
    expect(response.body.data.good_qty).toBe(8);
  });

  it("should reject invalid request update data", async () => {
    const id = await createReturnItemTest();

    const response = await request(app)
      .patch(`/return-items/${id}`)
      .send({ expected_qty: -5 });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request body data");
    expect(response.body.details.fieldErrors).toHaveProperty("expected_qty");
  });

  it("should return 404 return item not found", async () => {
    const response = await request(app)
      .patch(`/return-items/${NOT_EXISTS_ID}`)
      .send({ expected_qty: 20 });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Return item not found");
  });

  it("should reject invalid ID", async () => {
    const response = await request(app)
      .patch(`/return-items/123ABC`)
      .send({ expected_qty: 20 });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request params");
  });

  it("should reject when total received quantity exceed expected quantity", async () => {
    const id = await createReturnItemTest();

    const response = await request(app)
      .patch(`/return-items/${id}`)
      .send({ good_qty: 10 });

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
      "Total received quantity cannot exceed expected quantity",
    );
  });
});

describe("DELETE /return-items/:id", () => {
  async function checkDeleted(id: string) {
    return await pool.query(
      `
      SELECT id FROM return_items WHERE id = $1
    `,
      [id],
    );
  }

  it("should delete return item successfully", async () => {
    const id = await createReturnItemTest();

    const response = await request(app).delete(`/return-items/${id}`);

    expect(response.statusCode).toBe(200);

    const deleted = await checkDeleted(id);

    expect(deleted.rowCount).toBe(0);
  });

  it("should return 404 return item not found", async () => {
    const id = await createReturnItemTest();

    const response = await request(app).delete(
      `/return-items/${NOT_EXISTS_ID}`,
    );

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe("Return item not found");

    const deleted = await checkDeleted(id);

    expect(deleted.rowCount).toBe(1);
  });

  it("should reject invalid ID", async () => {
    const id = await createReturnItemTest();

    const response = await request(app).delete(`/return-items/123ABC`);

    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe("Invalid request params");

    const deleted = await checkDeleted(id);

    expect(deleted.rowCount).toBe(1);
  });
});

describe("Auto-reconciliation document status sync", () => {
  async function getDocumentStatus(documentId: string) {
    const result = await pool.query(
      "SELECT status FROM return_documents WHERE id = $1",
      [documentId],
    );
    return result.rows[0]?.status;
  }

  it("should update document status to MATCHED on create when total received equals expected", async () => {
    const itemId = await createItemId();
    const documentId = await createReturnDocumentId();

    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: documentId,
      expected_qty: 10,
      good_qty: 8,
      damaged_qty: 2,
    });

    expect(response.statusCode).toBe(201);
    expect(await getDocumentStatus(documentId)).toBe("MATCHED");
  });

  it("should keep document status PENDING when an item has null good_qty and damaged_qty", async () => {
    const itemId = await createItemId();
    const documentId = await createReturnDocumentId();

    const response = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: documentId,
      expected_qty: 10,
      good_qty: null,
      damaged_qty: null,
    });

    expect(response.statusCode).toBe(201);
    expect(await getDocumentStatus(documentId)).toBe("PENDING");
  });

  it("should update document status to DISCREPANCY on PATCH when total received is less than expected", async () => {
    const itemId = await createItemId();
    const documentId = await createReturnDocumentId();

    const createRes = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: documentId,
      expected_qty: 10,
      good_qty: 10,
      damaged_qty: 0,
    });

    expect(await getDocumentStatus(documentId)).toBe("MATCHED");

    const patchRes = await request(app)
      .patch(`/return-items/${createRes.body.data.id}`)
      .send({ good_qty: 7 });

    expect(patchRes.statusCode).toBe(200);
    expect(await getDocumentStatus(documentId)).toBe("DISCREPANCY");
  });

  it("should revert document status to PENDING when the last item is deleted", async () => {
    const itemId = await createItemId();
    const documentId = await createReturnDocumentId();

    const createRes = await request(app).post("/return-items").send({
      item_id: itemId,
      return_document_id: documentId,
      expected_qty: 5,
      good_qty: 5,
      damaged_qty: 0,
    });

    expect(await getDocumentStatus(documentId)).toBe("MATCHED");

    const deleteRes = await request(app).delete(
      `/return-items/${createRes.body.data.id}`,
    );

    expect(deleteRes.statusCode).toBe(200);
    expect(await getDocumentStatus(documentId)).toBe("PENDING");
  });

  it("should return updated status on POST /return-items/bulk", async () => {
    const itemId = await createItemId();

    const response = await request(app)
      .post("/return-items/bulk")
      .send({
        document: {
          document_number: "BULK-SYNC-001",
          notes: "Bulk status sync test",
          returned_from: "Maju Jaya Motor",
          received_date: "2026-12-30",
          status: "PENDING",
        },
        items: [
          {
            item_id: itemId,
            expected_qty: 10,
            good_qty: 6,
            damaged_qty: 2,
          },
        ],
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.data.document.status).toBe("DISCREPANCY");
    expect(await getDocumentStatus(response.body.data.document.id)).toBe(
      "DISCREPANCY",
    );
  });
});
