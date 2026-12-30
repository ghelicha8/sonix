import React from 'react';
import { Image, ImageStyle, StyleProp, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  Polyline,
  Rect,
  Stop,
} from 'react-native-svg';
import { generateQrMatrix } from '../../services/storyExportService';
import type { PlatformSource } from '../../types';

export interface IconProps {
  size?: number;
  color?: string;
  accent?: string;
  filled?: boolean;
}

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

/** Custom Musical Note Heart SVG */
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

/** Custom Musical Note Shield SVG */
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

export function MusicalNoteIcon({ size = 18, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18V6L20 3.5V15.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="6.5" cy="18" r="2.6" stroke={color} strokeWidth={2} />
      <Circle cx="17.5" cy="15.5" r="2.6" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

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

export function BellIcon({ size = 20, color = '#F8FAFC' }: IconProps) {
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

export function SettingsGearIcon({ size = 20, color = '#F8FAFC' }: IconProps) {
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

export function CloseIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 6L18 18M18 6L6 18" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function CheckIcon({ size = 16, color = '#34D399' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="4 12.5 9.5 18 20 6.5" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function BackArrowIcon({ size = 18, color = '#FFFFFF', rtl = false }: IconProps & { rtl?: boolean }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={rtl ? { transform: [{ rotate: '180deg' }] } : undefined}
    >
      <Path d="M19 12H5M11 6L5 12L11 18" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChevronIcon({
  size = 16,
  color = '#94A3B8',
  open = false,
}: IconProps & { open?: boolean }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={open ? { transform: [{ rotate: '90deg' }] } : undefined}
    >
      <Polyline points="9 6 15 12 9 18" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function DjTurntableIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="4.5" width="19" height="15" rx="3" stroke={color} strokeWidth={1.8} />
      <Circle cx="9.5" cy="12" r="4" stroke={color} strokeWidth={1.8} />
      <Circle cx="9.5" cy="12" r="1.2" fill={color} />
      <Line x1="16.5" y1="8" x2="16.5" y2="16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx="16.5" cy="10.5" r="1.4" fill={color} />
    </Svg>
  );
}

export function MicIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9" y="3" width="6" height="11" rx="3" stroke={color} strokeWidth={1.9} />
      <Path d="M5.5 11.5A6.5 6.5 0 0 0 18.5 11.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="12" y1="18" x2="12" y2="21.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="8.5" y1="21.5" x2="15.5" y2="21.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function CameraIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8.5C4 7.4 4.9 6.5 6 6.5H8L9.5 4.5H14.5L16 6.5H18C19.1 6.5 20 7.4 20 8.5V17.5C20 18.6 19.1 19.5 18 19.5H6C4.9 19.5 4 18.6 4 17.5V8.5Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="13" r="3.2" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function FlameChartIcon({ size = 18, color = '#F97316' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12.5 2.5C14 6 10 8.5 10 12C10 13.7 11.2 15 12.8 15C14.7 15 16 13.3 16 11.2C17.8 12.6 19 14.7 19 17C19 20.1 16.1 22 12.2 22C8 22 5 19.1 5 15.1C5 11.4 7.4 8.2 12.5 2.5Z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ClockIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.9} />
      <Polyline points="12 7 12 12 15.5 14" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PinIcon({ size = 16, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 17V22M7 5H17L15.5 12L18 15H6L8.5 12L7 5Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

export function BookVaultIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4.5 5.5A2.5 2.5 0 0 1 7 3H19.5V20H7A2.5 2.5 0 0 0 4.5 22V5.5Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      <Line x1="8.5" y1="8" x2="15.5" y2="8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Line x1="8.5" y1="12" x2="14" y2="12" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function SparklesIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3L14.2 9.2L20.5 11.5L14.2 13.8L12 20L9.8 13.8L3.5 11.5L9.8 9.2L12 3Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function VideoFilmIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="5.5" width="13.5" height="13" rx="2.5" stroke={color} strokeWidth={1.8} />
      <Polygon points="16.5,10 21.5,7.2 21.5,16.8 16.5,14" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function LinkIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M10 14L14 10" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M14.5 14.5L16.8 12.2A3.6 3.6 0 1 0 11.8 7.2L9.5 9.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M9.5 9.5L7.2 11.8A3.6 3.6 0 1 0 12.2 16.8L14.5 14.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function LockIcon({ size = 16, color = '#FFFFFF', unlocked = false }: IconProps & { unlocked?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke={color} strokeWidth={1.9} />
      {unlocked ? (
        <Path d="M8.5 10.5V7A3.5 3.5 0 0 1 15 5.2" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      ) : (
        <Path d="M8.5 10.5V7A3.5 3.5 0 0 1 15.5 7V10.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      )}
    </Svg>
  );
}

export function TrashIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="4 6.5 20 6.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M9 6.5V4.5H15V6.5M6.5 6.5L7.5 20H16.5L17.5 6.5" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function ShareWifiIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3.5 9.5A12.5 12.5 0 0 1 20.5 9.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M7 13.5A7.5 7.5 0 0 1 17 13.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Circle cx="12" cy="18" r="1.8" fill={color} />
    </Svg>
  );
}

export function BoltIcon({ size = 16, color = '#FBBF24' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon points="13.5,2.5 5.5,13.5 11.5,13.5 10.5,21.5 18.5,10.5 12.5,10.5" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function SlidersDspIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="5" y1="4" x2="5" y2="20" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx="5" cy="9" r="2.2" fill={color} />
      <Line x1="12" y1="4" x2="12" y2="20" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx="12" cy="15" r="2.2" fill={color} />
      <Line x1="19" y1="4" x2="19" y2="20" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx="19" cy="11" r="2.2" fill={color} />
    </Svg>
  );
}

export function PaletteIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3A9 9 0 1 0 12 21C13.6 21 14.2 19.7 13.7 18.5C13.4 17.7 14 16.8 14.9 16.8H17A4 4 0 0 0 21 12.8C21 7.4 17 3 12 3Z"
        stroke={color}
        strokeWidth={1.8}
      />
      <Circle cx="8" cy="10" r="1.2" fill={color} />
      <Circle cx="11.5" cy="7.5" r="1.2" fill={color} />
      <Circle cx="15.5" cy="9.5" r="1.2" fill={color} />
    </Svg>
  );
}

export function DnaGraphIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="3.5 16.5 8.5 11.5 13 15 20.5 7.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="8.5" cy="11.5" r="2" fill={color} />
      <Circle cx="13" cy="15" r="2" fill={color} />
      <Circle cx="20.5" cy="7.5" r="2" fill={color} />
    </Svg>
  );
}

