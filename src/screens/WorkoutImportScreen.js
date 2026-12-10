import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { parseWorkoutText, importWorkoutWithAi, createPlan } from '../services/extraService';
import { Alert } from '../utils/alert';
import { isYouTubeUrl } from '../utils/validation';

/** The header PaceForge writes into the plan file it exports. */
const PLAN_FILE_FORMAT = 'paceforge-plan';

const SOURCES = [
  { key: 'NOTE', label: 'Nota', icon: 'document-text-outline', hint: 'Escribe o pega tu rutina' },
  { key: 'FILE', label: 'Documento', icon: 'document-attach-outline', hint: 'El .json de PaceForge, o un .txt, .md, .csv con el WOD' },
  { key: 'VIDEO', label: 'Vídeo', icon: 'logo-youtube', hint: 'Pega el enlace de YouTube' },
  { key: 'INTERNET', label: 'Internet', icon: 'globe-outline', hint: 'Pega el texto de una web' },
];

const FILE_TYPES = [
  'text/plain', 'text/markdown', 'text/csv', 'application/json', 'application/rtf',
  // Accepted so the athlete gets an explanation instead of a file picker that
  // greys out the PDF they just downloaded from PaceForge.
  'application/pdf',
];

/**
 * Reads a plan file exported by PaceForge.
 *
 * <p>The file is the backend payload with a `format` header, so importing it
 * is a plain POST instead of an AI guess: the sessions are already structured
 * and must arrive exactly as the plan engine wrote them.</p>
 *
 * @returns {object|null} the plan, or null when the JSON is not a plan
 */
const readPlanFile = (content) => {
  if (!content.trim().startsWith('{')) return null;
  let data = null;
  try {
    data = JSON.parse(content);
  } catch {
    return null;
  }
  if (!data) return null;
  // The header is what makes the file self-describing; the sessions alone are
  // enough to import it, which keeps files from older exports working.
  const isPlan = data.format === PLAN_FILE_FORMAT || Array.isArray(data.sessions);
  if (!isPlan || !Array.isArray(data.sessions) || data.sessions.length === 0) return null;
  return data;
};

const isPdf = (file, content) => {
  const name = String(file?.name || '');
  const mime = String(file?.mimeType || '');
  return mime === 'application/pdf'
    || /\.pdf$/i.test(name)
    || content.slice(0, 5) === '%PDF-';
};

const EXAMPLE = `- 4x10 sentadillas 80kg
- 3 series de 12 flexiones
- Press banca 4x8 70 kg
- 3x15 abdominales`;

