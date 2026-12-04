import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getGuidedClass, getGuidedTemplateClass } from '../services/guidedService';
import { ACTIVITIES_LIST } from '../theme/colors';
import { useT, LANGUAGES } from '../i18n';
import { useNarration } from '../i18n/useNarration';
import LanguageSelector from '../components/LanguageSelector';
import { Alert } from '../utils/alert';

const PHASE_META = {
  WARMUP: { key: 'warmup', icon: 'sunny-outline', color: '#FBBF24' },
  MAIN: { key: 'main', icon: 'flash-outline', color: '#EC4899' },
  COOLDOWN: { key: 'cooldown', icon: 'snow-outline', color: '#22D3EE' },
  RELAX: { key: 'relax', icon: 'moon-outline', color: '#A78BFA' },
  INTRO: { key: 'intro', icon: 'information-circle-outline', color: '#A78BFA' },
  OUTRO: { key: 'outro', icon: 'flag-outline', color: '#10B981' },
};

const PHASE_LABELS = {
  es: { warmup: 'Calentamiento', main: 'Parte principal', cooldown: 'Enfriamiento', relax: 'Relajación', intro: 'Intro', outro: 'Cierre' },
  en: { warmup: 'Warm-up', main: 'Main set', cooldown: 'Cool-down', relax: 'Relaxation', intro: 'Intro', outro: 'Wrap-up' },
  de: { warmup: 'Aufwärmen', main: 'Hauptteil', cooldown: 'Abwärmen', relax: 'Entspannung', intro: 'Intro', outro: 'Abschluss' },
};

const SPORT_FALLBACK = { name: 'Multideporte', color: '#8B5CF6', icon: 'shuffle' };

const sportMeta = (backendType) => {
  if (!backendType) return SPORT_FALLBACK;
  return ACTIVITIES_LIST.find((a) => a.backendType === backendType) || SPORT_FALLBACK;
};

const sportLabel = (backendType, t) => t(`sport.${backendType || 'MULTISPORT'}`);

