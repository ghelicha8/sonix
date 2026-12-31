import React, { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSonixTheme } from '../../theme/ThemeContext';
import type { Track } from '../../types';
import {
  buildSoundCloudEmbedUrl,
  buildSpotifyEmbedUrl,
  buildYouTubeEmbedUrl,
} from '../../services/platformAdapters';

const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.200 Mobile Safari/537.36';

function buildYoutubeHtmlDocument(embedSrc: string, bgColor: string): string {
  const safeSrc = embedSrc.replace(/"/g, '&quot;');
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; background: ${bgColor}; overflow: hidden; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
  </style>
</head>
<body>
  <iframe
    src="${safeSrc}"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    referrerpolicy="strict-origin-when-cross-origin"
    allowfullscreen
  ></iframe>
</body>
</html>`;
}

function buildDirectVideoHtmlDocument(videoUrl: string, posterUrl: string | undefined, aspectFit: string, bgColor: string): string {
  const safeVideo = videoUrl.replace(/"/g, '&quot;');
  const safePoster = (posterUrl || '').replace(/"/g, '&quot;');
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; background: ${bgColor}; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    video { width: 100%; height: 100%; object-fit: ${aspectFit}; background: #000; }
  </style>
</head>
<body>
  <video controls autoplay playsinline webkit-playsinline poster="${safePoster}" src="${safeVideo}"></video>
</body>
</html>`;
}

/**
 * Real Cross-Platform Video & Embedded Media Player (Zero YouTube Error 153!):
 * - Priority 1: Direct resolved full-length `track.videoStreamUrl` in HTML5 `<video>` (Web + Native WebView)
 * - Priority 2: Official YouTube IFrame served with `baseUrl: 'https://www.youtube.com/'`,
 *   `origin=https://www.youtube.com`, `strict-origin-when-cross-origin` referrer, and Chrome Android UA
 * - Priority 3: SoundCloud / Spotify Official Embed or clean fallback action.
 */
export function EmbeddedPlatformPlayer({
  track,
  autoplay = true,
  height = 220,
  aspectMode = '16:9',
  onFallbackAudioMode,
}: {
  track: Track;
  autoplay?: boolean;
  height?: number;
  aspectMode?: '16:9' | '21:9' | 'fill';
  onFallbackAudioMode?: () => void;
}) {
  const { palette } = useSonixTheme();
  const [embedError, setEmbedError] = useState(false);

  const objectFit = aspectMode === 'fill' ? 'cover' : 'contain';

  const resolvedSrc = useMemo(() => {
    if (track.youtubeId) return buildYouTubeEmbedUrl(track.youtubeId, autoplay);
    if (track.embedUrl) {
      if (track.embedUrl.includes('youtube.com/embed') && !track.embedUrl.includes('origin=')) {
        const sep = track.embedUrl.includes('?') ? '&' : '?';
        return `${track.embedUrl}${sep}origin=${encodeURIComponent('https://www.youtube.com')}&widget_referrer=${encodeURIComponent('https://www.youtube.com')}`;
      }
      return track.embedUrl;
    }
    if (track.soundcloudUrl) return buildSoundCloudEmbedUrl(track.soundcloudUrl, autoplay);
    if (track.spotifyId) return buildSpotifyEmbedUrl(track.spotifyId);
    return null;
  }, [track.youtubeId, track.embedUrl, track.soundcloudUrl, track.spotifyId, autoplay]);

  // Priority 1: Direct resolved MP4 video stream (zero Error 153 possible!)
  if (track.videoStreamUrl) {
    if (Platform.OS === 'web') {
      return (
        <View style={[styles.frame, { height, borderColor: palette.border, backgroundColor: '#000' }]}>
          <video
            src={track.videoStreamUrl}
            poster={track.coverImage}
            controls
            autoPlay={autoplay}
            playsInline
            style={{ width: '100%', height: '100%', objectFit, backgroundColor: '#000', display: 'block' }}
          />
        </View>
      );
    }

    return (
      <View style={[styles.frame, { height, borderColor: palette.border, backgroundColor: '#000' }]}>
        <WebView
          source={{
            html: buildDirectVideoHtmlDocument(track.videoStreamUrl, track.coverImage, objectFit, '#000000'),
            baseUrl: 'https://www.youtube.com/',
          }}
          originWhitelist={['*']}
          userAgent={ANDROID_CHROME_UA}
          style={{ flex: 1, backgroundColor: '#000' }}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
        />
      </View>
    );
  }

  // Fallback when no embed source exists or embed reported an error
  if (!resolvedSrc || embedError) {
    return (
      <View style={[styles.fallback, { height, backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}>
        <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800', textAlign: 'center' }}>
          {embedError
            ? 'Embedded Video Restricted by Publisher'
            : `Full-Length Audio Engine Active (${track.platform.toUpperCase()})`}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4, paddingHorizontal: 16 }}>
          {embedError
            ? 'Switch to Audio Mode for seamless full-length playback, or open the official watch page.'
            : 'No music video stream is attached to this track.'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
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
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: '800' }}>Open Official Video</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.frame, { height, borderColor: palette.border }]}>
        <iframe
          src={resolvedSrc}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          title={track.title}
        />
      </View>
    );
  }

  const isYouTube = resolvedSrc.includes('youtube.com/embed');

  return (
    <View style={[styles.frame, { height, borderColor: palette.border }]}>
      <WebView
        source={
          isYouTube
            ? {
                html: buildYoutubeHtmlDocument(resolvedSrc, palette.background),
                baseUrl: 'https://www.youtube.com/',
              }
            : {
                uri: resolvedSrc,
                headers: {
                  Referer: 'https://www.youtube.com/',
                },
              }
        }
        originWhitelist={['*']}
        userAgent={ANDROID_CHROME_UA}
        style={{ flex: 1, backgroundColor: palette.background }}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        mixedContentMode="compatibility"
        onError={() => setEmbedError(true)}
        onHttpError={(evt) => {
          if (evt.nativeEvent.statusCode >= 400) setEmbedError(true);
        }}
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
    padding: 16,
  },
  fallbackBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
});
