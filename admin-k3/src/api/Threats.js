// src/api/forumApi.js
import axios from "axios";

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:20000";

export const getThreads = async () => {
  const response = await axios.get(`${API_URL}/threat/threats`);
  return response.data;
};

export const getThreadById = async (id) => {
  const response = await axios.get(`${API_URL}/threat/threats/${id}`);
  return response.data;
};

export const createThread = async (data) => {
  const response = await axios.post(`${API_URL}/threat/threats`, data);
  return response.data;
};

export const updateThread = async (id, data) => {
  const response = await axios.put(`${API_URL}/threat/threats/${id}`, data);
  return response.data;
};

export const deleteThread = async (id) => {
  const response = await axios.delete(`${API_URL}/threat/threats/${id}`);
  return response.data;
};

export const getCategories = async () => {
  const response = await axios.get(`${API_URL}/threat/categories`);
  return response.data;
};