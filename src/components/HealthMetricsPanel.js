import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';

const HR_ZONES = [
  { zone: 1, label: 'Recuperación', color: '#60A5FA' },
  { zone: 2, label: 'Aeróbico', color: '#34D399' },
  { zone: 3, label: 'Tempo', color: '#FBBF24' },
  { zone: 4, label: 'Umbral', color: '#FB923C' },
  { zone: 5, label: 'Máximo', color: '#F43F5E' },
];

const pad = (n) => String(n).padStart(2, '0');

export const formatDuration = (secs) => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

export const formatPace = (secPerKm) => {
  if (!secPerKm || !Number.isFinite(secPerKm)) return '--:--';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${pad(s)}`;
};

function Metric({ icon, label, value, unit, color, theme, highlight }) {
  const s = styles(theme);
  return (
    <View style={[s.metric, highlight && { borderColor: color + '66', backgroundColor: color + '12' }]}>
      <View style={[s.metricIcon, { backgroundColor: color + '1F' }]}>
        <Ionicons name={icon} size={15} color={color} />
      </View>
      <Text style={s.metricValue} numberOfLines={1}>
        {value}
        {unit ? <Text style={s.metricUnit}> {unit}</Text> : null}
      </Text>
      <Text style={s.metricLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export default function HealthMetricsPanel({
  heartRate = 0,
  hrZone = 0,
  maxHeartRate = 0,
  distance = 0,
  duration = 0,
  speedKmh = 0,
  paceSecPerKm = 0,
  elevationGain = 0,
  calories = 0,
  cadence = 0,
  steps = 0,
  activityType = 'RUNNING',
  compact = false,
}) {
  const theme = useThemeStore((s) => s.theme);
  const s = styles(theme);

  const zone = useMemo(
    () => HR_ZONES.find((z) => z.zone === hrZone) || null,
    [hrZone],
  );

  const isCycling = activityType === 'CYCLING';
  const isNonGps = ['CROSSFIT', 'STRENGTH', 'YOGA'].includes(activityType);
  const showCadence = cadence > 0;
  const showSteps = steps > 0;
  const cadenceLabel = isCycling ? 'Cadencia' : isNonGps ? 'Mov/min' : 'Cadencia';
  const cadenceUnit = isCycling ? 'rpm' : isNonGps ? 'mov' : 'spm';

  return (
    <View style={s.wrap}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Métricas en vivo</Text>
        {zone ? (
          <View style={[s.zoneBadge, { backgroundColor: zone.color + '22', borderColor: zone.color + '55' }]}>
            <View style={[s.zoneDot, { backgroundColor: zone.color }]} />
            <Text style={[s.zoneText, { color: zone.color }]}>Z{zone.zone} · {zone.label}</Text>
          </View>
        ) : null}
      </View>

      <View style={s.grid}>
        <Metric
          theme={theme}
          icon="heart"
          label="Pulsaciones"
          value={heartRate > 0 ? heartRate : '--'}
          unit="bpm"
          color="#F43F5E"
          highlight={heartRate > 0}
        />
        <Metric
          theme={theme}
          icon="pulse"
          label="FC máx"
          value={maxHeartRate > 0 ? maxHeartRate : '--'}
          unit="bpm"
          color="#FB7185"
        />
        <Metric
          theme={theme}
          icon="time"
          label="Tiempo"
          value={formatDuration(duration)}
          color={theme.primary}
        />
        {!isNonGps && (
          <Metric
            theme={theme}
            icon="navigate"
            label="Distancia"
            value={(distance / 1000).toFixed(2)}
            unit="km"
            color="#38BDF8"
          />
        )}
        {!isNonGps && (
          <Metric
            theme={theme}
            icon={isCycling ? 'speedometer' : 'flash'}
            label={isCycling ? 'Velocidad' : 'Ritmo'}
            value={isCycling ? speedKmh.toFixed(1) : formatPace(paceSecPerKm)}
            unit={isCycling ? 'km/h' : '/km'}
            color="#A78BFA"
          />
        )}
        <Metric
          theme={theme}
          icon="flame"
          label="Calorías"
          value={calories}
          unit="kcal"
          color="#FBBF24"
        />
        {!isNonGps && (
          <Metric
            theme={theme}
            icon="trending-up"
            label="Desnivel"
            value={Math.round(elevationGain)}
            unit="m"
            color="#34D399"
          />
        )}
        {showCadence && (
          <Metric
            theme={theme}
            icon="sync"
            label={cadenceLabel}
            value={cadence}
            unit={cadenceUnit}
            color="#22D3EE"
          />
        )}
        {showSteps && (
          <Metric
            theme={theme}
            icon="footsteps"
            label="Pasos"
            value={steps > 999 ? `${(steps / 1000).toFixed(1)}k` : steps}
            color="#818CF8"
          />
        )}
        {!compact && (
          <Metric
            theme={theme}
            icon="battery-half"
            label="Esfuerzo"
            value={zone ? `${zone.zone}/5` : '--'}
            color="#F97316"
          />
        )}
      </View>

      <View style={s.zoneBar}>
        {HR_ZONES.map((z) => {
          const active = z.zone === hrZone;
          return (
            <View
              key={z.zone}
              style={[
                s.zoneSegment,
                { backgroundColor: active ? z.color : z.color + '2E' },
                active && s.zoneSegmentActive,
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = (theme) => StyleSheet.create({
  wrap: {
    backgroundColor: theme.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary, letterSpacing: 0.2 },
  zoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  zoneDot: { width: 6, height: 6, borderRadius: 3 },
  zoneText: { fontSize: 10, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: {
    width: '31.5%',
    minWidth: 88,
    flexGrow: 1,
    backgroundColor: theme.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  metricIcon: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  metricValue: { fontSize: 17, fontWeight: '900', color: theme.textPrimary },
  metricUnit: { fontSize: 10, fontWeight: '700', color: theme.textMuted },
  metricLabel: { fontSize: 10, fontWeight: '700', color: theme.textMuted, marginTop: 2 },
  zoneBar: { flexDirection: 'row', gap: 4, marginTop: 12 },
  zoneSegment: { flex: 1, height: 5, borderRadius: 3 },
  zoneSegmentActive: { height: 7, marginTop: -1 },
});
