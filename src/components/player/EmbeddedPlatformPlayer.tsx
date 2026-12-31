import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  resolveYouTubeStreamUrls,
  searchYouTubeMusicLive,
} from '../../features/aggregator/youtubeClient';
import { useSonixTheme } from '../../theme/ThemeContext';
import type { Track } from '../../types';

import { getNativeVideoComponent } from './nativeVideoLoader';

/**
 * Direct Native Video & Live Media Player (ZERO YouTube Error 152-4 / Error 153!):
 * - Resolves the direct MP4/HLS `videoStreams` URL from InnerTube `ANDROID_VR`/`IOS` + Piped + Invidious.
 * - On Android & iOS: plays the direct video stream inside native **`react-native-video`**
 *   with working `16:9` / `21:9` / `Fill` resizeMode and real Android Picture-in-Picture (PiP)!
 *   Never triggers YouTube's third-party iframe `embeddable: false` Error 152-4!
 * - On Web: plays inside native HTML5 `<video controls playsInline />`.
 */
export function EmbeddedPlatformPlayer({
  track,
  autoplay = true,
  height = 228,
  aspectMode = '16:9',
  pipEnabled = false,
  onFallbackAudioMode,
}: {
  track: Track;
  autoplay?: boolean;
  height?: number;
  aspectMode?: '16:9' | '21:9' | 'fill';
  pipEnabled?: boolean;
  onFallbackAudioMode?: () => void;
}) {
  const { palette } = useSonixTheme();
  const [directVideoUrl, setDirectVideoUrl] = useState<string | null>(track.videoStreamUrl || null);
  const [resolving, setResolving] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  useEffect(() => {
    let active = true;
    setVideoError(null);

    if (track.videoStreamUrl && retrySeed === 0) {
      setDirectVideoUrl(track.videoStreamUrl);
      setResolving(false);
      return;
    }

    (async () => {
      setResolving(true);
      setDirectVideoUrl(null);
      try {
        let vidId = track.youtubeId;
        if (!vidId) {
          const ytVids = await searchYouTubeMusicLive(
            `${track.artistName} ${track.title} official music video`,
            3,
            'videos'
          );
          vidId = ytVids[0]?.youtubeId;
        }
        if (!vidId) {
          if (active) setVideoError('No direct music video stream found for this track.');
          return;
        }
        const resolved = await resolveYouTubeStreamUrls(vidId);
        if (!active) return;
        if (resolved.videoUrl) {
          setDirectVideoUrl(resolved.videoUrl);
        } else {
          setVideoError('Direct MP4 video stream is temporarily unavailable on current network.');
        }
      } catch {
        if (active) setVideoError('Could not fetch direct video stream.');
      } finally {
        if (active) setResolving(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [track.id, track.youtubeId, track.videoStreamUrl, track.artistName, track.title, retrySeed]);

  if (resolving) {
    return (
      <View
        style={[
          styles.fallback,
          { height, backgroundColor: '#05070E', borderColor: palette.border, gap: 10 },
        ]}
      >
        <ActivityIndicator size="small" color={palette.primary} />
        <Text style={{ color: '#F8FAFC', fontSize: 12.5, fontWeight: '800' }}>
          Resolving direct HD video stream (Zero Error 152-4)...
        </Text>
      </View>
    );
  }

  if (directVideoUrl && !videoError) {
    if (Platform.OS === 'web') {
      return (
        <View style={[styles.frame, { height, borderColor: palette.border, backgroundColor: '#000' }]}>
          <video
            src={directVideoUrl}
            poster={track.coverImage}
            controls
            autoPlay={autoplay}
            playsInline
            onError={() => setVideoError('Direct MP4 stream blocked by browser CORS.')}
            style={{
              width: '100%',
              height: '100%',
              objectFit: aspectMode === 'fill' ? 'cover' : 'contain',
              backgroundColor: '#000',
              display: 'block',
            }}
          />
        </View>
      );
    }

    const NativeVideo = getNativeVideoComponent();
    if (NativeVideo) {
      return (
        <View style={[styles.frame, { height, borderColor: palette.border, backgroundColor: '#000' }]}>
          <NativeVideo
            source={{
              uri: directVideoUrl,
              headers: {
                'User-Agent':
                  'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
              },
            }}
            poster={track.coverImage}
            posterResizeMode="cover"
            resizeMode={aspectMode === 'fill' ? 'cover' : 'contain'}
            paused={!autoplay}
            controls
            playInBackground={false}
            enterPictureInPictureOnLeave={pipEnabled}
            style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
            onError={() =>
              setVideoError('Direct video stream expired or blocked on current network.')
            }
          />
        </View>
      );
    }
  }

  return (
    <View
      style={[
        styles.fallback,
        { height, backgroundColor: palette.surfaceElevated, borderColor: palette.border },
      ]}
    >
      <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800', textAlign: 'center' }}>
        {videoError || 'Full-Length Audio Engine Ready'}
      </Text>
      <Text
        style={{
          color: palette.textMuted,
          fontSize: 11.5,
          textAlign: 'center',
          marginTop: 4,
          paddingHorizontal: 14,
        }}
      >
        Direct native playback avoids YouTube Error 152-4 restrictions. Retry stream, connect Note Shield, or return to Audio Mode.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12 }}>
        <Pressable
          onPress={() => setRetrySeed((s) => s + 1)}
          style={[styles.fallbackBtn, { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.primary }]}
        >
          <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800' }}>Retry Direct Video</Text>
        </Pressable>
        {onFallbackAudioMode && (
          <Pressable
            onPress={onFallbackAudioMode}
            style={[styles.fallbackBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={{ color: palette.textOnPrimary, fontSize: 12, fontWeight: '800' }}>
              Play Full Audio
            </Text>
          </Pressable>
        )}
        {track.externalUrl && (
          <Pressable
            onPress={() => void Linking.openURL(track.externalUrl!)}
            style={[styles.fallbackBtn, { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: '800' }}>Watch Official</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  fallback: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  fallbackBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
});
