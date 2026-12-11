import httpClient from "./httpClient";

export type ComparisonSpec = { label: string; value: string };

export type AdminProduct = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  image: string | null;
  recommendedFor: string[];
  comparisonSpecs: ComparisonSpec[];
};

export type ProductInput = {
  name: string;
  description?: string;
  price: number;
  image?: string;
  recommendedFor?: string[];
  comparisonSpecs?: ComparisonSpec[];
};

export const getAllProducts = async (): Promise<AdminProduct[]> => {
  const { data } = await httpClient.get("/admin/products");
  return data.items;
};

export const createProduct = async (payload: ProductInput): Promise<{ id: number }> => {
  const { data } = await httpClient.post("/admin/products", payload);
  return data;
};

export const updateProduct = async (id: number, payload: ProductInput): Promise<void> => {
  await httpClient.put(`/admin/products/${id}`, payload);
};

export type AdminOrder = {
  id: number;
  userName: string;
  total: number;
  status: string;
  paymentDueAt: string | null;
  shippingAddress: string;
  createdAt: string;
};

export const getAllOrders = async (): Promise<AdminOrder[]> => {
  const { data } = await httpClient.get("/admin/orders");
  return data.items;
};

export const updateOrderStatus = async (id: number, status: string): Promise<void> => {
  await httpClient.put(`/admin/orders/${id}/status`, { status });
};
