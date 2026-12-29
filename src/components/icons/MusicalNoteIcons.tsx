import React from 'react';
import { Image, ImageStyle, StyleProp, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { generateQrMatrix } from '../../services/storyExportService';

interface IconProps {
  size?: number;
  color?: string;
  accent?: string;
  filled?: boolean;
}

/**
 * Displays the transparent 3D Crystal Sonix Logo (assets/icon.png).
 */
export function SonixCrystalLogo({
  size = 34,
  style,
}: {
  size?: number;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={require('../../../assets/icon.png')}
      style={[{ width: size, height: size, resizeMode: 'contain' }, style]}
      accessibilityLabel="Sonix 3D Crystal Logo"
    />
  );
}

/**
 * Custom Musical Note Heart SVG: Heart silhouette fused with an internal eighth-note stem & head.
 */
export function MusicalNoteHeartIcon({
  size = 24,
  color = '#F43F5E',
  accent = '#FDA4AF',
  filled = false,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Defs>
        <SvgLinearGradient id="mnhGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={color} />
          <Stop offset="100%" stopColor={accent} />
        </SvgLinearGradient>
      </Defs>
      <Path
        d="M14 24.2C14 24.2 3.8 18.1 3.8 10.6C3.8 6.9 6.7 4.2 10.1 4.2C12 4.2 13.4 5.1 14 6.4C14.6 5.1 16 4.2 17.9 4.2C21.3 4.2 24.2 6.9 24.2 10.6C24.2 18.1 14 24.2 14 24.2Z"
        fill={filled ? 'url(#mnhGrad)' : 'none'}
        stroke={filled ? 'url(#mnhGrad)' : color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* Internal glowing musical eighth note */}
      <Path
        d="M14.2 17.5V9.5L18.4 8.5V11.2L15.8 11.8V17.5"
        stroke={filled ? '#FFFFFF' : color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12.6" cy="17.6" r="2.1" fill={filled ? '#FFFFFF' : color} />
    </Svg>
  );
}

/**
 * Custom Musical Note Shield SVG: Security shield housing a glowing musical note.
 */
export function MusicalNoteShieldIcon({
  size = 24,
  color = '#34D399',
  accent = '#38BDF8',
  filled = true,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Defs>
        <SvgLinearGradient id="mnsGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={color} />
          <Stop offset="100%" stopColor={accent} />
        </SvgLinearGradient>
      </Defs>
      <Path
        d="M14 2.5L23.5 6.3V13.4C23.5 19.3 19.4 23.7 14 25.5C8.6 23.7 4.5 19.3 4.5 13.4V6.3L14 2.5Z"
        fill={filled ? 'url(#mnsGrad)' : 'none'}
        fillOpacity={filled ? 0.22 : 0}
        stroke="url(#mnsGrad)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M14.5 18.4V9.4L19 8.2V11.1L16.2 11.9V18.4"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12.6" cy="18.5" r="2.3" fill={color} />
    </Svg>
  );
}

/**
 * Tab 1 — Home + Musical Note SVG
 */
export function TabHomeNoteIcon({ size = 24, color = '#38BDF8', filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Path
        d="M4.5 12.6L14 4.5L23.5 12.6V22.2C23.5 23.1 22.8 23.8 21.9 23.8H6.1C5.2 23.8 4.5 23.1 4.5 22.2V12.6Z"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.22 : 0}
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M14.8 19.2V12.2L18.4 11.2V13.4"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="13.2" cy="19.3" r="2" fill={color} />
    </Svg>
  );
}

/**
 * Tab 2 — Artists (Spotlight Silhouette + Musical Note) SVG
 */
export function TabArtistsNoteIcon({ size = 24, color = '#38BDF8', filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Circle
        cx="11.5"
        cy="9.2"
        r="4"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.25 : 0}
        stroke={color}
        strokeWidth={2}
      />
      <Path
        d="M4.5 22.5C4.5 18.4 7.6 15.8 11.5 15.8C15.4 15.8 18.5 18.4 18.5 22.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      {/* Musical note crest */}
      <Path
        d="M21 15.2V7.2L24.8 6.2V8.8"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="19.4" cy="15.3" r="1.9" fill={color} />
    </Svg>
  );
}

/**
 * Tab 3 — Centered Glowing Musical-Note Search Emblem SVG
 */
export function TabSearchNoteIcon({ size = 28, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Circle cx="12.5" cy="12.5" r="7.5" stroke={color} strokeWidth={2.3} />
      <Path d="M18.2 18.2L23.5 23.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      <Path
        d="M13 15V9.2L16 8.4V10.4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="11.6" cy="15.1" r="1.7" fill={color} />
    </Svg>
  );
}

