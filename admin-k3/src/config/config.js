// VITE_API_BASE_URL is set in Vercel project settings for the deployed
// build; local dev falls back to the same localhost value this always used.
export const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:20000/";
export const IMAGE_PATH = `${BASE_URL}/uploads/threats/`;