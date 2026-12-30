import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BookVaultIcon,
  CloseIcon,
  MicIcon,
  MusicalNoteIcon,
  SparklesIcon,
  VideoFilmIcon,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import { SonixButton, SonixCard, SonixPill } from '../src/components/ui/SonixPrimitives';
import { translateTextLive } from '../src/features/search-lyrics/lyricsClient';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

/**
 * FULL-SCREEN LYRICS MODAL (Opened from Now Playing Player -> Lyrics button):
 * - NEVER a bottom tab.
 * - ZERO language-picker buttons (Content Language lives strictly in Settings).
 * - Live LRCLIB timestamped synced lyrics + SQLite offline cache + Tap-Line Seek + Tap-Word Translate.
 */
export default function LyricsModalScreen() {
  const router = useRouter();
  const {
    currentTrack,
    positionSec,
    seekTo,
    settings,
    isLoadingLyrics,
    floatingLyricsOpen,
    setFloatingLyricsOpen,
    vocabDeck,
    quoteVault,
    saveVocabWord,
    saveLyricQuote,
  } = useSonixStore();
  const { palette, t, isRTL } = useSonixTheme();

  const [selectedWord, setSelectedWord] = useState<{ word: string; translation: string; loading?: boolean } | null>(null);
  const [karaokeOpen, setKaraokeOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [quoteToast, setQuoteToast] = useState<string | null>(null);

  const lines = currentTrack?.lyrics ?? [];
  const activeIndex = useMemo(() => {
    if (!lines.length) return -1;
    let idx = 0;
    for (let i = 0; i < lines.length; i++) {
      if (positionSec >= lines[i].timeSec) idx = i;
    }
    return idx;
  }, [lines, positionSec]);

  const handleWordTap = async (rawWord: string) => {
    const clean = rawWord.replace(/[.,!?'"()]/g, '').trim();
    if (!clean) return;
    const targetLang = settings.contentLanguage === 'original' ? 'fa' : settings.contentLanguage;
    setSelectedWord({ word: clean, translation: 'Translating live...', loading: true });
    const translated = await translateTextLive(clean, targetLang);
    setSelectedWord({ word: clean, translation: translated, loading: false });
  };

  return (
    <ModalShell
      title={t.tabs.lyrics}
      subtitle={currentTrack ? `${currentTrack.title} • ${currentTrack.artistName}` : t.lyrics.noTrack}
    >
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <SonixPill
            label={t.lyrics.karaokeCoach}
            active={karaokeOpen}
            icon={<MicIcon size={13} color={karaokeOpen ? palette.textOnPrimary : palette.primary} />}
            onPress={() => setKaraokeOpen((v) => !v)}
          />
          <SonixPill
            label={t.lyrics.vocabVault}
            active={vaultOpen}
            icon={<BookVaultIcon size={13} color={vaultOpen ? palette.textOnPrimary : palette.primary} />}
            onPress={() => setVaultOpen((v) => !v)}
          />
          <SonixPill
            label={t.lyrics.floatingLyrics}
            active={floatingLyricsOpen}
            icon={<SparklesIcon size={13} color={floatingLyricsOpen ? palette.textOnPrimary : palette.primary} />}
            onPress={() => setFloatingLyricsOpen(!floatingLyricsOpen)}
          />
          <SonixPill
            label={t.lyrics.shareStory}
            icon={<VideoFilmIcon size={13} color={palette.primary} />}
            onPress={() => router.push('/story-maker')}
          />
        </View>

        {quoteToast && (
          <SonixCard style={{ borderColor: palette.primary }}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800' }}>{quoteToast}</Text>
          </SonixCard>
        )}

        {karaokeOpen && (
          <SonixCard style={{ borderColor: palette.primary }}>
            <Text style={{ color: palette.primary, fontWeight: '900', fontSize: 13 }}>
              Karaoke Vocal Coach
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
              Live vocal pitch alignment synced to active playback timeline.
            </Text>
          </SonixCard>
        )}

        {vaultOpen && (
          <SonixCard style={{ borderColor: palette.secondary, gap: 8 }}>
            <Text style={{ color: palette.secondary, fontWeight: '900', fontSize: 13 }}>
              Saved Vocabulary ({vocabDeck.length}) & Lyric Quotes ({quoteVault.length})
            </Text>
            {vocabDeck.slice(0, 6).map((v) => (
              <Text key={v.id} style={{ color: palette.text, fontSize: 12 }}>
                • {v.word} → {v.translation} ({v.trackTitle})
              </Text>
            ))}
            {quoteVault.slice(0, 4).map((q) => (
              <Text key={q.id} style={{ color: palette.textMuted, fontSize: 12, fontStyle: 'italic' }}>
                "{q.text}" — {q.artistName}
              </Text>
            ))}
          </SonixCard>
        )}

        {selectedWord && (
          <SonixCard elevated style={{ borderColor: palette.primary }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: '800' }}>
                  {t.lyrics.tapWordTranslate}
                </Text>
                <Text style={{ color: palette.text, fontSize: 15.5, fontWeight: '900', marginTop: 3 }}>
                  {selectedWord.word} → {selectedWord.translation}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {!selectedWord.loading && (
                  <SonixButton
                    label="Save"
                    active
                    compact
                    onPress={() => {
                      saveVocabWord(
                        selectedWord.word,
                        selectedWord.translation,
                        settings.contentLanguage === 'original' ? 'fa' : settings.contentLanguage
                      );
                      setSelectedWord(null);
                    }}
                  />
                )}
                <SonixButton
                  compact
                  icon={<CloseIcon size={14} color={palette.text} />}
                  onPress={() => setSelectedWord(null)}
                />
              </View>
            </View>
          </SonixCard>
        )}

        {!currentTrack ? (
          <SonixCard>
            <View style={{ alignItems: 'center', paddingVertical: 26, gap: 10 }}>
              <MusicalNoteIcon size={30} color={palette.primary} />
              <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }}>
                {t.lyrics.noTrack}
              </Text>
            </View>
          </SonixCard>
        ) : isLoadingLyrics && lines.length === 0 ? (
          <SonixCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 20 }}>
              <ActivityIndicator size="small" color={palette.primary} />
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                Fetching live timestamped synced lyrics from LRCLIB...
              </Text>
            </View>
          </SonixCard>
        ) : lines.length === 0 ? (
          <SonixCard>
            <Text style={{ color: palette.textMuted, fontSize: 13, lineHeight: 20 }}>
              No synced `.lrc` lyrics found on LRCLIB for "{currentTrack.title}" by {currentTrack.artistName}.
            </Text>
          </SonixCard>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>
              {t.lyrics.tapLineSeek}
            </Text>
            {lines.map((line, idx) => {
              const active = idx === activeIndex;
              const translated =
                settings.contentLanguage !== 'original' ? line[settings.contentLanguage] : '';
              const words = line.original.split(/\s+/);
              return (
                <SonixCard
                  key={`${line.timeSec}-${idx}`}
                  style={[
                    active && {
                      borderColor: palette.primary,
                      borderWidth: 1.5,
                    },
                  ]}
                >
                  <AnimatedPressable
                    onPress={() => seekTo(line.timeSec)}
                    onLongPress={() => {
                      saveLyricQuote(line.original);
                      setQuoteToast('Saved lyric line to Quote Vault.');
                      setTimeout(() => setQuoteToast(null), 1800);
                    }}
                  >
                    <View style={[styles.wordsWrap, isRTL && { flexDirection: 'row-reverse' }]}>
                      {words.map((w, wIdx) => (
                        <AnimatedPressable
                          key={`${idx}-${wIdx}`}
                          onPress={() => void handleWordTap(w)}
                          stopPropagation
                          style={{ paddingVertical: 2, paddingHorizontal: 2 }}
                        >
                          <Text
                            style={{
                              color: active ? palette.primary : palette.text,
                              fontSize: active ? 18 : 15,
                              fontWeight: active ? '900' : '600',
                            }}
                          >
                            {w}
                          </Text>
                        </AnimatedPressable>
                      ))}
                    </View>
                    {settings.dualLineLyrics && translated && translated !== line.original ? (
                      <Text
                        style={{
                          color: palette.textMuted,
                          fontSize: 13,
                          marginTop: 5,
                          textAlign: isRTL ? 'right' : 'left',
                        }}
                      >
                        {translated}
                      </Text>
                    ) : null}
                  </AnimatedPressable>
                </SonixCard>
              );
            })}
          </View>
        )}
      </ScrollView>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 14,
    paddingBottom: 48,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  wordsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
});
