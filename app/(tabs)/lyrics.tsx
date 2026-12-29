import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SAFE_SCROLL_PADDING_BOTTOM } from '../../src/components/layout/AppShell';
import { AnimatedPressable } from '../../src/components/ui/AnimatedPressable';
import {
  SonixButton,
  SonixCard,
  SonixPill,
  TrackCoverArt,
} from '../../src/components/ui/SonixPrimitives';
import { WORD_TRANSLATION_DICT } from '../../src/data/catalog';
import { useSonixStore } from '../../src/state/SonixStore';
import { useSonixTheme } from '../../src/theme/ThemeContext';

/**
 * LYRICS SCREEN — STRICT SINGLE-RESPONSIBILITY (Pillar 1):
 * ZERO language-picker pills (Original | English | فارسی | العربية | 中文) and ZERO settings toggles!
 * Language selection & Dual-Line / Pinyin defaults live EXCLUSIVELY inside Settings.
 *
 * CONTAINS ONLY:
 * - Active track synced line-by-line lyrics (rendered automatically in the language chosen in Settings)
 * - Tap-Line Seek
 * - Tap-Word Translate popup
 * - Compact Action Bar: Karaoke / Vocal Pitch Coach, Vocab Deck / Quote Vault, Floating Lyrics, 1-Tap Share Lyrics Story/Reel
 */
