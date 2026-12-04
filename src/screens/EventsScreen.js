import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import {
  getEvents,
  registerToEvent,
  unregisterFromEvent,
  createEvent,
} from '../services/extraService';
import { formatDistance } from '../utils/format';
import { Alert } from '../utils/alert';

const SPORT_ICON = {
  RUNNING: 'walk',
  CYCLING: 'bicycle',
  SWIMMING: 'water',
  HIKING: 'trail-sign',
  CROSSFIT: 'barbell',
  TRIATHLON: 'fitness',
  YOGA: 'body',
};

const SPORTS = ['RUNNING', 'CYCLING', 'SWIMMING', 'CROSSFIT', 'TRIATHLON', 'YOGA'];
const SPORT_LABEL = {
  RUNNING: 'Running',
  CYCLING: 'Ciclismo',
  SWIMMING: 'Natación',
  CROSSFIT: 'CrossFit',
  TRIATHLON: 'Triatlón',
  YOGA: 'Yoga',
};
const EVENT_TYPES = [
  { key: 'EVENT', label: 'Quedada' },
  { key: 'RACE', label: 'Carrera' },
  { key: 'COMPETITION', label: 'Competición' },
];

const emptyForm = () => ({
  name: '',
  description: '',
  sport: 'RUNNING',
  type: 'EVENT',
  city: '',
  daysFromNow: '7',
  distanceKm: '',
  price: '',
  capacity: '',
});

