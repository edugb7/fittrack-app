import AsyncStorage from '@react-native-async-storage/async-storage';

const login = async () => {
  const res = await api.post('/auth/login', { email, password });
await AsyncStorage.setItem('token', res.data.token);
};