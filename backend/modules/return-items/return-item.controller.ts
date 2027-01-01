import type { RequestHandler } from "express";
import { returnItemService } from "./return-item.service.js";
import type {
  CreateReturnBulkInput,
  CreateReturnItemInput,
  GetReturnItemQuery,
  UpdateReturnItemInput,
} from "./return-item.schema.js";

export const getAllReturnItems: RequestHandler = async (req, res) => {
  const query = req.validated?.query as GetReturnItemQuery;

  const result = await returnItemService.getAllReturnItems(query);

  res.status(200).json(result);
};

export const getReturnItemById: RequestHandler = async (req, res) => {
  const id = req.validated?.params?.id as string;

  const result = await returnItemService.getReturnItemById(id);

  res.status(200).json({ data: result });
};

export const getReturnItemsByReturnDocument: RequestHandler = async (
  req,
  res,
) => {
  const id = req.validated?.params?.id as string;

  const result = await returnItemService.getReturnItemsByReturnDocument(id);

  res.status(200).json({ data: result });
};

export const createReturnItemsBulk: RequestHandler = async (req, res) => {
  const { document, items } = req.validated?.body as CreateReturnBulkInput;

  const result = await returnItemService.createReturnItemsBulk(document, items);

  res.status(201).json({ data: result });
};

export const createReturnItem: RequestHandler = async (req, res) => {
  const body = req.validated?.body as CreateReturnItemInput;

  const result = await returnItemService.createReturnItem(body);

  res.status(201).json({ data: result });
};

export const updateReturnItemById: RequestHandler = async (req, res) => {
  const id = req.validated?.params?.id as string;
  const body = req.validated?.body as UpdateReturnItemInput;

  const result = await returnItemService.updateReturnItemById(id, body);

  res.status(200).json({ data: result });
};

export const deleteReturnItemById: RequestHandler = async (req, res) => {
  const id = req.validated?.params?.id as string;

  await returnItemService.deleteReturnItemById(id);

  res.status(200).json({ data: { id } });
};
