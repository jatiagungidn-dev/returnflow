import { DatabaseError } from "pg";
import { ConflictError, NotFoundError } from "../../errors/customErrors.js";
import { returnDocumentRepository } from "./return-document.repository.js";
import type {
  CreateReturnDocumentInput,
  GetReturnDocumentQuery,
  UpdateReturnDocumentInput,
} from "./return-document.schema.js";

export const returnDocumentService = {
  async getAllDocuments(query: GetReturnDocumentQuery) {
    const { rows, total } = await returnDocumentRepository.getAllDocuments(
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

  async getDocumentById(id: string) {
    const result = await returnDocumentRepository.getReturnDocumentById(id);

    if (!result) {
      throw new NotFoundError("Return document not found");
    }

    return result;
  },

  async createReturnDocument(input: CreateReturnDocumentInput) {
    try {
      return await returnDocumentRepository.createReturnDocument(input);
    } catch (err) {
      if (err instanceof DatabaseError && err.code === "23505") {
        throw new ConflictError("Unique field cannot be duplicated");
      }

      throw err;
    }
  },

  async updateReturnDocumentById(id: string, input: UpdateReturnDocumentInput) {
    try {
      const result = await returnDocumentRepository.updateReturnDocumentById(
        id,
        input,
      );

      if (!result) {
        throw new NotFoundError("Return document not found");
      }

      return result;
    } catch (err) {
      if (err instanceof DatabaseError && err.code === "23505") {
        throw new ConflictError("Unique field cannot be duplicated");
      }

      throw err;
    }
  },

  async deleteReturnDocumentById(id: string) {
    try {
      const result =
        await returnDocumentRepository.deleteReturnDocumentById(id);

      if (!result) {
        throw new NotFoundError("Return document not found");
      }

      return result;
    } catch (err) {
      if (err instanceof DatabaseError && err.code === "23503") {
        throw new ConflictError(
          "Cannot delete return document because it still contains return items",
        );
      }

      throw err;
    }
  },
};