export function LiveRadioIcon({ size = 17, color = '#FB7185' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="2.4" fill={color} />
      <Path d="M7.8 7.8A6 6 0 0 0 7.8 16.2M16.2 7.8A6 6 0 0 1 16.2 16.2" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M4.8 4.8A10.2 10.2 0 0 0 4.8 19.2M19.2 4.8A10.2 10.2 0 0 1 19.2 19.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function VinylDiscIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
      <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth={1.8} />
      <Circle cx="12" cy="12" r="1" fill={color} />
    </Svg>
  );
}

export function CassetteIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="5.5" width="19" height="13" rx="2.5" stroke={color} strokeWidth={1.8} />
      <Circle cx="8.5" cy="12" r="2" stroke={color} strokeWidth={1.6} />
      <Circle cx="15.5" cy="12" r="2" stroke={color} strokeWidth={1.6} />
      <Line x1="8.5" y1="14" x2="15.5" y2="14" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

export function ImageFrameIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke={color} strokeWidth={1.8} />
      <Circle cx="8.5" cy="9.5" r="1.5" fill={color} />
      <Polyline points="4.5 17 10 12 14 15.5 17 13 20 16" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

export function RefreshIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M20 12A8 8 0 1 1 17.5 6.2" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Polyline points="20 4 20 8.5 15.5 8.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CopyIcon({ size = 15, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9" y="9" width="11" height="11" rx="2" stroke={color} strokeWidth={1.8} />
      <Path d="M15 9V6A2 2 0 0 0 13 4H6A2 2 0 0 0 4 6V13A2 2 0 0 0 6 15H9" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function ScissorsIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="6.5" cy="7.5" r="2.5" stroke={color} strokeWidth={1.8} />
      <Circle cx="6.5" cy="16.5" r="2.5" stroke={color} strokeWidth={1.8} />
      <Line x1="8.8" y1="8.8" x2="19.5" y2="17" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="8.8" y1="15.2" x2="19.5" y2="7" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function MoonTimerIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5A6 6 0 0 0 19.5 14.5Z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
    </Svg>
  );
}