export default function EventsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [tab, setTab] = useState('all');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    getEvents()
      .then((data) => setEvents(Array.isArray(data) ? data : []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggle = async (event) => {
    try {
      if (event.registeredByMe) {
        await unregisterFromEvent(event.id);
      } else {
        await registerToEvent(event.id);
        Alert.alert('¡Apuntado!', `Te has inscrito en ${event.name}`);
      }
      load();
    } catch {
      Alert.alert('Error', 'No se pudo actualizar la inscripción');
    }
  };

  const visible = tab === 'mine' ? events.filter((e) => e.registeredByMe) : events;

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.name.trim()) {
      Alert.alert('Falta el nombre', 'Ponle un nombre al evento para que la gente lo encuentre.');
      return;
    }
    const days = parseInt(form.daysFromNow, 10);
    if (!Number.isFinite(days) || days < 0) {
      Alert.alert('Fecha no válida', 'Indica en cuántos días será el evento (0 = hoy).');
      return;
    }
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(9, 0, 0, 0);

    setSaving(true);
    try {
      await createEvent({
        name: form.name.trim(),
        description: form.description.trim() || null,
        sport: form.sport,
        type: form.type,
        city: form.city.trim() || null,
        eventDate: date.toISOString().slice(0, 19),
        distance: form.distanceKm ? Math.round(parseFloat(form.distanceKm) * 1000) : null,
        price: form.price ? parseFloat(form.price) : 0,
        capacity: form.capacity ? parseInt(form.capacity, 10) : null,
      });
      setShowCreate(false);
      setForm(emptyForm());
      load();
      Alert.alert('Evento creado', 'Tu evento ya está visible para la comunidad.');
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.message || 'No se pudo crear el evento');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Eventos</Text>
        <TouchableOpacity onPress={() => setShowCreate(true)} style={s.addBtn}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={s.tabs}>
        {[
          { key: 'all', label: 'Cerca de mí' },
          { key: 'mine', label: 'Mis inscripciones' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, tab === t.key && { borderBottomColor: theme.primary }]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && { color: theme.primary }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingTop: 12 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}
        {!loading && visible.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="calendar-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>
              {tab === 'mine' ? 'No estás apuntado a ningún evento' : 'No hay eventos próximos'}
            </Text>
          </View>
        )}

        {visible.map((event) => {
          const icon = SPORT_ICON[event.sport] || 'trophy';
          const soon = event.daysLeft <= 7;
          return (
            <View key={event.id} style={s.card}>
              {event.imageUrl ? (
                <Image source={{ uri: event.imageUrl }} style={s.image} resizeMode="cover" />
              ) : null}
              <View style={s.cardBody}>
                <View style={s.cardTop}>
                  <View style={[s.iconWrap, { backgroundColor: theme.primary + '20' }]}>
                    <Ionicons name={icon} size={20} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{event.name}</Text>
                    <Text style={s.cardSub}>
                      {event.city ? `${event.city} · ` : ''}
                      {new Date(event.eventDate).toLocaleDateString('es-ES', {
                        day: 'numeric', month: 'long',
                      })}
                    </Text>
                    {event.userCreated ? (
                      <View style={s.communityTag}>
                        <Ionicons name="people" size={10} color={theme.primary} />
                        <Text style={s.communityText}>
                          Comunidad{event.createdByName ? ` · ${event.createdByName}` : ''}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={[s.daysBadge, { backgroundColor: soon ? theme.error + '20' : theme.surfaceElevated }]}>
                    <Text style={[s.daysText, { color: soon ? theme.error : theme.textSecondary }]}>
                      {event.daysLeft}d
                    </Text>
                  </View>
                </View>

                <View style={s.metaRow}>
                  {event.distance > 0 && (
                    <Text style={s.meta}>{formatDistance(event.distance)}</Text>
                  )}
                  {event.price != null && (
                    <Text style={s.meta}>{event.price > 0 ? `${event.price} €` : 'Gratis'}</Text>
                  )}
                  <Text style={s.meta}>{event.registeredCount} inscritos</Text>
                </View>

                <View style={s.actions}>
                  <TouchableOpacity
                    style={[s.joinBtn, {
                      backgroundColor: event.registeredByMe ? theme.surfaceElevated : theme.primary,
                      borderWidth: event.registeredByMe ? 1 : 0,
                      borderColor: theme.surfaceBorder,
                    }]}
                    onPress={() => toggle(event)}
                  >
                    <Ionicons
                      name={event.registeredByMe ? 'checkmark-circle' : 'add-circle-outline'}
                      size={16}
                      color={event.registeredByMe ? theme.success : '#fff'}
                    />
                    <Text style={[s.joinText, event.registeredByMe && { color: theme.success }]}>
                      {event.registeredByMe ? 'Apuntado' : 'Apuntarme'}
                    </Text>
                  </TouchableOpacity>
                  {event.registrationUrl ? (
                    <TouchableOpacity
                      style={s.infoBtn}
                      onPress={() => Linking.openURL(event.registrationUrl).catch(() => {})}
                    >
                      <Ionicons name="open-outline" size={16} color={theme.textSecondary} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={showCreate} animationType="slide" transparent onRequestClose={() => setShowCreate(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.modalRoot}
        >
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Crear evento</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)} style={s.modalClose}>
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
              <Text style={s.label}>Nombre</Text>
              <TextInput
                style={s.input}
                value={form.name}
                onChangeText={(v) => setField('name', v)}
                placeholder="Quedada running + café"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={s.label}>Descripción</Text>
              <TextInput
                style={[s.input, s.inputMultiline]}
                value={form.description}
                onChangeText={(v) => setField('description', v)}
                placeholder="Salida social de 8 km a ritmo libre"
                placeholderTextColor={theme.textMuted}
                multiline
              />

              <Text style={s.label}>Deporte</Text>
              <View style={s.chipRow}>
                {SPORTS.map((sp) => (
                  <TouchableOpacity
                    key={sp}
                    style={[s.chip, form.sport === sp && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                    onPress={() => setField('sport', sp)}
                  >
                    <Text style={[s.chipText, form.sport === sp && { color: '#fff' }]}>
                      {SPORT_LABEL[sp]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Tipo</Text>
              <View style={s.chipRow}>
                {EVENT_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t.key}
                    style={[s.chip, form.type === t.key && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                    onPress={() => setField('type', t.key)}
                  >
                    <Text style={[s.chipText, form.type === t.key && { color: '#fff' }]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={s.twoCols}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Ciudad</Text>
                  <TextInput
                    style={s.input}
                    value={form.city}
                    onChangeText={(v) => setField('city', v)}
                    placeholder="Madrid"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
                <View style={{ width: 100 }}>
                  <Text style={s.label}>En días</Text>
                  <TextInput
                    style={s.input}
                    value={form.daysFromNow}
                    onChangeText={(v) => setField('daysFromNow', v.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    placeholder="7"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
              </View>

              <View style={s.twoCols}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Distancia (km)</Text>
                  <TextInput
                    style={s.input}
                    value={form.distanceKm}
                    onChangeText={(v) => setField('distanceKm', v.replace(/[^0-9.,]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="8"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Precio (€)</Text>
                  <TextInput
                    style={s.input}
                    value={form.price}
                    onChangeText={(v) => setField('price', v.replace(/[^0-9.,]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Plazas</Text>
                  <TextInput
                    style={s.input}
                    value={form.capacity}
                    onChangeText={(v) => setField('capacity', v.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    placeholder="40"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[s.submitBtn, saving && { opacity: 0.6 }]}
              onPress={submit}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="megaphone" size={18} color="#fff" />
                  <Text style={s.submitText}>Publicar evento</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 20 },
  tab: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: 14, fontWeight: '700', color: theme.textSecondary },
  empty: { alignItems: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 15, color: theme.textSecondary },
  card: {
    marginHorizontal: 16, marginBottom: 14, borderRadius: 18, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  image: { width: '100%', height: 130 },
  cardBody: { padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  cardSub: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  daysBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  daysText: { fontSize: 12, fontWeight: '800' },
  metaRow: { flexDirection: 'row', gap: 14, marginTop: 10 },
  meta: { fontSize: 12, color: theme.textMuted, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  joinBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10,
  },
  joinText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  infoBtn: {
    width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  addBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  communityTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5,
    alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: 6, backgroundColor: theme.primary + '18',
  },
  communityText: { fontSize: 10, fontWeight: '800', color: theme.primary },
  modalRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: theme.background, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 18, paddingTop: 18, paddingBottom: 26, maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8,
  },
  modalTitle: { fontSize: 19, fontWeight: '800', color: theme.textPrimary },
  modalClose: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  label: { fontSize: 12, fontWeight: '700', color: theme.textSecondary, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: theme.textPrimary,
  },
  inputMultiline: { minHeight: 68, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1,
    borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  twoCols: { flexDirection: 'row', gap: 10 },
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.primary, paddingVertical: 14, borderRadius: 14, marginTop: 16,
  },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
