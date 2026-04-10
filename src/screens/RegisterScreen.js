import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';
import { Colors } from '../theme/colors';

export default function RegisterScreen({ navigation, setUserToken }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);

  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleRegister = async () => {
    if (!form.name || !form.email || !form.password) return Alert.alert('Error', 'Completa todos los campos');
    if (form.password !== form.confirmPassword) return Alert.alert('Error', 'Las contraseñas no coinciden');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', { name: form.name, email: form.email, password: form.password });
      const token = res.data?.token;
      if (token) {
        await AsyncStorage.setItem('token', token);
        await AsyncStorage.setItem('user', JSON.stringify(res.data?.user || { name: form.name, email: form.email }));
        setUserToken(token);
      }
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo crear la cuenta');
    } finally {
      setLoading(false);
    }
  };

  const Field = ({ icon, placeholder, field, secure, keyboard }) => (
    <View style={styles.inputContainer}>
      <Ionicons name={icon} size={20} color={Colors.textSecondary} style={styles.inputIcon} />
      <TextInput
        style={styles.input} placeholder={placeholder} placeholderTextColor={Colors.textMuted}
        value={form[field]} onChangeText={v => update(field, v)}
        secureTextEntry={secure} keyboardType={keyboard || 'default'} autoCapitalize="none"
        color={Colors.textPrimary}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Crear cuenta</Text>
          <Text style={styles.subtitle}>Únete a la comunidad</Text>
        </View>

        <View style={styles.form}>
          <Field icon="person-outline" placeholder="Nombre completo" field="name" />
          <Field icon="mail-outline" placeholder="Correo electrónico" field="email" keyboard="email-address" />
          <Field icon="lock-closed-outline" placeholder="Contraseña" field="password" secure />
          <Field icon="lock-closed-outline" placeholder="Confirmar contraseña" field="confirmPassword" secure />

          <TouchableOpacity style={styles.registerBtn} onPress={handleRegister} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.registerBtnText}>Crear cuenta</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginLink}>¿Ya tienes cuenta? <Text style={{ color: Colors.primary }}>Inicia sesión</Text></Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 24 },
  back: { marginTop: 60, width: 40 },
  header: { marginTop: 20, marginBottom: 30 },
  title: { fontSize: 32, fontWeight: '800', color: Colors.textPrimary },
  subtitle: { fontSize: 15, color: Colors.textSecondary, marginTop: 6 },
  form: { gap: 14 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 16, fontSize: 16 },
  registerBtn: {
    backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginTop: 10,
  },
  registerBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  loginLink: { textAlign: 'center', color: Colors.textSecondary, fontSize: 15, marginBottom: 30 },
});