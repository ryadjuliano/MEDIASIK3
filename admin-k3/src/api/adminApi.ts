import httpClient from "./httpClient";

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  companyId: number | null;
  companyName: string | null;
  createdAt: string;
};

export const getUsers = async (): Promise<AdminUser[]> => {
  const { data } = await httpClient.get("/admin/users");
  return data.items;
};

export type CreateUserInput = {
  name: string;
  email?: string;
  phone: string;
  password?: string;
  role: string;
  status?: string;
  companyId?: number;
};

export const createUser = async (payload: CreateUserInput): Promise<AdminUser> => {
  const { data } = await httpClient.post("/admin/users", payload);
  return data;
};

export const updateUser = async (
  id: number,
  payload: { role?: string; status?: string; companyId?: number },
): Promise<AdminUser> => {
  const { data } = await httpClient.put(`/admin/users/${id}`, payload);
  return data;
};

export type Company = {
  id: number;
  name: string;
  hseId: number;
  hseName?: string;
  createdAt: string;
};

export const getCompanies = async (): Promise<Company[]> => {
  const { data } = await httpClient.get("/admin/companies");
  return data.items;
};

export const createCompany = async (payload: { name: string; hseId?: number }): Promise<Company> => {
  const { data } = await httpClient.post("/admin/companies", payload);
  return data;
};

export type AdminSos = {
  id: number;
  userName: string;
  status: string;
  note: string | null;
  emergencyType: string | null;
  location: { latitude: number; longitude: number } | null;
  createdAt: string;
};

export const getAllSos = async (): Promise<AdminSos[]> => {
  const { data } = await httpClient.get("/admin/sos");
  return data.items;
};

export const resolveSos = async (id: number): Promise<void> => {
  await httpClient.put(`/admin/sos/${id}/resolve`);
};

export type AdminAttendance = {
  id: number;
  userName: string;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
};

export const getAllAttendance = async (date?: string): Promise<AdminAttendance[]> => {
  const { data } = await httpClient.get("/admin/attendance", { params: date ? { date } : undefined });
  return data.items;
};

export type AdminNotification = {
  id: string;
  type: "sos" | "incident" | "attendance";
  refId: number;
  title: string;
  subtitle: string | null;
  status: string | null;
  createdAt: string;
};

export const getRecentActivity = async (): Promise<AdminNotification[]> => {
  const { data } = await httpClient.get("/admin/notifications");
  return data.items;
};
