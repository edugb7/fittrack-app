import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Cambia esta IP por la de tu máquina en la red local ───
// En producción usa tu dominio o IP pública
const BASE_URL = 'http://192.168.1.210:8080';

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Inyecta el token automáticamente en cada petición
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Manejo global de errores 401 (token expirado)
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      await AsyncStorage.multiRemove(['token', 'user']);
    }
    return Promise.reject(err);
  }
);