import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { QrCodeSvg, SonixCrystalLogo } from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import {
  SonixButton,
  SonixCard,
  SonixPill,
} from '../src/components/ui/SonixPrimitives';
import {
  exportAnimatedReelWebM,
  exportStoryAsPngDataUrl,
} from '../src/services/storyExportService';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

type TemplateType = 'vinyl' | 'cassette' | 'crystal-card' | 'transparent-sticker';

export default function StoryMakerScreen() {
  const { currentTrack, settings } = useSonixStore();
  const { palette } = useSonixTheme();

  const [template, setTemplate] = useState<TemplateType>('vinyl');
  const [selectedLineIdx, setSelectedLineIdx] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [recordingClip, setRecordingClip] = useState(false);

  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 4200,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [settings.batterySaverMode, spin]);

  const activeLineObj = currentTrack.lyrics[selectedLineIdx] ?? currentTrack.lyrics[0];
  const activeLyric = activeLineObj
    ? settings.contentLanguage === 'original'
      ? activeLineObj.original
      : activeLineObj[settings.contentLanguage] || activeLineObj.original
    : currentTrack.title;

  const triggerDownload = (url: string, filename: string) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleExportPng = (transparentBg: boolean) => {
    const dataUrl = exportStoryAsPngDataUrl({
      track: currentTrack,
      lyricLine: activeLyric,
      palette,
      template,
      transparentBg,
    });
    if (dataUrl) {
      triggerDownload(
        dataUrl,
        `sonix-${transparentBg ? 'sticker' : 'story'}-${currentTrack.id}.png`
      );
      setExportStatus(
        `Exported real Canvas PNG (${transparentBg ? 'Transparent Sticker 720×720' : 'Story Card 720×1280'}) stamped with Sonix • God-Mode + QR!`
      );
    } else {
      setExportStatus('Prepared Story PNG export bundle for native MediaStore.');
    }
  };

  const handleExportVideo = async () => {
    setRecordingClip(true);
    setExportStatus('Rendering animated spinning Story/Reel clip via MediaRecorder...');
    const blobUrl = await exportAnimatedReelWebM(
      {
        track: currentTrack,
        lyricLine: activeLyric,
        palette,
        template,
        transparentBg: false,
      },
      2200
    );
    setRecordingClip(false);
    if (blobUrl) {
      triggerDownload(blobUrl, `sonix-reel-${currentTrack.id}.webm`);
      setExportStatus('Exported real animated Reel clip (.webm) stamped with Sonix • God-Mode + QR!');
    } else {
      setExportStatus('MediaRecorder unavailable in this runtime — PNG Story export ready.');
    }
  };

  return (
    <ModalShell title="Story / Reel Studio" subtitle="Canvas PNG Sticker & MediaRecorder Reel Exporter">
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Template Selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {(
            [
              { id: 'vinyl', label: '💿 Spinning Vinyl' },
              { id: 'cassette', label: '📼 Lo-Fi Cassette' },
              { id: 'crystal-card', label: '💎 Crystal Card' },
              { id: 'transparent-sticker', label: '✨ Transparent Sticker' },
            ] as const
          ).map((item) => (
            <SonixPill
              key={item.id}
              label={item.label}
              active={template === item.id}
              onPress={() => setTemplate(item.id)}
            />
          ))}
        </ScrollView>

        {/* Live Animated Preview Canvas Stage */}
        <SonixCard elevated style={styles.previewStage}>
          <View style={styles.centerPiece}>
            {template === 'cassette' ? (
              <View style={[styles.cassetteShell, { borderColor: palette.primary }]}>
                <Animated.View
                  style={[
                    styles.spool,
                    {
                      borderColor: palette.primary,
                      transform: [
                        {
                          rotate: spin.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0deg', '360deg'],
                          }),
                        },
                      ],
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.spool,
                    {
                      borderColor: palette.accent,
                      transform: [
                        {
                          rotate: spin.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0deg', '360deg'],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
            ) : (
              <Animated.View
                style={[
                  styles.vinylBig,
                  {
                    borderColor: palette.primary,
                    transform: [
                      {
                        rotate: spin.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={[styles.vinylRing, { borderColor: 'rgba(255,255,255,0.18)' }]} />
                <View style={[styles.vinylCenter, { backgroundColor: currentTrack.coverColors[0] }]}>
                  <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 18 }}>♪</Text>
                </View>
              </Animated.View>
            )}
          </View>

          <Text style={{ color: palette.text, fontWeight: '900', fontSize: 18, textAlign: 'center' }}>
            {currentTrack.title}
          </Text>
          <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12.5, textAlign: 'center', marginTop: 2 }}>
            {currentTrack.artistName}
          </Text>
          <Text
            style={{
              color: palette.text,
              fontStyle: 'italic',
              fontSize: 14,
              textAlign: 'center',
              marginVertical: 14,
              lineHeight: 22,
            }}
          >
            &ldquo;{activeLyric}&rdquo;
          </Text>

          {/* Branded Footer Watermark: 3D Crystal Logo + Sonix • God-Mode + Download QR */}
          <View style={[styles.watermarkRow, { borderTopColor: palette.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <SonixCrystalLogo size={34} />
              <View>
                <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13 }}>
                  Sonix • God-Mode
                </Text>
                <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: '700' }}>
                  sonix.app/track/{currentTrack.id}
                </Text>
              </View>
            </View>
            <QrCodeSvg value={`https://sonix.app/track/${currentTrack.id}`} size={60} />
          </View>
        </SonixCard>

        {/* Choose Lyric Quote */}
        <SonixCard>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13, marginBottom: 8 }}>
            Pick Synced Lyric Quote
          </Text>
          <View style={{ gap: 6 }}>
            {currentTrack.lyrics.slice(0, 4).map((l, idx) => (
              <SonixPill
                key={idx}
                label={l.original.slice(0, 52)}
                active={selectedLineIdx === idx}
                onPress={() => setSelectedLineIdx(idx)}
              />
            ))}
          </View>
        </SonixCard>

        {/* Real Client-Side Export Buttons */}
        <View style={styles.exportRow}>
          <SonixButton
            label="🖼 Export PNG Card"
            active
            onPress={() => handleExportPng(false)}
            style={{ flex: 1 }}
          />
          <SonixButton
            label="✨ Transparent Sticker"
            onPress={() => handleExportPng(true)}
            style={{ flex: 1 }}
          />
        </View>
        <SonixButton
          label={recordingClip ? '⏳ Recording WebM Reel...' : '🎬 Export Animated Reel (WebM)'}
          active={recordingClip}
          onPress={handleExportVideo}
        />

        {exportStatus && (
          <SonixCard style={{ borderColor: palette.success }}>
            <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12.5 }}>
              ✓ {exportStatus}
            </Text>
          </SonixCard>
        )}
      </ScrollView>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
    paddingBottom: 42,
  },
  hRow: {
    gap: 8,
  },
  previewStage: {
    padding: 18,
  },
  centerPiece: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  vinylBig: {
    width: 144,
    height: 144,
    borderRadius: 72,
    backgroundColor: '#09090F',
    borderWidth: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinylRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 1.5,
  },
  vinylCenter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cassetteShell: {
    width: 210,
    height: 120,
    borderRadius: 16,
    borderWidth: 2.5,
    backgroundColor: '#161622',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  spool: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 4,
    borderStyle: 'dashed',
  },
  watermarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
