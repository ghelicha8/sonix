import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  MusicalNoteIcon,
  PlatformIcon,
  PodcastMicIcon,
} from '../../src/components/icons/MusicalNoteIcons';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import { SonixButton, SonixCard, SonixPill } from '../../src/components/ui/SonixPrimitives';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';

/**
 * ARTISTS SCREEN — STRICT SINGLE-RESPONSIBILITY (Pillar 1):
 * ONLY: Followed singers & Castbox podcast creators with official avatars.
 * ZERO emojis, ZERO nested pressable conflict, ZERO user-profile settings.
 */
export default function ArtistsScreen() {
  const router = useRouter();
  const { artists, toggleFollowArtist } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();
  const [filter, setFilter] = useState<'all' | 'singers' | 'podcasts'>('all');

  const visibleArtists = artists.filter((a) => {
    if (filter === 'singers') return !a.isPodcastCreator;
    if (filter === 'podcasts') return a.isPodcastCreator;
    return true;
  });

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.container,
        { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.heading, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
        {t.artists.followedCreators}
      </Text>

      <View style={[styles.filterRow, isRTL && { flexDirection: 'row-reverse' }]}>
        <SonixPill
          label={t.search.all}
          active={filter === 'all'}
          onPress={() => setFilter('all')}
        />
        <SonixPill
          label={t.artists.singers}
          active={filter === 'singers'}
          icon={<MusicalNoteIcon size={14} color={filter === 'singers' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setFilter('singers')}
        />
        <SonixPill
          label={t.artists.podcasts}
          active={filter === 'podcasts'}
          icon={<PodcastMicIcon size={14} color={filter === 'podcasts' ? palette.textOnPrimary : palette.primary} />}
          onPress={() => setFilter('podcasts')}
        />
      </View>

      <View style={{ gap: 12 }}>
        {visibleArtists.map((artist) => (
          <SonixCard key={artist.id}>
            <View style={[styles.row, isRTL && { flexDirection: 'row-reverse' }]}>
              <AnimatedPressable
                onPress={() => router.push(`/artist/${artist.id}`)}
                style={[styles.rowMain, isRTL && { flexDirection: 'row-reverse' }]}
              >
                <LinearGradient colors={artist.avatarColors} style={styles.avatar}>
                  <Text style={styles.initials}>{artist.initials}</Text>
                  {artist.liveEvents.some((e) => e.liveNow) && (
                    <View style={[styles.liveBadge, { backgroundColor: palette.danger }]}>
                      <Text style={styles.liveText}>LIVE</Text>
                    </View>
                  )}
                </LinearGradient>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>{artist.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minWidth: 0 }}>
                    <PlatformIcon platform={artist.platformPrimary} size={13} />
                    <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                      {artist.isPodcastCreator ? 'Castbox Creator' : artist.platformPrimary.toUpperCase()} • {artist.monthlyListeners}
                    </Text>
                  </View>
                  <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 3 }} numberOfLines={2}>
                    {artist.bio}
                  </Text>
                </View>
              </AnimatedPressable>

              <SonixButton
                label={artist.followed ? t.artists.following : t.artists.follow}
                active={artist.followed}
                compact
                onPress={() => toggleFollowArtist(artist.id)}
              />
            </View>
          </SonixCard>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
  },
  heading: {
    fontSize: 16,
    fontWeight: '900',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    position: 'relative',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 18,
  },
  liveBadge: {
    position: 'absolute',
    bottom: -4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '900',
  },
  name: {
    fontSize: 15,
    fontWeight: '900',
  },
});
