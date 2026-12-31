import { pool } from "../../config/db.js";
import type {
  CreateReturnDocumentInput,
  UpdateReturnDocumentInput,
} from "./return-document.schema.js";

export const returnDocumentRepository = {
  async getAllDocuments(page: number, limit: number) {
    const offset = (page - 1) * limit;

    const [documentResult, countResult] = await Promise.all([
      pool.query(
        `
        SELECT id, document_number, notes, returned_from, received_date, status
        FROM return_documents
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2
      `,
        [limit, offset],
      ),

      pool.query("SELECT COUNT(*)::int AS total FROM return_documents"),
    ]);

    return { rows: documentResult.rows, total: countResult.rows[0].total };
  },

  async getReturnDocumentById(id: string) {
    const result = await pool.query(
      `
        SELECT
            id,
            document_number,
            notes,
            returned_from,
            received_date::text AS received_date,
            status,
            created_at,
            updated_at
        FROM return_documents
        WHERE id = $1
    `,
      [id],
    );

    return result.rows[0] ?? null;
  },

  async createReturnDocument(input: CreateReturnDocumentInput) {
    const result = await pool.query(
      `
        INSERT INTO return_documents
            (document_number, notes, returned_from, received_date, status)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
            id,
            document_number,
            notes,
            returned_from,
            received_date::text AS received_date,
            status,
            created_at,
            updated_at
    `,
      [
        input.document_number,
        input.notes ?? null,
        input.returned_from,
        input.received_date,
        input.status ?? null,
      ],
    );

    return result.rows[0];
  },

  async updateReturnDocumentById(id: string, input: UpdateReturnDocumentInput) {
    const result = await pool.query(
      `
      UPDATE return_documents
      SET 
        document_number = COALESCE($1, document_number),
        notes = CASE WHEN $2::boolean THEN $3 ELSE notes END,
        returned_from = COALESCE($4, returned_from),
        received_date = COALESCE($5, received_date),
        status = COALESCE($6, status),
        updated_at = NOW()
      WHERE id = $7
      RETURNING
        id,
        document_number,
        notes,
        returned_from,
        received_date::text,
        status,
        created_at,
        updated_at
    `,
      [
        input.document_number ?? null,
        input.notes !== undefined,
        input.notes ?? null,
        input.returned_from ?? null,
        input.received_date ?? null,
        input.status ?? null,
        id,
      ],
    );

    return result.rows[0] ?? null;
  },

  async deleteReturnDocumentById(id: string) {
    const result = await pool.query(
      `
      DELETE FROM return_documents
      WHERE id = $1
      RETURNING id
    `,
      [id],
    );

    return result.rows[0] ?? null;
  },
};
