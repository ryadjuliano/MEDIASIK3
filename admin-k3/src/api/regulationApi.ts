import httpClient from "./httpClient";

export type Regulation = {
  id: number;
  title: string;
  category: string | null;
  isBookmarked: boolean;
};

export type Category = { id: number; name: string };

export const getRegulations = async (search?: string): Promise<Regulation[]> => {
  const { data } = await httpClient.get("/regulations", { params: search ? { search } : undefined });
  return data.items;
};

export const getCategories = async (): Promise<Category[]> => {
  const { data } = await httpClient.get("/threat/categories");
  return data;
};

export const createRegulation = async (payload: {
  title: string;
  categoryId: number;
  content?: string;
  pdfUrl?: string;
}) => {
  const { data } = await httpClient.post("/regulations", payload);
  return data;
};