export default function LyricsScreen() {
  const router = useRouter();
  const {
    currentTrack,
    positionSec,
    seekTo,
    settings,
    floatingLyricsOpen,
    setFloatingLyricsOpen,
    vocabDeck,
    quoteVault,
    saveVocabWord,
    saveLyricQuote,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();

  const [karaokeOpen, setKaraokeOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [selectedWord, setSelectedWord] = useState<{
    word: string;
    translation: string;
  } | null>(null);
  const [pitchAccuracy, setPitchAccuracy] = useState(94);

  const activeIndex = useMemo(() => {
    let idx = 0;
    currentTrack.lyrics.forEach((line, i) => {
      if (positionSec >= line.timeSec) idx = i;
    });
    return idx;
  }, [currentTrack.lyrics, positionSec]);

  const handleWordTap = (rawWord: string) => {
    const clean = rawWord.replace(/[.,!?"'()[\]]/g, '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    const entry = WORD_TRANSLATION_DICT[key] ?? WORD_TRANSLATION_DICT[clean];
    const targetLang = settings.contentLanguage === 'original' ? 'fa' : settings.contentLanguage;
    const translated = entry
      ? entry[targetLang] || entry.en
      : `${clean} (${targetLang.toUpperCase()} contextual gloss)`;
    setSelectedWord({ word: clean, translation: translated });
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: SAFE_SCROLL_PADDING_BOTTOM },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Active Track Strip */}
      <SonixCard elevated>
        <View style={[styles.trackHeader, isRTL && { flexDirection: 'row-reverse' }]}>
          <TrackCoverArt track={currentTrack} size={48} radius={12} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 15 }} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
              {currentTrack.artistName}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 2 }}>
              {t.lyrics.tapLineSeek}
            </Text>
          </View>
        </View>
      </SonixCard>

      {/* Compact Action Bar: Karaoke/Pitch Coach, Vocab/Quote Vault, Floating Lyrics, 1-Tap Share Story/Reel */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionRow}>
        <SonixPill
          label={`🎤 ${t.lyrics.karaokeCoach}`}
          active={karaokeOpen}
          onPress={() => {
            setKaraokeOpen((v) => !v);
            setPitchAccuracy(88 + Math.floor(Math.random() * 11));
          }}
        />
        <SonixPill
          label={`📚 ${t.lyrics.vocabVault} (${vocabDeck.length + quoteVault.length})`}
          active={vaultOpen}
          onPress={() => setVaultOpen((v) => !v)}
        />
        <SonixPill
          label={`✨ ${t.lyrics.floatingLyrics}`}
          active={floatingLyricsOpen}
          onPress={() => setFloatingLyricsOpen(!floatingLyricsOpen)}
        />
        <SonixPill
          label={`🎬 ${t.lyrics.shareStory}`}
          active
          onPress={() => router.push('/story-maker')}
        />
      </ScrollView>

      {/* Optional Karaoke / Vocal Pitch Coach HUD */}
      {karaokeOpen && (
        <SonixCard style={{ borderColor: palette.primary }}>
          <View style={styles.rowBetween}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
              🎤 Karaoke & Real-Time Vocal Pitch Coach
            </Text>
            <Text style={{ color: palette.success, fontWeight: '900', fontSize: 13 }}>
              {pitchAccuracy}% On-Pitch
            </Text>
          </View>
          <View style={styles.pitchBarRow}>
            {[0.4, 0.72, 0.9, 0.65, 0.88, 0.95, 0.78, 0.84, 0.92, 0.68].map((h, idx) => (
              <View
                key={idx}
                style={{
                  flex: 1,
                  height: Math.round(h * 32),
                  borderRadius: 4,
                  backgroundColor: idx === 5 ? palette.success : palette.primary,
                  opacity: idx === 5 ? 1 : 0.65,
                }}
              />
            ))}
          </View>
        </SonixCard>
      )}

      {/* Optional Vocab Deck / Quote Vault Drawer */}
      {vaultOpen && (
        <SonixCard>
          <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13, marginBottom: 8 }}>
            📚 Vocab Deck ({vocabDeck.length}) & Quote Vault ({quoteVault.length})
          </Text>
          <View style={{ gap: 6 }}>
            {vocabDeck.slice(0, 4).map((v) => (
              <View key={v.id} style={[styles.vaultItem, { borderColor: palette.border }]}>
                <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }}>
                  {v.word} → <Text style={{ color: palette.primary }}>{v.translation}</Text>
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>{v.trackTitle}</Text>
              </View>
            ))}
            {quoteVault.slice(0, 3).map((q) => (
              <View key={q.id} style={[styles.vaultItem, { borderColor: palette.border }]}>
                <Text style={{ color: palette.text, fontStyle: 'italic', fontSize: 12 }}>
                  &ldquo;{q.text}&rdquo;
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>— {q.artistName}</Text>
              </View>
            ))}
          </View>
        </SonixCard>
      )}

      {/* Tap-Word Instant Translation Popup */}
      {selectedWord && (
        <SonixCard elevated style={{ borderColor: palette.accent }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.accent, fontWeight: '800', fontSize: 11 }}>
                {t.lyrics.tapWordTranslate.toUpperCase()}
              </Text>
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 16, marginTop: 2 }}>
                {selectedWord.word} → {selectedWord.translation}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <SonixButton
                label="Save"
                active
                compact
                onPress={() => {
                  saveVocabWord(
                    selectedWord.word,
                    selectedWord.translation,
                    settings.contentLanguage
                  );
                  setSelectedWord(null);
                }}
              />
              <SonixButton label="✕" compact onPress={() => setSelectedWord(null)} />
            </View>
          </View>
        </SonixCard>
      )}

      {/* Synced Line-by-Line Lyrics (Auto-rendered in Settings language + optional Dual-Line & Pinyin) */}
      <View style={{ gap: 12 }}>
        {currentTrack.lyrics.map((line, index) => {
          const isActive = index === activeIndex;
          const primaryText =
            settings.contentLanguage === 'original'
              ? line.original
              : line[settings.contentLanguage] || line.original;
          const secondaryText =
            settings.dualLineLyrics && settings.contentLanguage !== 'original'
              ? line.original
              : settings.dualLineLyrics
                ? line.fa !== line.original
                  ? line.fa
                  : line.en
                : null;
          const words = primaryText.split(/\s+/);

          return (
            <SonixCard
              key={`${line.timeSec}-${index}`}
              elevated={isActive}
              onPress={() => seekTo(line.timeSec)}
              style={[
                isActive && {
                  borderColor: palette.primary,
                  transform: [{ scale: 1.015 }],
                },
                !isActive && { opacity: 0.78 },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: '800' }}>
                  {Math.floor(line.timeSec / 60)}:{String(line.timeSec % 60).padStart(2, '0')}
                </Text>
                <AnimatedPressable
                  onPress={() => saveLyricQuote(primaryText)}
                  style={{ paddingHorizontal: 6, paddingVertical: 2 }}
                >
                  <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
                    + Quote
                  </Text>
                </AnimatedPressable>
              </View>

              {/* Tappable Words for Instant Translation */}
              <View style={styles.wordWrap}>
                {words.map((w, wIdx) => (
                  <AnimatedPressable key={`${wIdx}-${w}`} onPress={() => handleWordTap(w)}>
                    <Text
                      style={[
                        styles.lyricMain,
                        {
                          color: isActive ? palette.text : palette.textMuted,
                          fontSize: isActive ? 18.5 : 15.5,
                          fontWeight: isActive ? '900' : '600',
                          textShadowColor: isActive ? palette.glow : 'transparent',
                          textShadowRadius: isActive ? 10 : 0,
                        },
                      ]}
                    >
                      {w}{' '}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              {secondaryText && (
                <Text
                  style={{
                    color: palette.primary,
                    fontSize: 13,
                    fontWeight: '600',
                    marginTop: 6,
                    opacity: isActive ? 1 : 0.75,
                  }}
                >
                  {secondaryText}
                </Text>
              )}

              {settings.showPinyinRomanization && line.pinyin && (
                <Text
                  style={{
                    color: palette.textMuted,
                    fontSize: 11.5,
                    fontStyle: 'italic',
                    marginTop: 4,
                  }}
                >
                  {line.pinyin}
                </Text>
              )}
            </SonixCard>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
  },
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionRow: {
    gap: 8,
    paddingVertical: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  pitchBarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
    height: 36,
    marginTop: 10,
  },
  vaultItem: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
  },
  wordWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  lyricMain: {
    lineHeight: 26,
  },
});
