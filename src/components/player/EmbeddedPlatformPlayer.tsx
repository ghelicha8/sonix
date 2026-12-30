import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSonixTheme } from '../../theme/ThemeContext';
import type { Track } from '../../types';
import {
  buildSoundCloudEmbedUrl,
  buildSpotifyEmbedUrl,
  buildYouTubeEmbedUrl,
} from '../../services/platformAdapters';

/**
 * Real Cross-Platform Embedded Media Player:
 * Renders official YouTube Music IFrame, SoundCloud Player Widget, or Spotify Embed
 * via <iframe> on Web and react-native-webview on Android/iOS!
 */
export function EmbeddedPlatformPlayer({
  track,
  autoplay = true,
  height = 220,
}: {
  track: Track;
  autoplay?: boolean;
  height?: number;
}) {
  const { palette } = useSonixTheme();

  let src: string | null = track.embedUrl || null;
  if (!src) {
    if (track.youtubeId) src = buildYouTubeEmbedUrl(track.youtubeId, autoplay);
    else if (track.soundcloudUrl) src = buildSoundCloudEmbedUrl(track.soundcloudUrl, autoplay);
    else if (track.spotifyId) src = buildSpotifyEmbedUrl(track.spotifyId);
  }

  if (!src) {
    return (
      <View style={[styles.fallback, { height, backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
        <Text style={{ color: palette.textMuted, fontSize: 12.5, fontWeight: '700' }}>
          Direct Audio Stream Active ({track.platform.toUpperCase()})
        </Text>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.frame, { height, borderColor: palette.border }]}>
        <iframe
          src={src}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          title={track.title}
        />
      </View>
    );
  }

  return (
    <View style={[styles.frame, { height, borderColor: palette.border }]}>
      <WebView
        source={{ uri: src }}
        style={{ flex: 1, backgroundColor: palette.background }}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
      />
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
  },
});