export default function WorkoutImportScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [source, setSource] = useState('NOTE');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const s = makeStyles(theme);

  const current = SOURCES.find((x) => x.key === source);

  /**
   * Reads a document and routes it to the right importer.
   *
   * <p>Three shapes arrive here: a PaceForge plan (JSON with sessions, imported
   * as a plan), a plain text routine (sent to the AI) and a PDF (explained,
   * because a PDF is a picture of the plan and cannot be turned back into
   * sessions on the device).</p>
   */
  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: FILE_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const file = result.assets?.[0] || result;
      const content = await fetch(file.uri).then((r) => r.text());

      if (isPdf(file, content)) {
        Alert.alert(
          'Los PDF no se pueden importar',
          [
            'Un PDF es el plan para leerlo o imprimirlo: no contiene las sesiones en un formato que la app pueda leer.',
            '',
            'En PaceForge pulsa Exportar → «Enviar a NoRepForge (.json)» y sube ese archivo aquí.',
          ].join('\n'),
        );
        return;
      }

      const plan = readPlanFile(content);
      if (plan) {
        await importPlanFile(plan);
        return;
      }

      if (!content.trim()) {
        Alert.alert('Documento vacío', 'El archivo no tiene texto que analizar.');
        return;
      }
      setText(content.slice(0, 20000));
      setPreview([]);
    } catch {
      Alert.alert(
        'No se pudo leer el documento',
        'Sube el .json que exporta PaceForge, o un archivo de texto (.txt, .md, .csv).',
      );
    }
  };

  /** Creates the plan the athlete exported from PaceForge and opens it. */
  const importPlanFile = async (plan) => {
    setLoading(true);
    try {
      const name = plan.name || 'Plan de PaceForge';
      const created = await createPlan({
        name,
        startDate: plan.startDate,
        weeks: plan.weeks,
        sessions: plan.sessions,
      });
      const total = created?.totalCount ?? plan.sessions.length;
      Alert.alert(
        'Plan importado',
        [
          `«${name}» con ${total} sesiones ya está en tu planificador.`,
          '',
          'Lo tienes en Perfil → Planificador, y cada sesión se abre desde el calendario.',
        ].join('\n'),
        [
          { text: 'Ver plan', onPress: () => navigation.navigate('TrainingPlan') },
        ],
      );
    } catch (e) {
      Alert.alert(
        'No se pudo importar el plan',
        e?.response?.data?.message || 'Comprueba que el archivo se exportó desde PaceForge.',
      );
    } finally {
      setLoading(false);
    }
  };

  /**
   * Validates the source before calling the AI.
   *
   * @returns {string|null} the problem, or null when the form is usable
   */
  const validateSource = () => {
    if (source === 'VIDEO') {
      if (!url.trim()) return 'Pega la URL del vídeo de YouTube';
      // The AI extracts the transcript from YouTube; any other host fails
      // server-side with a generic error, so it is caught here instead.
      if (!isYouTubeUrl(url)) return 'El enlace no parece un vídeo de YouTube válido';
      return null;
    }
    if (!text.trim()) {
      return source === 'FILE'
        ? 'Sube un documento o pega su contenido'
        : 'Escribe o pega la rutina';
    }
    return null;
  };

  const handlePreview = async () => {
    const problem = validateSource();
    if (problem) {
      return Alert.alert(source === 'VIDEO' ? 'Revisa el enlace' : 'Falta el texto', problem);
    }
    setLoading(true);
    try {
      const payload = { sourceType: source };
      if (source === 'VIDEO') {
        payload.url = url.trim();
        payload.text = text.trim() || null;
      } else {
        payload.text = text;
      }
      const result = await parseWorkoutText(payload);
      // The endpoint can answer with an object on error; reading `.length` off
      // it crashed the screen.
      const list = Array.isArray(result) ? result : [];
      setPreview(list);
      if (list.length === 0) {
        Alert.alert('Sin resultados', 'No se han detectado ejercicios. Prueba con "4x10 sentadillas 80kg".');
      }
    } catch {
      Alert.alert('Error', 'No se pudo analizar el contenido');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const problem = validateSource();
    if (problem) {
      return Alert.alert(source === 'VIDEO' ? 'Revisa el enlace' : 'Falta el texto', problem);
    }
    if (!preview.length) {
      return Alert.alert('Primero analiza', 'Pulsa "Analizar" y revisa los ejercicios antes de guardar.');
    }

    setSaving(true);
    try {
      const payload = { sourceType: source };
      if (source === 'VIDEO') {
        payload.url = url.trim();
        payload.text = text.trim() || null;
      } else {
        payload.text = text;
      }
      await importWorkoutWithAi(payload);
      Alert.alert('¡Guardado!', 'El entrenamiento se ha añadido a tus entrenamientos', [
        { text: 'Ver', onPress: () => navigation.goBack() },
      ]);
    } catch {
      Alert.alert('Error', 'No se pudo guardar el entrenamiento');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.container, { paddingTop: insets.top }]}
    >
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Importar entrenamiento</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={s.aiBanner}>
          <Ionicons name="sparkles" size={18} color={theme.primary} />
          <Text style={s.aiText}>La IA detecta los ejercicios por ti</Text>
        </View>

        <View style={s.sourceRow}>
          {SOURCES.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={[s.sourceBtn, source === item.key && { backgroundColor: theme.primary + '20', borderColor: theme.primary }]}
              onPress={() => { setSource(item.key); setPreview([]); }}
            >
              <Ionicons name={item.icon} size={20} color={source === item.key ? theme.primary : theme.textSecondary} />
              <Text style={[s.sourceText, source === item.key && { color: theme.primary }]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.label}>{current.hint}</Text>

        {source === 'FILE' && (
          <>
            <TouchableOpacity style={s.fileBtn} onPress={pickDocument}>
              <Ionicons name="cloud-upload-outline" size={18} color={theme.primary} />
              <Text style={[s.fileText, { color: theme.primary }]}>Elegir documento</Text>
            </TouchableOpacity>
            <Text style={[s.paceHint, { color: theme.textSecondary }]}>
              ¿Vienes de PaceForge? Exporta el plan como .json (no PDF) y súbelo aquí: se añade
              al planificador con todas sus sesiones.
            </Text>
          </>
        )}

        {source === 'VIDEO' && (
          <TextInput
            style={s.input}
            placeholder="https://www.youtube.com/watch?v=..."
            placeholderTextColor={theme.textMuted}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}

        <TextInput
          style={[s.input, s.textArea]}
          placeholder={source === 'VIDEO' ? 'Título del vídeo (opcional, ayuda a la IA)' : EXAMPLE}
          placeholderTextColor={theme.textMuted}
          value={text}
          onChangeText={setText}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
        />

        {source !== 'VIDEO' && !text && (
          <TouchableOpacity onPress={() => setText(EXAMPLE)} style={s.exampleBtn}>
            <Text style={[s.exampleText, { color: theme.primary }]}>Usar ejemplo</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={s.previewBtn} onPress={handlePreview} disabled={loading}>
          {loading ? <ActivityIndicator color={theme.primary} /> : (
            <>
              <Ionicons name="sparkles-outline" size={18} color={theme.primary} />
              <Text style={[s.previewText, { color: theme.primary }]}>Analizar con IA</Text>
            </>
          )}
        </TouchableOpacity>

        {preview.length > 0 && (
          <View style={s.resultCard}>
            <Text style={s.resultTitle}>Ejercicios detectados ({preview.length})</Text>
            {preview.map((ex, i) => (
              <View key={`${ex.name}-${i}`} style={s.exerciseRow}>
                <View style={[s.exIndex, { backgroundColor: theme.primary + '20' }]}>
                  <Text style={[s.exIndexText, { color: theme.primary }]}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.exName}>{ex.name}</Text>
                  <Text style={s.exMeta}>
                    {ex.sets ? `${ex.sets} series` : ''}
                    {ex.reps ? ` × ${ex.reps}` : ''}
                    {ex.weight ? ` · ${ex.weight} kg` : ''}
                    {ex.muscleGroup ? ` · ${ex.muscleGroup}` : ''}
                  </Text>
                </View>
              </View>
            ))}

            <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="save-outline" size={18} color="#fff" />
                  <Text style={s.saveText}>Guardar entrenamiento</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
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
  title: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  aiBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 4,
    padding: 12, borderRadius: 12, backgroundColor: theme.primary + '15',
  },
  aiText: { fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  sourceRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 16 },
  sourceBtn: {
    flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  sourceText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  label: {
    fontSize: 12, fontWeight: '700', color: theme.textSecondary,
    marginLeft: 16, marginTop: 18, marginBottom: 8,
  },
  input: {
    marginHorizontal: 16, backgroundColor: theme.surfaceElevated, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: theme.textPrimary,
    borderWidth: 1, borderColor: theme.surfaceBorder, marginBottom: 10,
  },
  textArea: { minHeight: 130 },
  exampleBtn: { marginHorizontal: 16, paddingVertical: 4 },
  exampleText: { fontSize: 13, fontWeight: '700' },
  fileBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 12, borderRadius: 12, borderWidth: 1,
    borderStyle: 'dashed', borderColor: theme.primary + '88', marginBottom: 12,
  },
  fileText: { fontSize: 13, fontWeight: '800' },
  paceHint: { fontSize: 12, lineHeight: 17, marginHorizontal: 16, marginBottom: 12 },
  previewBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 16, paddingVertical: 13, borderRadius: 12,
    borderWidth: 1, borderColor: theme.primary + '50',
  },
  previewText: { fontSize: 14, fontWeight: '800' },
  resultCard: {
    marginHorizontal: 16, marginTop: 18, padding: 16, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  resultTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary, marginBottom: 12 },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  exIndex: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  exIndexText: { fontSize: 12, fontWeight: '800' },
  exName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  exMeta: { fontSize: 12, color: theme.textSecondary, marginTop: 1 },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 13, marginTop: 14,
  },
  saveText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
