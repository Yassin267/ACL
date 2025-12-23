import { http } from './http';

/**
 * Submit a new event suggestion
 */
export const submitSuggestion = async (suggestionData) => {
  const response = await http.post('/suggestions', suggestionData);
  return response.data;
};

/**
 * Get all event suggestions (admin/EO only)
 */
export const getAllSuggestions = async (status = null) => {
  const params = status ? { status } : {};
  const response = await http.get('/suggestions', { params });
  return response.data;
};

/**
 * Get my suggestions
 */
export const getMySuggestions = async () => {
  const response = await http.get('/suggestions/my');
  return response.data;
};

/**
 * Update suggestion status (admin/EO only)
 */
export const updateSuggestion = async (id, updateData) => {
  const response = await http.patch(`/suggestions/${id}`, updateData);
  return response.data;
};

/**
 * Delete a suggestion (admin only)
 */
export const deleteSuggestion = async (id) => {
  const response = await http.delete(`/suggestions/${id}`);
  return response.data;
};
