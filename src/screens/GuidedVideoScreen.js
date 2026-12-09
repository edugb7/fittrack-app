import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import {
  generateGuidedVideo,
  generateTemplateGuidedVideo,
  getGuidedVideos,
  getTemplateGuidedVideos,
} from '../services/guidedService';
import { ACTIVITIES_LIST } from '../theme/colors';
import { useT, LANGUAGES } from '../i18n';
import { useNarration } from '../i18n/useNarration';
import LanguageSelector from '../components/LanguageSelector';
import { Alert } from '../utils/alert';
import { initAlerts, notify, closeAlerts } from '../coach/alerts';

const STYLES = [
  { key: 'coach', icon: 'mic-outline' },
  { key: 'cinematic', icon: 'film-outline' },
  { key: 'minimal', icon: 'grid-outline' },
];

const RATIOS = [
  { key: '9:16', icon: 'phone-portrait-outline', labelKey: 'video.vertical' },
  { key: '16:9', icon: 'desktop-outline', labelKey: 'video.horizontal' },
];

const PHASE_COLOR = {
  INTRO: '#A78BFA',
  WARMUP: '#FBBF24',
  MAIN: '#EC4899',
  COOLDOWN: '#22D3EE',
  RELAX: '#A78BFA',
  OUTRO: '#10B981',
};

