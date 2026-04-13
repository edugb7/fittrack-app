import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = 'http://192.168.1.210:8080';

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// 🔥 FIX: evitar race conditions
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');

  if (!token || token === 'undefined' || token === 'null') {
    console.log('❌ NO TOKEN → abort request:', config.url);
    return Promise.reject('NO TOKEN');
  }

  config.headers.Authorization = `Bearer ${token.trim()}`;
  return config;
});

// 🔥 LOG RESPONSES
api.interceptors.response.use(
  (res) => {
    console.log('✅ RESPONSE:', res.config.url);
    return res;
  },
  (err) => {
    console.log('❌ API ERROR:', {
      url: err.config?.url,
      status: err.response?.status,
      data: err.response?.data,
    });

    return Promise.reject(err);
  }
);