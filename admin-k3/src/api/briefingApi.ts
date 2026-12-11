import httpClient from "./httpClient";

export type Briefing = {
  id: number;
  title: string;
  audioUrl: string | null;
  scheduledAt: string;
  isAcknowledged: boolean;
};

export type BriefingLists = {
  active: Briefing[];
  upcoming: Briefing[];
  history: Briefing[];
};

export const getBriefings = async (): Promise<BriefingLists> => {
  const { data } = await httpClient.get("/briefings");
  return data;
};

export const createBriefing = async (payload: {
  title: string;
  content?: string;
  audioUrl?: string;
  scheduledAt: string;
  endsAt?: string;
}) => {
  const { data } = await httpClient.post("/briefings", payload);
  return data;
};
