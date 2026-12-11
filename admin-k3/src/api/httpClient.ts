import axios from "axios";

// VITE_API_BASE_URL is set in Vercel project settings for the deployed
// build; local dev falls back to the same localhost value this always used.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:20000";

const httpClient = axios.create({
  baseURL: API_BASE_URL,
});

httpClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/") {
        window.location.href = "/";
      }
    }
    return Promise.reject(error.response?.data || error);
  },
);

export default httpClient;