/**
 * Tab 4 — Lyrics (Synced Lines + Musical Note) SVG
 */
export function TabLyricsNoteIcon({ size = 24, color = '#38BDF8', filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Rect
        x="4"
        y="4.5"
        width="15.5"
        height="19"
        rx="3.5"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.2 : 0}
        stroke={color}
        strokeWidth={2}
      />
      <Path d="M7.5 10H15.5M7.5 14.2H14M7.5 18.4H11.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path
        d="M22.2 21V11.8L25.5 10.8V13.3"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="20.6" cy="21" r="2.1" fill={color} />
    </Svg>
  );
}

/**
 * Tab 5 — Library (Stacked Discs / Playlists + Musical Note) SVG
 */
export function TabLibraryNoteIcon({ size = 24, color = '#38BDF8', filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Rect
        x="4.5"
        y="7.5"
        width="16"
        height="16"
        rx="3.5"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.22 : 0}
        stroke={color}
        strokeWidth={2}
      />
      <Path d="M8.5 4.5H21C22.4 4.5 23.5 5.6 23.5 7V19.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path
        d="M12.8 18.6V11.8L16.5 10.8V13"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="11.3" cy="18.7" r="1.9" fill={color} />
    </Svg>
  );
}

export function BellIcon({ size = 21, color = '#F8FAFC' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8.5A6 6 0 0 0 6 8.5C6 15.2 3.5 17 3.5 17H20.5C20.5 17 18 15.2 18 8.5Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M13.73 20.5A2 2 0 0 1 10.27 20.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function SettingsGearIcon({ size = 21, color = '#F8FAFC' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth={2} />
      <Path
        d="M19.4 15A1.65 1.65 0 0 0 19.73 16.82L19.79 16.88A2 2 0 1 1 16.96 19.71L16.9 19.65A1.65 1.65 0 0 0 15.08 19.32A1.65 1.65 0 0 0 14.08 20.83V21A2 2 0 1 1 10.08 21V20.91A1.65 1.65 0 0 0 9 19.4A1.65 1.65 0 0 0 7.18 19.73L7.12 19.79A2 2 0 1 1 4.29 16.96L4.35 16.9A1.65 1.65 0 0 0 4.68 15.08A1.65 1.65 0 0 0 3.17 14.08H3A2 2 0 1 1 3 10.08H3.09A1.65 1.65 0 0 0 4.6 9A1.65 1.65 0 0 0 4.27 7.18L4.21 7.12A2 2 0 1 1 7.04 4.29L7.1 4.35A1.65 1.65 0 0 0 8.92 4.68H9A1.65 1.65 0 0 0 10 3.17V3A2 2 0 1 1 14 3V3.09A1.65 1.65 0 0 0 15 4.6A1.65 1.65 0 0 0 16.82 4.27L16.88 4.21A2 2 0 1 1 19.71 7.04L19.65 7.1A1.65 1.65 0 0 0 19.32 8.92V9A1.65 1.65 0 0 0 20.83 10H21A2 2 0 1 1 21 14H20.91A1.65 1.65 0 0 0 19.4 15Z"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PlayPauseIcon({
  playing,
  size = 20,
  color = '#FFFFFF',
}: {
  playing: boolean;
  size?: number;
  color?: string;
}) {
  if (playing) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill={color} />
        <Rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7 5.2L19.5 12L7 18.8V5.2Z" fill={color} stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function SkipIcon({
  direction = 'next',
  size = 18,
  color = '#FFFFFF',
}: {
  direction?: 'next' | 'prev';
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={direction === 'prev' ? { transform: [{ rotate: '180deg' }] } : undefined}
    >
      <Path d="M5.5 5.5L14.5 12L5.5 18.5V5.5Z" fill={color} />
      <Rect x="16.2" y="5.5" width="2.5" height="13" rx="1" fill={color} />
    </Svg>
  );
}

export function QrCodeSvg({
  value,
  size = 126,
  fg = '#070812',
  bg = '#FFFFFF',
}: {
  value: string;
  size?: number;
  fg?: string;
  bg?: string;
}) {
  const matrix = generateQrMatrix(value, 21);
  const cell = size / 21;
  return (
    <View style={{ padding: 8, backgroundColor: bg, borderRadius: 12, alignSelf: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill={bg} />
        {matrix.map((row, rIdx) =>
          row.map((on, cIdx) =>
            on ? (
              <Rect
                key={`${rIdx}-${cIdx}`}
                x={cIdx * cell}
                y={rIdx * cell}
                width={cell + 0.3}
                height={cell + 0.3}
                fill={fg}
              />
            ) : null
          )
        )}
      </Svg>
    </View>
  );
}
