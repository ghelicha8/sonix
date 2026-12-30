import * as Sharing from 'expo-sharing';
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
import { captureRef } from 'react-native-view-shot';
import {
  CassetteIcon,
  CheckIcon,
  ImageFrameIcon,
  MusicalNoteIcon,
  QrCodeSvg,
  SonixCrystalLogo,
  SparklesIcon,
  VideoFilmIcon,
  VinylDiscIcon,
} from '../src/components/icons/MusicalNoteIcons';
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
  const storyViewRef = useRef<React.ComponentRef<typeof View>>(null);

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

  const activeLineObj = currentTrack?.lyrics[selectedLineIdx] ?? currentTrack?.lyrics[0];
  const activeLyric = activeLineObj
    ? settings.contentLanguage === 'original'
      ? activeLineObj.original
      : activeLineObj[settings.contentLanguage] || activeLineObj.original
    : currentTrack?.title || 'Sonix Live Audio';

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

  const handleExportPng = async (transparentBg: boolean) => {
    if (!currentTrack) {
      setExportStatus('Play any live track first to export a Story or Sticker.');
      return;
    }

    if (Platform.OS !== 'web' && storyViewRef.current) {
      try {
        const uri = await captureRef(storyViewRef as never, {
          format: 'png',
          quality: 1.0,
          result: 'tmpfile',
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: transparentBg ? 'Share Sonix Sticker PNG' : 'Share Sonix Story PNG',
          });
        }
        setExportStatus(
          `Captured high-res PNG (${transparentBg ? 'Sticker' : 'Story Card'}) via react-native-view-shot & opened Share Sheet.`
        );
        return;
      } catch (err) {
        setExportStatus(
          `Native capture fallback: ${err instanceof Error ? err.message : 'Unable to capture view'}`
        );
        return;
      }
    }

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
        `Exported PNG (${transparentBg ? 'Transparent Sticker 720x720' : 'Story Card 720x1280'}) stamped with 3D Sonix Logo + QR.`
      );
    }
  };

  const handleExportVideo = async () => {
    if (!currentTrack) return;
    setRecordingClip(true);
    setExportStatus('Rendering animated spinning Story/Reel clip...');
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
      setExportStatus('Exported animated Reel clip (.webm) stamped with Sonix Logo + QR.');
    } else {
      await handleExportPng(false);
    }
  };

  const templates: Array<{ id: TemplateType; label: string; icon: (c: string) => React.ReactNode }> = [
    { id: 'vinyl', label: 'Spinning Vinyl', icon: (c) => <VinylDiscIcon size={14} color={c} /> },
    { id: 'cassette', label: 'Lo-Fi Cassette', icon: (c) => <CassetteIcon size={14} color={c} /> },
    { id: 'crystal-card', label: 'Crystal Card', icon: (c) => <ImageFrameIcon size={14} color={c} /> },
    { id: 'transparent-sticker', label: 'Transparent Sticker', icon: (c) => <SparklesIcon size={14} color={c} /> },
  ];

  const accentColor = currentTrack?.coverColors[0] || palette.primary;

  return (
    <ModalShell title="Story / Reel Studio" subtitle="High-Res PNG Sticker & Native Share Exporter">
      <ScrollView
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hRow}
        >
          {templates.map((item) => (
            <SonixPill
              key={item.id}
              label={item.label}
              active={template === item.id}
              icon={item.icon(template === item.id ? palette.textOnPrimary : palette.primary)}
              onPress={() => setTemplate(item.id)}
            />
          ))}
        </ScrollView>

        <View
          ref={storyViewRef}
          collapsable={false}
          style={{
            backgroundColor: template === 'transparent-sticker' ? 'transparent' : palette.backgroundSecondary,
            borderRadius: 22,
          }}
        >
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
                  <View style={[styles.vinylCenter, { backgroundColor: accentColor }]}>
                    <MusicalNoteIcon size={22} color="#FFFFFF" />
                  </View>
                </Animated.View>
              )}
            </View>

            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 18, textAlign: 'center' }}>
              {currentTrack?.title || 'Select any live track'}
            </Text>
            <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12.5, textAlign: 'center', marginTop: 2 }}>
              {currentTrack?.artistName || 'Sonix Real Audio'}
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

            <View style={[styles.watermarkRow, { borderTopColor: palette.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <SonixCrystalLogo size={34} />
                <View>
                  <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13 }}>
                    Sonix
                  </Text>
                  <Text style={{ color: palette.primary, fontSize: 10.5, fontWeight: '700' }}>
                    sonix.app/track/{currentTrack?.id || 'live'}
                  </Text>
                </View>
              </View>
              <QrCodeSvg value={`https://sonix.app/track/${currentTrack?.id || 'live'}`} size={60} />
            </View>
          </SonixCard>
        </View>

        {currentTrack && currentTrack.lyrics.length > 0 && (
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
        )}

        <View style={styles.exportRow}>
          <SonixButton
            label="Export PNG Card"
            active
            icon={<ImageFrameIcon size={15} color={palette.textOnPrimary} />}
            onPress={() => void handleExportPng(false)}
            style={{ flex: 1 }}
          />
          <SonixButton
            label="Transparent Sticker"
            icon={<SparklesIcon size={15} color={palette.primary} />}
            onPress={() => void handleExportPng(true)}
            style={{ flex: 1 }}
          />
        </View>
        <SonixButton
          label={recordingClip ? 'Rendering Reel...' : 'Export Animated Reel (WebM / Share)'}
          active={recordingClip}
          icon={<VideoFilmIcon size={15} color={recordingClip ? palette.textOnPrimary : palette.primary} />}
          onPress={() => void handleExportVideo()}
        />

        {exportStatus && (
          <SonixCard style={{ borderColor: palette.success }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CheckIcon size={15} color={palette.success} />
              <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12.5, flex: 1 }}>
                {exportStatus}
              </Text>
            </View>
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
    paddingHorizontal: 16,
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