const formatClock = (seconds) => {
  const safe = Math.max(0, Math.round(seconds || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
};

const sportMeta = (backendType) => {
  if (!backendType) return { name: 'Multideporte', color: '#8B5CF6', icon: 'shuffle' };
  return ACTIVITIES_LIST.find((a) => a.backendType === backendType)
    || { name: 'Multideporte', color: '#8B5CF6', icon: 'shuffle' };
};

const sportLabel = (backendType, t) => t(`sport.${backendType || 'MULTISPORT'}`);

export default function GuidedVideoScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { workoutId, templateKey, workoutName } = route.params || {};
  const { t, lang } = useT();
  const speechLang = LANGUAGES.find((l) => l.code === lang)?.speech || 'es-ES';
  const { speak, stop, speaking, supported } = useNarration(speechLang);
  const s = makeStyles(theme, insets);

  const [style, setStyle] = useState('coach');
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [generating, setGenerating] = useState(false);
  const [job, setJob] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);

  const [sceneIndex, setSceneIndex] = useState(0);
  const [sceneRemaining, setSceneRemaining] = useState(0);
  const [playing, setPlaying] = useState(false);
  const tickRef = useRef(null);

  const scenes = useMemo(() => job?.scenes || [], [job]);
  const current = scenes[sceneIndex];
  const totalSeconds = useMemo(
    () => scenes.reduce((acc, sc) => acc + (sc.durationSeconds || 0), 0),
    [scenes],
  );
  const elapsedBefore = useMemo(
    () => scenes.slice(0, sceneIndex).reduce((acc, sc) => acc + (sc.durationSeconds || 0), 0),
    [scenes, sceneIndex],
  );
  const progress = totalSeconds > 0 ? Math.min(1, elapsedBefore / totalSeconds) : 0;

  // Load existing jobs for this workout/template.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const data = templateKey
          ? await getTemplateGuidedVideos(templateKey)
          : workoutId
            ? await getGuidedVideos(workoutId)
            : [];
        if (!cancelled) setHistory(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setHistory([]);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [workoutId, templateKey]);

  // Release the audio players when leaving the screen.
  useEffect(() => () => { closeAlerts(); }, []);

  // Scene countdown.
  useEffect(() => {
    if (!playing || !current) return undefined;
    tickRef.current = setInterval(() => {
      setSceneRemaining((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [playing, current, sceneIndex]);

  // Advance scene or stop at the end.
  useEffect(() => {
    if (!playing || sceneRemaining > 0) return;
    if (sceneIndex >= scenes.length - 1) {
      setPlaying(false);
      stop();
      // A different pattern for "finished" than for "next scene".
      notify('finish');
      return;
    }
    const next = sceneIndex + 1;
    setSceneIndex(next);
    setSceneRemaining(scenes[next]?.durationSeconds || 0);
  }, [sceneRemaining, playing, sceneIndex, scenes, stop]);

  //
  // Cue the athlete when the scene changes while the video plays. Without it
  // the new exercise appeared silently and the athlete only noticed by looking
  // at the screen.
  const firstSceneRef = useRef(true);
  useEffect(() => {
    if (!playing) {
      firstSceneRef.current = true;
      return;
    }
    if (firstSceneRef.current) {
      // The first scene is announced by the play button itself.
      firstSceneRef.current = false;
      return;
    }
    notify('start');
  }, [sceneIndex, playing]);

  // Countdown ticks in the last three seconds of a scene.
  useEffect(() => {
    if (!playing) return;
    if (sceneRemaining > 0 && sceneRemaining <= 3) notify('tick');
  }, [sceneRemaining, playing]);

  // Narrate the current scene while playing.
  useEffect(() => {
    if (!playing || !current) return;
    speak(current.narration);
  }, [sceneIndex, playing, current, speak]);

  const loadJob = useCallback((data) => {
    setJob(data);
    setSceneIndex(0);
    setSceneRemaining(data?.scenes?.[0]?.durationSeconds || 0);
    setPlaying(false);
    stop();
  }, [stop]);

  const handleGenerate = async () => {
    if (!workoutId && !templateKey) {
      Alert.alert(t('video.saveWorkout'), t('video.saveWorkoutMsg'));
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const options = { style, aspectRatio, captions: true, language: lang };
      const data = templateKey
        ? await generateTemplateGuidedVideo(templateKey, options)
        : await generateGuidedVideo(workoutId, options);
      loadJob(data);
      setHistory((prev) => [data, ...prev.filter((j) => j.id !== data.id)]);
    } catch (e) {
      setError(e?.response?.data?.message || 'No se pudo generar el vídeo guiado');
    } finally {
      setGenerating(false);
    }
  };

  const playFromStart = () => {
    if (!scenes.length) return;
    // Must run inside the tap so the browser allows later timer-driven beeps.
    initAlerts();
    firstSceneRef.current = true;
    setSceneIndex(0);
    setSceneRemaining(scenes[0]?.durationSeconds || 0);
    setPlaying(true);
  };

  const goToClass = () => {
    if (!workoutId && !templateKey) return;
    stop();
    navigation.navigate('GuidedClass', { workoutId, templateKey, workoutName: workoutName || job?.workoutName });
  };

  const phaseColor = PHASE_COLOR[current?.phase] || theme.primary;
  const sport = sportMeta(job?.activityType);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity style={s.iconBtn} onPress={() => { stop(); navigation.goBack(); }}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle} numberOfLines={1}>{t('video.title')}</Text>
          <Text style={s.headerSub} numberOfLines={1}>{workoutName || job?.workoutName || ''}</Text>
        </View>
        <LanguageSelector compact />
      </View>

      <View style={s.toolbar}>
        <TouchableOpacity style={s.classBtn} onPress={goToClass}>
          <Ionicons name="play-circle-outline" size={15} color={theme.secondary} />
          <Text style={s.classBtnText}>{t('video.class')}</Text>
        </TouchableOpacity>
        {job && scenes.length > 0 ? (
          <TouchableOpacity
            style={[s.narrateBtn, speaking && { backgroundColor: theme.primary, borderColor: theme.primary }]}
            onPress={() => (speaking ? stop() : speak(current?.narration))}
          >
            <Ionicons
              name={speaking ? 'volume-high' : 'volume-mute-outline'}
              size={15}
              color={speaking ? '#fff' : theme.textSecondary}
            />
            <Text style={[s.narrateText, speaking && { color: '#fff' }]}>
              {speaking ? t('video.stopNarration') : t('video.narrate')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 + insets.bottom }}>
        <View style={[s.heroCard, { borderColor: theme.primary + '44' }]}>
          <View style={[s.heroIcon, { backgroundColor: theme.primary + '20' }]}>
            <Ionicons name="sparkles" size={22} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.heroTitle}>{t('video.hero')}</Text>
            <Text style={s.heroText}>{t('video.heroText')}</Text>
          </View>
        </View>

        <Text style={s.label}>{t('video.style')}</Text>
        <View style={s.optionRow}>
          {STYLES.map((item) => {
            const active = style === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[s.optionChip, active && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                onPress={() => setStyle(item.key)}
              >
                <Ionicons name={item.icon} size={14} color={active ? '#fff' : theme.textSecondary} />
                <Text style={[s.optionText, active && { color: '#fff' }]}>{t(`style.${item.key}`)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={s.label}>{t('video.format')}</Text>
        <View style={s.optionRow}>
          {RATIOS.map((item) => {
            const active = aspectRatio === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[s.optionChip, active && { backgroundColor: theme.accent, borderColor: theme.accent }]}
                onPress={() => setAspectRatio(item.key)}
              >
                <Ionicons name={item.icon} size={14} color={active ? '#fff' : theme.textSecondary} />
                <Text style={[s.optionText, active && { color: '#fff' }]}>{t(item.labelKey)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[s.generateBtn, generating && { opacity: 0.7 }]}
          onPress={handleGenerate}
          disabled={generating}
        >
          {generating ? <ActivityIndicator color="#fff" /> : (
            <>
              <Ionicons name="videocam" size={20} color="#fff" />
              <Text style={s.generateText}>{job ? t('video.regenerate') : t('video.generate')}</Text>
            </>
          )}
        </TouchableOpacity>

        {error ? (
          <View style={s.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={theme.error} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        ) : null}

        {job && scenes.length > 0 && (
          <>
            {/* Video stage */}
            <View style={[s.player, { borderColor: phaseColor }]}>
              <View style={s.playerTop}>
                <View style={[s.phasePill, { backgroundColor: phaseColor + '25' }]}>
                  <Ionicons name={sport.icon} size={10} color={phaseColor} />
                  <Text style={[s.phaseText, { color: phaseColor }]}>
                    {current?.phase} · {sportLabel(job?.activityType, t)}
                  </Text>
                </View>
                <Text style={s.sceneCounter}>{sceneIndex + 1} / {scenes.length}</Text>
              </View>

              <View style={[s.stage, { backgroundColor: theme.surfaceElevated }]}>
                <Text style={[s.stageTitle, { color: phaseColor }]} numberOfLines={2}>
                  {current?.title}
                </Text>
                <Text style={s.stageOnScreen} numberOfLines={2}>{current?.onScreenText}</Text>
                <Text style={s.stageTimer}>{formatClock(sceneRemaining)}</Text>
                <View style={[s.stageBadge, { backgroundColor: phaseColor + '22' }]}>
                  <Ionicons name="film-outline" size={11} color={phaseColor} />
                  <Text style={[s.stageBadgeText, { color: phaseColor }]}>
                    {job.status === 'RENDERED' ? t('video.rendered') : t('video.ready')}
                  </Text>
                </View>
              </View>

              <View style={s.narrationBox}>
                <Ionicons name="mic" size={14} color={theme.primary} />
                <Text style={s.narrationText}>{current?.narration}</Text>
              </View>

              <View style={s.progressTrack}>
                <View style={[s.progressFill, {
                  width: `${Math.round(progress * 100)}%`,
                  backgroundColor: phaseColor,
                }]} />
              </View>
              <Text style={s.progressText}>
                {formatClock(elapsedBefore)} / {formatClock(totalSeconds)}
              </Text>

              <View style={s.playerControls}>
                <TouchableOpacity style={s.ctrlBtn} onPress={playFromStart}>
                  <Ionicons name="play-back" size={20} color={theme.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.playBtn, { backgroundColor: phaseColor }]}
                  onPress={() => {
                    if (playing) { stop(); setPlaying(false); } else { setPlaying(true); }
                  }}
                >
                  <Ionicons name={playing ? 'pause' : 'play'} size={28} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.ctrlBtn}
                  onPress={() => {
                    const next = Math.min(sceneIndex + 1, scenes.length - 1);
                    setSceneIndex(next);
                    setSceneRemaining(scenes[next]?.durationSeconds || 0);
                  }}
                >
                  <Ionicons name="play-forward" size={20} color={theme.textPrimary} />
                </TouchableOpacity>
              </View>

              {current?.visual ? <Text style={s.visualHint}>🎬 {current.visual}</Text> : null}
            </View>

            {job.videoUrl ? (
              <TouchableOpacity
                style={s.externalBtn}
                onPress={() => Linking.openURL(job.videoUrl).catch(() => {})}
              >
                <Ionicons name="open-outline" size={18} color={theme.primary} />
                <Text style={s.externalText}>{t('video.openRendered')}</Text>
              </TouchableOpacity>
            ) : (
              <View style={s.infoBox}>
                <Ionicons name="information-circle-outline" size={15} color={theme.textMuted} />
                <Text style={s.infoText}>{t('video.info')}</Text>
              </View>
            )}

            <Text style={s.sectionTitle}>{t('video.script')}</Text>
            {scenes.map((scene, i) => (
              <TouchableOpacity
                key={`${scene.title}-${i}`}
                style={[s.sceneRow, i === sceneIndex && {
                  borderColor: PHASE_COLOR[scene.phase] || theme.primary,
                  backgroundColor: (PHASE_COLOR[scene.phase] || theme.primary) + '10',
                }]}
                onPress={() => {
                  setSceneIndex(i);
                  setSceneRemaining(scene.durationSeconds || 0);
                }}
                activeOpacity={0.8}
              >
                <View style={[s.sceneIndex, { backgroundColor: PHASE_COLOR[scene.phase] || theme.primary }]}>
                  <Text style={s.sceneIndexText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.sceneTitle}>{scene.title}</Text>
                  <Text style={s.sceneNarration} numberOfLines={2}>{scene.narration}</Text>
                  <Text style={s.sceneMeta}>{formatClock(scene.durationSeconds)} · {scene.phase}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}

        {history.length > 1 && (
          <>
            <Text style={s.sectionTitle}>{t('video.generated')}</Text>
            {history.map((item) => (
              <TouchableOpacity key={item.id} style={s.historyRow} onPress={() => loadJob(item)} activeOpacity={0.8}>
                <Ionicons name="videocam-outline" size={18} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.historyTitle} numberOfLines={1}>
                    {item.style} · {item.aspectRatio} · {formatClock(item.durationSeconds)} · {(item.language || 'es').toUpperCase()}
                  </Text>
                  <Text style={s.historyMeta}>
                    {item.status === 'RENDERED' ? t('video.rendered') : t('video.ready')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme, insets) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingTop: insets.top },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  headerSub: { fontSize: 11, color: theme.textMuted, marginTop: 2, fontWeight: '600' },

  toolbar: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  classBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 10, borderWidth: 1, borderColor: theme.secondary + '55', backgroundColor: theme.secondary + '14',
  },
  classBtnText: { fontSize: 11, fontWeight: '800', color: theme.secondary },
  narrateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 10, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  narrateText: { fontSize: 11, fontWeight: '800', color: theme.textSecondary },

  heroCard: {
    flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 4, padding: 14,
    borderRadius: 16, borderWidth: 1, backgroundColor: theme.surface,
  },
  heroIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 14, fontWeight: '900', color: theme.textPrimary },
  heroText: { fontSize: 12, color: theme.textSecondary, lineHeight: 17, marginTop: 3 },

  label: {
    fontSize: 11, fontWeight: '900', color: theme.textMuted, textTransform: 'uppercase',
    letterSpacing: 0.4, marginHorizontal: 16, marginTop: 16, marginBottom: 8,
  },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  optionChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 20, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  optionText: { fontSize: 12, fontWeight: '800', color: theme.textSecondary },

  generateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    marginHorizontal: 16, marginTop: 20, paddingVertical: 15, borderRadius: 14,
    backgroundColor: theme.primary,
    shadowColor: theme.primary, shadowOpacity: 0.4, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  generateText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12,
    padding: 12, borderRadius: 12, backgroundColor: theme.error + '18',
  },
  errorText: { flex: 1, fontSize: 12, color: theme.error, fontWeight: '700' },

  player: {
    marginHorizontal: 16, marginTop: 18, padding: 14, borderRadius: 20,
    borderWidth: 1.5, backgroundColor: theme.surface,
  },
  playerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  phasePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  phaseText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
  sceneCounter: { fontSize: 10, fontWeight: '800', color: theme.textMuted },
  stage: { borderRadius: 16, paddingVertical: 22, paddingHorizontal: 16, alignItems: 'center', gap: 6 },
  stageTitle: { fontSize: 19, fontWeight: '900', textAlign: 'center' },
  stageOnScreen: { fontSize: 13, fontWeight: '700', color: theme.textSecondary, textAlign: 'center' },
  stageTimer: {
    fontSize: 52, fontWeight: '900', color: theme.textPrimary, marginTop: 4,
    letterSpacing: -1, fontVariant: ['tabular-nums'],
  },
  stageBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  stageBadgeText: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },

  narrationBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, marginTop: 12,
    borderRadius: 12, backgroundColor: theme.surfaceElevated,
  },
  narrationText: { flex: 1, fontSize: 12, color: theme.textPrimary, lineHeight: 18, fontWeight: '600' },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: theme.surfaceElevated, overflow: 'hidden', marginTop: 12 },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 10, color: theme.textMuted, fontWeight: '700', marginTop: 5, textAlign: 'right' },
  playerControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, marginTop: 14 },
  ctrlBtn: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: theme.surfaceElevated,
    alignItems: 'center', justifyContent: 'center',
  },
  playBtn: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  visualHint: { fontSize: 11, color: theme.textMuted, marginTop: 12, textAlign: 'center', fontStyle: 'italic' },

  externalBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 16, marginTop: 14, paddingVertical: 13, borderRadius: 12,
    borderWidth: 1, borderColor: theme.primary + '66',
  },
  externalText: { fontSize: 13, fontWeight: '800', color: theme.primary },
  infoBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 16, marginTop: 14,
    padding: 12, borderRadius: 12, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  infoText: { flex: 1, fontSize: 11, color: theme.textMuted, lineHeight: 16 },

  sectionTitle: {
    fontSize: 14, fontWeight: '900', color: theme.textPrimary,
    marginHorizontal: 16, marginTop: 22, marginBottom: 10,
  },
  sceneRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginHorizontal: 16, marginBottom: 8,
    padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  sceneIndex: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  sceneIndexText: { fontSize: 11, fontWeight: '900', color: '#fff' },
  sceneTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
  sceneNarration: { fontSize: 11, color: theme.textSecondary, lineHeight: 16, marginTop: 2 },
  sceneMeta: { fontSize: 10, color: theme.textMuted, marginTop: 4, fontWeight: '700' },

  historyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8,
    padding: 12, borderRadius: 12, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  historyTitle: { fontSize: 12, fontWeight: '800', color: theme.textPrimary },
  historyMeta: { fontSize: 10, color: theme.textMuted, marginTop: 2 },
});
