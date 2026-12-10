import React, { useRef, useState } from 'react';
import { Dimensions, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { webScrollProps } from '../theme/webTheme';
import { formatDateTime, formatDistance, formatDuration } from '../utils/format';

/**
 * One card, sized so the next one peeks: that peek is what tells the athlete
 * the strip scrolls. A full-width card looked like a page of its own.
 */
const GAP = 12;
const SCREEN_W = Dimensions.get('window').width;
export const REEL_HEIGHT = 204;
const CARD_W = Math.min(Math.round(SCREEN_W * 0.72), 290);
const STEP = CARD_W + GAP;

const typeOf = (item) => {
  const raw = item?.activityType;
  return raw ? (ACTIVITY_TYPE_MAP[raw] || raw) : 'Actividad';
};

const photoOf = (item) =>
  item?.photoUrl
  || (item?.media || []).find((media) => media?.url && (media.type || 'PHOTO') === 'PHOTO')?.url
  || null;

/**
 * A reel-style strip of activities.
 *
 * <p>Five cards at most, one per screen, snapping vertically like a reel: the
 * list of rows it replaces made the home page feel like a settings screen. The
 * rest of the history lives behind "Ver todo".</p>
 */
export default function ActivityReel({
  title,
  items = [],
  kind = 'mine',
  theme,
  onOpen,
  onSeeAll,
  empty,
}) {
  const [index, setIndex] = useState(0);
  const scrollRef = useRef(null);
  const s = makeStyles(theme);

  const onScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const next = Math.round(x / STEP);
    if (next !== index) setIndex(Math.max(0, Math.min(items.length - 1, next)));
  };

  return (
    <View style={s.section}>
      <View style={s.header}>
        <Text style={s.title}>{title}</Text>
        <TouchableOpacity onPress={onSeeAll} accessibilityRole="button">
          <Text style={[s.link, { color: theme.primary }]}>Ver todo</Text>
        </TouchableOpacity>
      </View>

      {items.length === 0 ? (
        empty
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            horizontal
            contentContainerStyle={{ gap: GAP, paddingHorizontal: 20 }}
            showsHorizontalScrollIndicator={false}
            snapToInterval={STEP}
            decelerationRate="fast"
            disableIntervalMomentum
            onScroll={onScroll}
            scrollEventThrottle={16}
            {...webScrollProps('x')}
            dataSet={{ ftSnap: 'x' }}
          >
            {items.map((item, i) => {
              const typeName = typeOf(item);
              const color = ACTIVITY_COLORS[typeName] || theme.primary;
              const icon = ACTIVITY_ICONS[typeName] || 'flash';
              const photo = photoOf(item);
              const author = item?.user?.name || item?.user?.username || null;

              return (
                <TouchableOpacity
                  key={item.id || `reel-${i}`}
                  style={[s.card, { width: CARD_W, height: REEL_HEIGHT, borderColor: color + '44' }]}
                  onPress={() => onOpen?.(item)}
                  activeOpacity={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={`${typeName}${author ? ` de ${author}` : ''}`}
                >
                  {photo ? (
                    <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  ) : (
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: color + '1F' }]}>
                      <Ionicons name={icon} size={130} color={color + '2E'} style={s.ghostIcon} />
                    </View>
                  )}

                  {/* Readability over a photo without pulling a gradient dependency. */}
                  <View style={s.shadeTop} />
                  <View style={s.shadeBottom} />

                  <View style={s.cardHeader}>
                    <View style={[s.chip, { backgroundColor: color }]}>
                      <Ionicons name={icon} size={12} color="#08101A" />
                      <Text style={s.chipText}>{typeName}</Text>
                    </View>
                    {author ? (
                      <View style={s.author}>
                        <View style={[s.avatar, { backgroundColor: color }]}>
                          <Text style={s.avatarText}>{author.slice(0, 1).toUpperCase()}</Text>
                        </View>
                        <Text style={s.authorName} numberOfLines={1}>{author}</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={s.cardFooter}>
                    <Text style={s.big}>{formatDistance(item.distance)}</Text>
                    <Text style={s.meta} numberOfLines={1}>
                      {formatDuration(item.duration)}
                      {item.date ? ` · ${formatDateTime(item.date)}` : ''}
                    </Text>
                    {item.title ? (
                      <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
                    ) : null}
                  </View>

                  {items.length > 1 ? (
                    <View style={s.counter}>
                      <Text style={s.counterText}>{i + 1}/{items.length}</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {items.length > 1 ? (
            <View style={s.dots}>
              {items.map((item, i) => (
                <View
                  key={`dot-${item.id || i}`}
                  style={[s.dot, i === index && { backgroundColor: theme.primary, width: 18 }]}
                />
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  section: { marginBottom: 22 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, marginBottom: 10,
  },
  title: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  link: { fontSize: 13, fontWeight: '700' },

  card: {
    borderRadius: 20, overflow: 'hidden', borderWidth: 1,
    backgroundColor: theme.surface, justifyContent: 'space-between',
  },
  ghostIcon: { position: 'absolute', right: -22, bottom: -24, transform: [{ rotate: '-12deg' }] },
  shadeTop: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 72,
    backgroundColor: 'rgba(4, 8, 14, 0.35)',
  },
  shadeBottom: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: 96,
    backgroundColor: 'rgba(4, 8, 14, 0.55)',
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 12, gap: 8,
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20,
  },
  chipText: { fontSize: 10, fontWeight: '900', color: '#08101A', textTransform: 'uppercase' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '55%' },
  avatar: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 11, fontWeight: '900', color: '#08101A' },
  authorName: { fontSize: 12, fontWeight: '800', color: '#fff' },

  cardFooter: { padding: 14, gap: 2 },
  big: { fontSize: 26, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  meta: { fontSize: 12, color: 'rgba(255,255,255,0.82)', fontWeight: '600' },
  cardTitle: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  counter: {
    position: 'absolute', right: 12, bottom: 12,
    backgroundColor: 'rgba(4, 8, 14, 0.45)', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3,
  },
  counterText: { fontSize: 10, fontWeight: '800', color: '#fff' },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.surfaceBorder },
});
