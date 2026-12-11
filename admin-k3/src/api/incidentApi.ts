import httpClient from "./httpClient";

export type Incident = {
  id: number;
  type: string;
  severity: string;
  status: "reported" | "in_review" | "resolved";
  occurredAt: string;
  reporterName: string | null;
  escalatedToDisnaker: boolean;
};

export type IncidentDetail = Incident & {
  description: string;
  photoUri: string | null;
  locationDetail: string | null;
  bodyPartAffected: string | null;
  firstAidAction: string | null;
  location: { latitude: number; longitude: number } | null;
  timeline: { label: string; timestamp: string }[];
};

export const getIncidents = async (): Promise<Incident[]> => {
  const { data } = await httpClient.get("/incidents");
  return data.items;
};

export const getIncidentDetail = async (id: number): Promise<IncidentDetail> => {
  const { data } = await httpClient.get(`/incidents/${id}`);
  return data;
};

export const updateIncidentStatus = async (
  id: number,
  status: "reported" | "in_review" | "resolved",
): Promise<IncidentDetail> => {
  const { data } = await httpClient.put(`/incidents/${id}/status`, { status });
  return data;
};

// HSE (or super_admin) flags a report as followed-up-to-Disnaker; Disnaker's
// own GET /incidents is filtered server-side to only escalated reports.
export const escalateIncident = async (id: number): Promise<IncidentDetail> => {
  const { data } = await httpClient.put(`/incidents/${id}/escalate`);
  return data;
};