export function DevicesSyncIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4.5" width="12" height="15" rx="2" stroke={color} strokeWidth={1.8} />
      <Rect x="15" y="9" width="6.5" height="10.5" rx="1.5" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function CpuAiIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6.5" y="6.5" width="11" height="11" rx="2.5" stroke={color} strokeWidth={1.8} />
      <Rect x="10" y="10" width="4" height="4" rx="1" fill={color} />
      <Path d="M9 3.5V6.5M15 3.5V6.5M9 17.5V20.5M15 17.5V20.5M3.5 9H6.5M3.5 15H6.5M17.5 9H20.5M17.5 15H20.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function WatchIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6.5" y="6.5" width="11" height="11" rx="3" stroke={color} strokeWidth={1.8} />
      <Path d="M9.5 6.5V3.5H14.5V6.5M9.5 17.5V20.5H14.5V17.5" stroke={color} strokeWidth={1.7} />
      <Polyline points="12 9.5 12 12 14 13" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function PadGridIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="3.5" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
      <Rect x="13.5" y="3.5" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
      <Rect x="3.5" y="13.5" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
      <Rect x="13.5" y="13.5" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function RecordDotIcon({ size = 15, color = '#FB7185' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth={2} />
      <Circle cx="12" cy="12" r="4" fill={color} />
    </Svg>
  );
}

export function MoreDotsIcon({ size = 16, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="5.5" cy="12" r="1.8" fill={color} />
      <Circle cx="12" cy="12" r="1.8" fill={color} />
      <Circle cx="18.5" cy="12" r="1.8" fill={color} />
    </Svg>
  );
}

export function StarIcon({ size = 16, color = '#FBBF24' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon
        points="12,3 14.8,8.8 21,9.7 16.5,14.1 17.6,20.3 12,17.3 6.4,20.3 7.5,14.1 3,9.7 9.2,8.8"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PodcastMicIcon({ size = 17, color = '#14B8A6' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="10" r="2.2" fill={color} />
      <Path d="M8.5 13.5A5 5 0 1 1 15.5 13.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M5.5 15.5A8.5 8.5 0 1 1 18.5 15.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M10.5 21L12 14L13.5 21H10.5Z" fill={color} />
    </Svg>
  );
}

/** Platform Vector Brand Icons: Spotify, YouTube, SoundCloud, Castbox */
export function PlatformIcon({
  platform,
  size = 16,
  color,
}: {
  platform: PlatformSource;
  size?: number;
  color?: string;
}) {
  switch (platform) {
    case 'spotify': {
      const c = color || '#1DB954';
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" stroke={c} strokeWidth={1.9} />
          <Path d="M7.5 9.8C10.5 8.9 14.2 9.2 16.8 10.6" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M8.4 12.8C10.9 12.1 13.8 12.4 15.9 13.5" stroke={c} strokeWidth={1.6} strokeLinecap="round" />
          <Path d="M9.3 15.6C11.2 15.1 13.4 15.3 15 16.2" stroke={c} strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      );
    }
    case 'youtube': {
      const c = color || '#FF2A4B';
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="2.5" y="5" width="19" height="14" rx="4" stroke={c} strokeWidth={1.9} />
          <Polygon points="10,8.8 16,12 10,15.2" fill={c} />
        </Svg>
      );
    }
    case 'soundcloud': {
      const c = color || '#FF6B1A';
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M11 17H18A3.5 3.5 0 0 0 18.2 10A5 5 0 0 0 9.5 7.5V17H11Z" stroke={c} strokeWidth={1.8} strokeLinejoin="round" />
          <Line x1="6.5" y1="10.5" x2="6.5" y2="17" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
          <Line x1="3.8" y1="12.5" x2="3.8" y2="17" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      );
    }
    case 'castbox':
      return <PodcastMicIcon size={size} color={color || '#14B8A6'} />;
    case 'telegram':
      return <TelegramPlaneIcon size={size} color={color || '#229ED9'} />;
    case 'instagram':
      return <InstagramReelIcon size={size} color={color || '#EC4899'} />;
    case 'dj-set':
      return <DjTurntableIcon size={size} color={color || '#A855F7'} />;
    case 'time-capsule':
      return <ClockIcon size={size} color={color || '#6366F1'} />;
    default:
      return <MusicalNoteIcon size={size} color={color || '#38BDF8'} />;
  }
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

