import axios from 'axios';
import { resolveApiBaseUrl } from './apiUrl.js';

const apiBaseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_URL, {
  isProduction: import.meta.env.PROD,
  pageOrigin: window.location.origin
});

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true
});

api.interceptors.response.use((response) => response, (error) => {
  const code = error.response?.data?.error?.code;
  if (['TOKEN_EXPIRED', 'UNAUTHORIZED', 'INVALID_TOKEN', 'USER_UNAVAILABLE'].includes(code)) {
    window.dispatchEvent(new Event('atm:app-auth-expired'));
  } else if (code?.startsWith('ATM_SESSION_') || ['CARD_UNAVAILABLE', 'ACCOUNT_UNAVAILABLE', 'CARD_EXPIRED', 'MOBILE_VERIFICATION_EXPIRED'].includes(code)) {
    window.dispatchEvent(new Event('atm:session-ended'));
  }
  return Promise.reject(error);
});

export function getErrorMessage(error) {
  if (error.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Could not reach the API server. Check that the backend is running on port 4000, MongoDB is connected, and the frontend origin is allowed.';
  }
  if (error.code === 'ECONNABORTED') {
    return 'The API request timed out. Please try again.';
  }
  return error.message || 'Something went wrong. Please try again.';
}

export default api;