const formatClock = (seconds) => {
  const safe = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const formatTotal = (seconds) => {
  const mins = Math.max(1, Math.round((seconds || 0) / 60));
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
};

const formatDistance = (meters) => {
  if (!meters || meters <= 0) return null;
  return meters >= 1000 ? `${(meters / 1000).toFixed(meters % 1000 === 0 ? 0 : 1)} km` : `${Math.round(meters)} m`;
};

const stepDetail = (step) => {
  if (!step) return '';
  const parts = [];
  if (step.sets && step.sets > 1) parts.push(`${step.sets}×`);
  if (step.reps) parts.push(`${step.reps} reps`);
  if (step.durationSeconds) parts.push(`${step.durationSeconds} s`);
  if (step.weight) parts.push(`${step.weight} kg`);
  if (step.restSeconds) parts.push(`+${step.restSeconds} s`);
  return parts.join(' · ');
};

export default function GuidedClassScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { workoutId, templateKey, workoutName } = route.params || {};
  const { t, lang } = useT();
  const speechLang = LANGUAGES.find((l) => l.code === lang)?.speech || 'es-ES';
  const { speak, stop, speaking, supported } = useNarration(speechLang);
  const s = makeStyles(theme, insets);

  const [guided, setGuided] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const tickRef = useRef(null);

  const steps = useMemo(() => guided?.steps || [], [guided]);
  const segments = useMemo(() => guided?.segments || [], [guided]);
  const current = steps[stepIndex];
  const totalSeconds = guided?.totalSeconds || steps.reduce((acc, st) => acc + (st.estimatedSeconds || 0), 0);
  const elapsedBefore = useMemo(
    () => steps.slice(0, stepIndex).reduce((acc, st) => acc + (st.estimatedSeconds || 0), 0),
    [steps, stepIndex],
  );
  const elapsedInStep = current ? Math.max(0, (current.estimatedSeconds || 0) - remaining) : 0;
  const progress = totalSeconds > 0 ? Math.min(1, (elapsedBefore + elapsedInStep) / totalSeconds) : 0;

  // ── Load (re-runs when the language changes) ────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = templateKey
          ? await getGuidedTemplateClass(templateKey, lang)
          : await getGuidedClass(workoutId, lang);
        if (cancelled) return;
        setGuided(data);
        setStepIndex(0);
        setRemaining(data?.steps?.[0]?.estimatedSeconds || 0);
        setFinished(false);
      } catch (e) {
        if (cancelled) return;
        setError(e?.response?.data?.message || t('guided.errorTitle'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [workoutId, templateKey, lang, t]);

  const goToStep = useCallback((index) => {
    const next = Math.max(0, Math.min(index, steps.length - 1));
    setStepIndex(next);
    setRemaining(steps[next]?.estimatedSeconds || 0);
    setFinished(false);
  }, [steps]);

  const nextStep = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      setPlaying(false);
      setFinished(true);
      setRemaining(0);
      stop();
      return;
    }
    goToStep(stepIndex + 1);
  }, [goToStep, stepIndex, steps.length, stop]);

  // Countdown while the class is running.
  useEffect(() => {
    if (!playing || finished) return undefined;
    tickRef.current = setInterval(() => {
      setRemaining((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
      tickRef.current = null;
    };
  }, [playing, finished, stepIndex]);

  // When a block hits zero, move on or finish.
  useEffect(() => {
    if (!playing || finished || remaining > 0) return;
    if (stepIndex >= steps.length - 1) {
      setPlaying(false);
      setFinished(true);
      return;
    }
    const next = stepIndex + 1;
    setStepIndex(next);
    setRemaining(steps[next]?.estimatedSeconds || 0);
  }, [remaining, playing, finished, stepIndex, steps]);

  // Read the coach cue aloud when the block changes while running.
  useEffect(() => {
    if (!playing || finished || !current) return;
    speak(`${current.title}. ${current.cue}`);
  }, [stepIndex, playing, finished, current, speak]);

  const restart = () => {
    setFinished(false);
    setStepIndex(0);
    setRemaining(steps[0]?.estimatedSeconds || 0);
    setPlaying(true);
  };

  const handleExit = () => {
    if (playing || (progress > 0 && !finished)) {
      Alert.alert(t('guided.exitTitle'), t('guided.exitMsg'), [
        { text: t('guided.keepGoing'), style: 'cancel' },
        { text: t('guided.exit'), style: 'destructive', onPress: () => { stop(); navigation.goBack(); } },
      ]);
      return;
    }
    stop();
    navigation.goBack();
  };

  const goToVideo = () => {
    if (!workoutId && !templateKey) return;
    stop();
    navigation.navigate('GuidedVideo', {
      workoutId,
      templateKey,
      workoutName: workoutName || guided?.name,
    });
  };

  if (loading) {
    return (
      <View style={[s.container, s.center]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={s.loadingText}>{t('guided.loading')}</Text>
      </View>
    );
  }

  if (error || !guided) {
    return (
      <View style={[s.container, s.center, { paddingHorizontal: 24 }]}>
        <Ionicons name="alert-circle-outline" size={54} color={theme.error} />
        <Text style={s.errorTitle}>{t('guided.errorTitle')}</Text>
        <Text style={s.errorText}>{error || ''}</Text>
        <TouchableOpacity style={[s.errorBtn, { backgroundColor: theme.primary }]} onPress={() => navigation.goBack()}>
          <Text style={s.errorBtnText}>{t('guided.back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const activity = sportMeta(guided.activityType);
  const phase = PHASE_META[current?.phase] || PHASE_META.MAIN;
  const phaseLabel = (PHASE_LABELS[lang] || PHASE_LABELS.es)[phase.key] || phase.key;
  const next = steps[stepIndex + 1];
  const currentSport = sportMeta(current?.sport || guided.activityType);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity style={s.iconBtn} onPress={handleExit}>
          <Ionicons name="close" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle} numberOfLines={1}>{guided.name}</Text>
          <Text style={s.headerSub} numberOfLines={1}>
            {guided.multisport ? `${t('multi.sports')} · ` : `${sportLabel(guided.activityType, t)} · `}
            {guided.levelLabel} · {formatTotal(totalSeconds)}
          </Text>
        </View>
        <LanguageSelector compact />
      </View>

      <View style={s.toolbar}>
        <TouchableOpacity style={s.videoBtn} onPress={goToVideo}>
          <Ionicons name="sparkles" size={15} color={theme.primary} />
          <Text style={s.videoBtnText}>{t('guided.video')}</Text>
        </TouchableOpacity>
        {supported ? (
          <TouchableOpacity
            style={[s.narrateBtn, speaking && { backgroundColor: theme.primary, borderColor: theme.primary }]}
            onPress={() => (speaking ? stop() : speak(`${current?.title}. ${current?.cue}`))}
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

      <View style={s.progressWrap}>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: phase.color }]} />
        </View>
        <Text style={s.progressText}>
          {formatClock(elapsedBefore + elapsedInStep)} / {formatClock(totalSeconds)}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}>
        {finished ? (
          <View style={s.finishCard}>
            <Ionicons name="trophy" size={54} color={theme.accentAlt} />
            <Text style={s.finishTitle}>{t('guided.done')}</Text>
            <Text style={s.finishText}>{guided.outro}</Text>
            <TouchableOpacity style={[s.finishBtn, { backgroundColor: theme.primary }]} onPress={restart}>
              <Ionicons name="refresh" size={18} color="#fff" />
              <Text style={s.finishBtnText}>{t('guided.repeat')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.finishBtnGhost} onPress={goToVideo}>
              <Ionicons name="sparkles-outline" size={18} color={theme.primary} />
              <Text style={[s.finishBtnText, { color: theme.primary }]}>{t('guided.generateVideo')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {stepIndex === 0 && guided.intro ? (
              <View style={[s.introCard, { borderColor: theme.primary + '44' }]}>
                <View style={s.introHeader}>
                  <Ionicons name="information-circle-outline" size={16} color={theme.primary} />
                  <Text style={s.introTitle}>{t('guided.before')}</Text>
                </View>
                <Text style={s.introText}>{guided.intro}</Text>
                {guided.equipment ? (
                  <View style={s.introMeta}>
                    <Ionicons name="barbell-outline" size={13} color={theme.textMuted} />
                    <Text style={s.introMetaText}>{guided.equipment}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Multi-sport timeline */}
            {guided.multisport && segments.length > 0 ? (
              <View style={s.segmentCard}>
                <Text style={s.segmentTitle}>{t('multi.sports')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {segments.map((segment) => {
                    const meta = sportMeta(segment.activityType);
                    const active = current?.segmentIndex === segment.index;
                    const dist = formatDistance(segment.distance);
                    return (
                      <TouchableOpacity
                        key={segment.index}
                        style={[s.segmentChip, {
                          borderColor: active ? meta.color : theme.surfaceBorder,
                          backgroundColor: active ? meta.color + '22' : theme.surface,
                        }]}
                        onPress={() => {
                          const target = steps.findIndex((st) => st.segmentIndex === segment.index);
                          if (target >= 0) goToStep(target);
                        }}
                        activeOpacity={0.85}
                      >
                        <Ionicons name={meta.icon} size={14} color={meta.color} />
                        <View>
                          <Text style={[s.segmentName, active && { color: meta.color }]} numberOfLines={1}>
                            {segment.title}
                          </Text>
                          <Text style={s.segmentMeta}>
                            {formatClock(segment.durationSeconds)}{dist ? ` · ${dist}` : ''}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={[s.stepCard, { borderColor: phase.color + '55' }]}>
              <View style={s.stepTop}>
                <View style={[s.phasePill, { backgroundColor: phase.color + '22' }]}>
                  <Ionicons name={phase.icon} size={12} color={phase.color} />
                  <Text style={[s.phaseText, { color: phase.color }]}>{phaseLabel}</Text>
                </View>
                <View style={[s.sportPill, { backgroundColor: currentSport.color + '22' }]}>
                  <Ionicons name={currentSport.icon} size={11} color={currentSport.color} />
                  <Text style={[s.sportPillText, { color: currentSport.color }]}>
                    {sportLabel(current?.sport || guided.activityType, t)}
                  </Text>
                </View>
                <Text style={s.stepCounter}>
                  {t('guided.block')} {stepIndex + 1} {t('guided.of')} {steps.length}
                </Text>
              </View>

              <Text style={s.stepTitle}>{current?.title}</Text>
              <Text style={[s.timer, { color: phase.color }]}>{formatClock(remaining)}</Text>

              {stepDetail(current) ? (
                <View style={s.stepMetaRow}>
                  <Ionicons name="list-outline" size={13} color={theme.textMuted} />
                  <Text style={s.stepMeta}>{stepDetail(current)}</Text>
                </View>
              ) : null}

              <View style={[s.cueBox, { backgroundColor: theme.surfaceElevated }]}>
                <Ionicons name="mic-outline" size={15} color={theme.primary} />
                <Text style={s.cueText}>{current?.cue}</Text>
              </View>

              <View style={s.nextRow}>
                <Text style={s.nextLabel}>{next ? t('guided.next') : t('guided.lastBlock')}</Text>
                <Text style={s.nextTitle} numberOfLines={1}>
                  {next ? next.title : t('guided.finishHint')}
                </Text>
              </View>
            </View>

            <View style={s.controls}>
              <TouchableOpacity style={s.ctrlBtn} onPress={() => goToStep(stepIndex - 1)} disabled={stepIndex === 0}>
                <Ionicons name="play-skip-back" size={22}
                  color={stepIndex === 0 ? theme.textMuted : theme.textPrimary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.playBtn, { backgroundColor: phase.color }]}
                onPress={() => {
                  if (playing) { stop(); setPlaying(false); } else { setPlaying(true); }
                }}
              >
                <Ionicons name={playing ? 'pause' : 'play'} size={32} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity style={s.ctrlBtn} onPress={nextStep}>
                <Ionicons name="play-skip-forward" size={22} color={theme.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={s.playHint}>{playing ? t('guided.playing') : t('guided.play')}</Text>

            {guided.coachNotes ? (
              <View style={s.notesCard}>
                <View style={s.notesHeader}>
                  <Ionicons name="chatbubble-ellipses-outline" size={14} color={theme.secondary} />
                  <Text style={s.notesTitle}>{t('guided.coachNotes')}</Text>
                </View>
                <Text style={s.notesText}>{guided.coachNotes}</Text>
              </View>
            ) : null}

            <Text style={s.sectionTitle}>{t('guided.plan')}</Text>
            {steps.map((step, i) => {
              const meta = PHASE_META[step.phase] || PHASE_META.MAIN;
              const active = i === stepIndex;
              const sport = sportMeta(step.sport);
              return (
                <TouchableOpacity
                  key={`${step.title}-${i}`}
                  style={[s.planRow, active && { borderColor: meta.color, backgroundColor: meta.color + '12' }]}
                  onPress={() => goToStep(i)}
                  activeOpacity={0.8}
                >
                  <View style={[s.planIndex, { backgroundColor: active ? meta.color : theme.surfaceElevated }]}>
                    <Text style={[s.planIndexText, { color: active ? '#fff' : theme.textSecondary }]}>{i + 1}</Text>
                  </View>
                  <Ionicons name={sport.icon} size={14} color={sport.color} style={{ marginRight: 2 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.planTitle} numberOfLines={1}>{step.title}</Text>
                    <Text style={s.planMeta} numberOfLines={1}>
                      {sportLabel(step.sport || guided.activityType, t)} · {formatClock(step.estimatedSeconds)}
                      {stepDetail(step) ? ` · ${stepDetail(step)}` : ''}
                    </Text>
                  </View>
                  {active ? <Ionicons name="play-circle" size={18} color={meta.color} /> : null}
                </TouchableOpacity>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme, insets) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingTop: insets.top },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13, color: theme.textMuted, fontWeight: '600' },
  errorTitle: { fontSize: 17, fontWeight: '800', color: theme.textPrimary, marginTop: 6 },
  errorText: { fontSize: 13, color: theme.textMuted, textAlign: 'center' },
  errorBtn: { marginTop: 14, paddingHorizontal: 24, paddingVertical: 11, borderRadius: 12 },
  errorBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  headerSub: { fontSize: 11, color: theme.textMuted, marginTop: 2, fontWeight: '600' },

  toolbar: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  videoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 10, borderWidth: 1, borderColor: theme.primary + '55', backgroundColor: theme.primary + '14',
  },
  videoBtnText: { fontSize: 11, fontWeight: '800', color: theme.primary },
  narrateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 10, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  narrateText: { fontSize: 11, fontWeight: '800', color: theme.textSecondary },

  progressWrap: { paddingHorizontal: 16, marginBottom: 8 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 10, color: theme.textMuted, marginTop: 5, fontWeight: '700', textAlign: 'right' },

  introCard: {
    marginHorizontal: 16, marginTop: 4, padding: 14, borderRadius: 16, borderWidth: 1, backgroundColor: theme.surface,
  },
  introHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  introTitle: { fontSize: 12, fontWeight: '900', color: theme.primary, textTransform: 'uppercase', letterSpacing: 0.4 },
  introText: { fontSize: 13, color: theme.textSecondary, lineHeight: 19 },
  introMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  introMetaText: { fontSize: 11, color: theme.textMuted, fontWeight: '600' },

  segmentCard: {
    marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  segmentTitle: {
    fontSize: 10, fontWeight: '900', color: theme.textMuted, textTransform: 'uppercase',
    letterSpacing: 0.4, marginBottom: 8,
  },
  segmentChip: {
    flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 8,
    borderRadius: 12, borderWidth: 1.5, minWidth: 120,
  },
  segmentName: { fontSize: 11, fontWeight: '800', color: theme.textPrimary },
  segmentMeta: { fontSize: 10, color: theme.textMuted, fontWeight: '700' },

  stepCard: {
    marginHorizontal: 16, marginTop: 12, padding: 18, borderRadius: 20, borderWidth: 1.5,
    backgroundColor: theme.surface, alignItems: 'center',
  },
  stepTop: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '100%' },
  phasePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  phaseText: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.3 },
  sportPill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 20 },
  sportPillText: { fontSize: 9, fontWeight: '900' },
  stepCounter: { flex: 1, textAlign: 'right', fontSize: 10, fontWeight: '800', color: theme.textMuted },
  stepTitle: { fontSize: 20, fontWeight: '900', color: theme.textPrimary, textAlign: 'center', marginTop: 14 },
  timer: { fontSize: 56, fontWeight: '900', marginVertical: 6, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  stepMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  stepMeta: { fontSize: 12, fontWeight: '700', color: theme.textMuted },
  cueBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, width: '100%', padding: 12, borderRadius: 12 },
  cueText: { flex: 1, fontSize: 13, color: theme.textPrimary, lineHeight: 19, fontWeight: '600' },
  nextRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%', marginTop: 12,
    paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.surfaceBorder,
  },
  nextLabel: { fontSize: 10, fontWeight: '900', color: theme.textMuted, textTransform: 'uppercase' },
  nextTitle: { flex: 1, fontSize: 12, fontWeight: '700', color: theme.textSecondary },

  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26, marginTop: 20 },
  ctrlBtn: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  playBtn: {
    width: 82, height: 82, borderRadius: 41, alignItems: 'center', justifyContent: 'center',
    shadowColor: theme.primary, shadowOpacity: 0.45, shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  playHint: { textAlign: 'center', fontSize: 11, color: theme.textMuted, marginTop: 12, fontWeight: '600' },

  notesCard: {
    marginHorizontal: 16, marginTop: 18, padding: 14, borderRadius: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  notesHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  notesTitle: { fontSize: 11, fontWeight: '900', color: theme.secondary, textTransform: 'uppercase' },
  notesText: { fontSize: 12, color: theme.textSecondary, lineHeight: 18 },

  sectionTitle: {
    fontSize: 14, fontWeight: '900', color: theme.textPrimary,
    marginHorizontal: 16, marginTop: 22, marginBottom: 10,
  },
  planRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8,
    padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  planIndex: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  planIndexText: { fontSize: 11, fontWeight: '900' },
  planTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
  planMeta: { fontSize: 11, color: theme.textMuted, marginTop: 2 },

  finishCard: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 30, gap: 10 },
  finishTitle: { fontSize: 22, fontWeight: '900', color: theme.textPrimary },
  finishText: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', lineHeight: 19 },
  finishBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, marginTop: 14, minWidth: 240,
  },
  finishBtnGhost: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 13, paddingHorizontal: 28, borderRadius: 14, minWidth: 240,
    borderWidth: 1, borderColor: theme.primary + '66',
  },
  finishBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