/** Tab 4 — Dedicated Podcasts Musical-Note Broadcast Mic Icon */
export function TabPodcastsNoteIcon({ size = 24, color = '#FFFFFF', filled = false }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="9"
        y="3.5"
        width="6"
        height="10.5"
        rx="3"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.9}
      />
      <Path
        d="M5.5 11.2A6.5 6.5 0 0 0 18.5 11.2"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
      <Line x1="12" y1="17.7" x2="12" y2="21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="8.5" y1="21" x2="15.5" y2="21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M3.2 8.2A9.5 9.5 0 0 0 3.2 14.2" stroke={color} strokeWidth={1.5} strokeLinecap="round" opacity={0.75} />
      <Path d="M20.8 8.2A9.5 9.5 0 0 1 20.8 14.2" stroke={color} strokeWidth={1.5} strokeLinecap="round" opacity={0.75} />
    </Svg>
  );
}

export function PlusCircleIcon({ size = 18, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.9} />
      <Line x1="12" y1="8" x2="12" y2="16" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1="8" y1="12" x2="16" y2="12" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ShuffleIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="16 3 21 3 21 8" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1="4" y1="20" x2="21" y2="3" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Polyline points="21 16 21 21 16 21" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1="15" y1="15" x2="21" y2="21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="4" y1="4" x2="9" y2="9" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function RepeatIcon({ size = 18, color = '#FFFFFF', one = false }: IconProps & { one?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="17 2 21 6 17 10" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3 11V9A3 3 0 0 1 6 6H21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Polyline points="7 22 3 18 7 14" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M21 13V15A3 3 0 0 1 18 18H3" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      {one && <Circle cx="12" cy="12" r="2.2" fill={color} />}
    </Svg>
  );
}

export function QueueListIcon({ size = 18, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="4" y1="6" x2="20" y2="6" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="4" y1="12" x2="14" y2="12" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1="4" y1="18" x2="11" y2="18" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Polygon points="16,13 21,16 16,19" fill={color} />
    </Svg>
  );
}

export function DownloadIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="12" y1="4" x2="12" y2="15" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Polyline points="7.5 11 12 15.5 16.5 11" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4 17.5V19A1.5 1.5 0 0 0 5.5 20.5H18.5A1.5 1.5 0 0 0 20 19V17.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function FolderMusicIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 7A2 2 0 0 1 5 5H9.5L11.5 7.5H19A2 2 0 0 1 21 9.5V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18V7Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      <Circle cx="11" cy="15.5" r="1.6" fill={color} />
      <Path d="M12.6 15.5V10.5L16 11.4" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ShareExternalIcon({ size = 17, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="18" cy="5.5" r="2.5" stroke={color} strokeWidth={1.9} />
      <Circle cx="6" cy="12" r="2.5" stroke={color} strokeWidth={1.9} />
      <Circle cx="18" cy="18.5" r="2.5" stroke={color} strokeWidth={1.9} />
      <Line x1="8.2" y1="10.8" x2="15.8" y2="6.7" stroke={color} strokeWidth={1.8} />
      <Line x1="8.2" y1="13.2" x2="15.8" y2="17.3" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export function TelegramPlaneIcon({ size = 17, color = '#229ED9' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 4L2.8 11.2L9.6 13.7L18.2 7.4L11.8 15.1L16.8 19.6L21 4Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Line x1="9.6" y1="13.7" x2="11.2" y2="19.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function InstagramReelIcon({ size = 17, color = '#EC4899' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke={color} strokeWidth={1.9} />
      <Line x1="3.5" y1="9" x2="20.5" y2="9" stroke={color} strokeWidth={1.6} />
      <Line x1="9" y1="3.5" x2="11.5" y2="9" stroke={color} strokeWidth={1.6} />
      <Line x1="14.5" y1="3.5" x2="17" y2="9" stroke={color} strokeWidth={1.6} />
      <Polygon points="10.2,12 15.6,15 10.2,18" fill={color} />
    </Svg>
  );
}

export function UpdateCloudIcon({ size = 17, color = '#38BDF8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 18.5H17.5A4 4 0 0 0 18.2 10.6A5.5 5.5 0 0 0 7.4 9.5A3.8 3.8 0 0 0 6.5 18.5Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Line x1="12" y1="11.5" x2="12" y2="16.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Polyline points="9.8 14.3 12 16.5 14.2 14.3" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function BookmarkIcon({ size = 17, color = '#38BDF8', filled = false }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 4.5H18V20.5L12 16.2L6 20.5V4.5Z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
    </Svg>
  );
}


