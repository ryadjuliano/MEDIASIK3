import httpClient from "./httpClient";

export type ChatThread = {
  chatId: string;
  welderName: string;
  hseName: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
};

export type ChatMessage = {
  id: string;
  senderId: number;
  senderName: string;
  text: string;
  createdAt: string | null;
};

export const getAllChatThreads = async (): Promise<ChatThread[]> => {
  const { data } = await httpClient.get("/admin/chats");
  return data.items;
};

export const getChatThreadMessages = async (
  chatId: string,
): Promise<{ thread: Record<string, unknown>; items: ChatMessage[] }> => {
  const { data } = await httpClient.get(`/admin/chats/${chatId}/messages`);
  return data;
};
