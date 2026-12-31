import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ThemeEffectsSettings, ThemePalette, UIStyleId } from '../../types';
import { applyWebStyle, getSurfaceTokens, UI_STYLES } from '../../theme/uiStyles';
import {
  CheckIcon,
  MusicalNoteIcon,
  PlayPauseIcon,
  RefreshIcon,
  RepeatIcon,
  ShuffleIcon,
  SkipIcon,
  TabHomeNoteIcon,
  TabLibraryNoteIcon,
  TabPodcastsNoteIcon,
  TabSearchNoteIcon,
} from '../icons/MusicalNoteIcons';

type PreviewScreen = 'home' | 'artists' | 'list' | 'player';

interface ThemePreviewCardProps {
  previewStyle: UIStyleId;
  previewPalette: ThemePalette;
  currentStyle: UIStyleId;
  currentPalette: ThemePalette;
  effects: ThemeEffectsSettings;
  hasUnsavedChanges?: boolean;
  onApply?: () => void;
  onReset?: () => void;
}

export function ThemePreviewCard({
  previewStyle,
  previewPalette,
  currentStyle,
  currentPalette,
  effects,
  hasUnsavedChanges = false,
  onApply,
  onReset,
}: ThemePreviewCardProps) {
  const [screen, setScreen] = useState<PreviewScreen>('player');
  const [compareCurrent, setCompareCurrent] = useState(false);

  const activeStyle = compareCurrent ? currentStyle : previewStyle;
  const activePalette = compareCurrent ? currentPalette : previewPalette;
  const styleDesc = UI_STYLES[activeStyle] ?? UI_STYLES['modern-ios'];

  const cardTokens = getSurfaceTokens(activeStyle, activePalette, {
    variant: 'card',
    elevated: true,
    effects,
  });
  const navTokens = getSurfaceTokens(activeStyle, activePalette, {
    variant: 'nav',
    effects,
  });
  const pillTokens = getSurfaceTokens(activeStyle, activePalette, {
    variant: 'active',
    effects,
  });

  const tabs: Array<{ id: PreviewScreen; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'artists', label: 'Artists' },
    { id: 'list', label: 'Music List' },
    { id: 'player', label: 'Now Playing' },
  ];

  return (
    <View style={[styles.wrapper, { borderColor: previewPalette.border, backgroundColor: previewPalette.surface }]}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: previewPalette.textPrimary }]}>
            Live Theme Preview
          </Text>
          <Text style={{ color: previewPalette.textSecondary, fontSize: 11.5 }}>
            {compareCurrent ? 'Showing CURRENT' : 'Showing PREVIEW'}: {styleDesc.name} • {activePalette.name}
          </Text>
        </View>
        <Pressable
          onPress={() => setCompareCurrent((c) => !c)}
          style={[
            styles.compareChip,
            {
              backgroundColor: compareCurrent ? previewPalette.primary : previewPalette.surfaceElevated,
              borderColor: previewPalette.border,
            },
          ]}
        >
          <RefreshIcon
            size={12}
            color={compareCurrent ? previewPalette.textOnPrimary : previewPalette.textPrimary}
          />
          <Text
            style={{
              color: compareCurrent ? previewPalette.textOnPrimary : previewPalette.textPrimary,
              fontSize: 11,
              fontWeight: '800',
            }}
          >
            {compareCurrent ? 'Current' : 'Compare'}
          </Text>
        </Pressable>
      </View>

      {/* Screen Switcher */}
      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const sel = screen === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setScreen(tab.id)}
              style={[
                styles.screenTab,
                {
                  backgroundColor: sel ? previewPalette.primary : previewPalette.surfaceElevated,
                  borderColor: sel ? previewPalette.primary : previewPalette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: sel ? previewPalette.textOnPrimary : previewPalette.textSecondary,
                  fontSize: 11,
                  fontWeight: '800',
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Miniature Phone Canvas */}
      <View
        style={[
          styles.phoneFrame,
          {
            backgroundColor: activePalette.background,
            borderColor: activePalette.border,
          },
        ]}
      >
        {activeStyle !== 'minimalism' && activeStyle !== 'neumorphism' && (
          <LinearGradient
            colors={[`${activePalette.gradientStart}44`, 'transparent', `${activePalette.gradientEnd}38`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}

        {/* Mini App Header */}
        <View style={styles.miniHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={[styles.miniLogoDot, { backgroundColor: activePalette.primary }]} />
            <Text style={{ color: activePalette.textPrimary, fontSize: 12.5, fontWeight: '900' }}>
              SONIX
            </Text>
          </View>
          <View style={[styles.miniBadge, applyWebStyle(pillTokens.container, pillTokens.webExtra)]}>
            <Text style={{ color: activePalette.textOnPrimary, fontSize: 9.5, fontWeight: '900' }}>
              {styleDesc.badge}
            </Text>
          </View>
        </View>

        {screen === 'home' && (
          <View style={{ gap: 8 }}>
            <LinearGradient
              colors={[activePalette.gradientStart, activePalette.gradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.miniHero, { borderRadius: Math.max(8, Math.round(styleDesc.radiusCard * 0.7)) }]}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>Trending Mix</Text>
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 10 }}>
                Full-Length Hi-Fi Stream • Live
              </Text>
            </LinearGradient>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['Discover', 'Reels', 'Podcasts'].map((lbl, idx) => (
                <View
                  key={lbl}
                  style={[
                    styles.miniTile,
                    applyWebStyle(cardTokens.container, cardTokens.webExtra),
                    { flex: 1 },
                  ]}
                >
                  <View
                    style={[
                      styles.miniSwatchCircle,
                      {
                        backgroundColor:
                          idx === 0
                            ? activePalette.primary
                            : idx === 1
                              ? activePalette.secondary
                              : activePalette.accent,
                      },
                    ]}
                  />
                  <Text style={{ color: activePalette.textPrimary, fontSize: 10, fontWeight: '800' }} numberOfLines={1}>
                    {lbl}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {screen === 'artists' && (
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
            {[
              { name: 'Yas', role: '84 tracks', c: activePalette.primary },
              { name: 'Weeknd', role: 'Top Artist', c: activePalette.secondary },
              { name: 'Shadmehr', role: 'Discography', c: activePalette.accent },
            ].map((art) => (
              <View
                key={art.name}
                style={[
                  styles.miniArtistCard,
                  applyWebStyle(cardTokens.container, cardTokens.webExtra),
                ]}
              >
                <View style={[styles.miniAvatar, { backgroundColor: art.c }]}>
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>{art.name.slice(0, 2)}</Text>
                </View>
                <Text style={{ color: activePalette.textPrimary, fontSize: 10.5, fontWeight: '800' }} numberOfLines={1}>
                  {art.name}
                </Text>
                <Text style={{ color: activePalette.textSecondary, fontSize: 9 }} numberOfLines={1}>
                  {art.role}
                </Text>
              </View>
            ))}
          </View>
        )}

        {screen === 'list' && (
          <View style={{ gap: 6 }}>
            {[
              { title: 'Separ (Full Studio)', artist: 'Yas • 7:13', c: activePalette.primary },
              { title: 'Blinding Lights', artist: 'The Weeknd • 3:20', c: activePalette.secondary },
              { title: 'Midnight Symphony', artist: 'SoundCloud • 4:18', c: activePalette.accent },
            ].map((row) => (
              <View
                key={row.title}
                style={[styles.miniRow, applyWebStyle(cardTokens.container, cardTokens.webExtra)]}
              >
                <View style={[styles.miniThumb, { backgroundColor: row.c }]} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: activePalette.textPrimary, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
                    {row.title}
                  </Text>
                  <Text style={{ color: activePalette.textSecondary, fontSize: 9.5 }} numberOfLines={1}>
                    {row.artist}
                  </Text>
                </View>
                <PlayPauseIcon playing={false} size={13} color={activePalette.primary} />
              </View>
            ))}
          </View>
        )}

        {screen === 'player' && (
          <View style={[styles.miniPlayerCard, applyWebStyle(cardTokens.container, cardTokens.webExtra)]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <LinearGradient
                colors={[activePalette.gradientStart, activePalette.gradientEnd]}
                style={[styles.miniAlbum, { borderRadius: Math.max(8, Math.round(styleDesc.radiusButton * 0.7)) }]}
              >
                <MusicalNoteIcon size={20} color="#FFFFFF" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ color: activePalette.textPrimary, fontSize: 12, fontWeight: '900' }} numberOfLines={1}>
                  Full-Length Studio Master
                </Text>
                <Text style={{ color: activePalette.textSecondary, fontSize: 10 }} numberOfLines={1}>
                  {styleDesc.name} • {activePalette.name}
                </Text>
                <View style={[styles.miniProgressTrack, { backgroundColor: activePalette.divider }]}>
                  <View style={[styles.miniProgressFill, { backgroundColor: activePalette.primary, width: '64%' }]} />
                </View>
              </View>
            </View>
            <View style={styles.miniTransport}>
              <ShuffleIcon size={12} color={activePalette.textSecondary} />
              <SkipIcon direction="prev" size={14} color={activePalette.textPrimary} />
              <View style={[styles.miniPlayBtn, { backgroundColor: activePalette.primary }]}>
                <PlayPauseIcon playing size={12} color={activePalette.textOnPrimary} />
              </View>
              <SkipIcon direction="next" size={14} color={activePalette.textPrimary} />
              <RepeatIcon size={12} color={activePalette.primary} />
            </View>
          </View>
        )}

        {/* Mini Bottom Nav */}
        <View style={[styles.miniNav, applyWebStyle(navTokens.container, navTokens.webExtra)]}>
          <TabHomeNoteIcon size={14} color={activePalette.primary} filled />
          <TabSearchNoteIcon size={14} color={activePalette.textSecondary} />
          <TabPodcastsNoteIcon size={14} color={activePalette.textSecondary} />
          <TabLibraryNoteIcon size={14} color={activePalette.textSecondary} />
        </View>
      </View>

      {/* Action Footer */}
      {(onApply || onReset) && (
        <View style={styles.actionRow}>
          {onApply && (
            <Pressable
              onPress={onApply}
              style={[
                styles.actionBtn,
                {
                  flex: 1,
                  backgroundColor: hasUnsavedChanges ? previewPalette.primary : previewPalette.surfaceElevated,
                  borderColor: previewPalette.primary,
                },
              ]}
            >
              <CheckIcon
                size={13}
                color={hasUnsavedChanges ? previewPalette.textOnPrimary : previewPalette.primary}
              />
              <Text
                style={{
                  color: hasUnsavedChanges ? previewPalette.textOnPrimary : previewPalette.textPrimary,
                  fontSize: 12,
                  fontWeight: '800',
                }}
              >
                {hasUnsavedChanges ? 'Apply Preview Theme' : 'Theme Active'}
              </Text>
            </Pressable>
          )}
          {onReset && (
            <Pressable
              onPress={onReset}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: previewPalette.surfaceElevated,
                  borderColor: previewPalette.border,
                },
              ]}
            >
              <RefreshIcon size={13} color={previewPalette.textPrimary} />
              <Text style={{ color: previewPalette.textPrimary, fontSize: 12, fontWeight: '800' }}>
                Reset Defaults
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    gap: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  compareChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 6,
  },
  screenTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  phoneFrame: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 11,
    gap: 10,
    overflow: 'hidden',
  },
  miniHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniLogoDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  miniBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  miniHero: {
    padding: 12,
    gap: 3,
  },
  miniTile: {
    padding: 8,
    alignItems: 'center',
    gap: 5,
  },
  miniSwatchCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  miniArtistCard: {
    flex: 1,
    padding: 8,
    alignItems: 'center',
    gap: 4,
  },
  miniAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 7,
  },
  miniThumb: {
    width: 24,
    height: 24,
    borderRadius: 7,
  },
  miniPlayerCard: {
    padding: 10,
    gap: 10,
  },
  miniAlbum: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniProgressTrack: {
    height: 4,
    borderRadius: 2,
    marginTop: 7,
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  miniTransport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  miniPlayBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
});
