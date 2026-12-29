import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { ModalShell } from '../src/components/layout/ModalShell';
import { SonixButton, SonixCard, SonixPill } from '../src/components/ui/SonixPrimitives';
import { audioEngine } from '../src/services/audioEngine';
import { useSonixStore } from '../src/state/SonixStore';
import { useSonixTheme } from '../src/theme/ThemeContext';

export default function ArVisualizerScreen() {
  const { currentTrack, isPlaying, togglePlayPause, settings } = useSonixStore();
  const { palette, formFactor } = useSonixTheme();
  const [arCameraOverlay, setArCameraOverlay] = useState(true);
  const [intensity, setIntensity] = useState<'chill' | 'hyper'>('hyper');
  const [tick, setTick] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live 60fps HTML5 Canvas 3D Crystal Musical Notes on Web + SVG fallback on Native
  useEffect(() => {
    if (Platform.OS !== 'web') {
      const id = setInterval(() => setTick((t) => (t + 1) % 360), 80);
      return () => clearInterval(id);
    }

    let rafId = 0;
    let phase = 0;
    const notes = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2,
      radius: 45 + (i % 4) * 32,
      speed: 0.012 + (i % 5) * 0.004,
      yBias: ((i % 7) - 3) * 24,
      symbol: i % 2 === 0 ? '♪' : '♫',
    }));

    const render = () => {
      phase += intensity === 'hyper' ? 1.4 : 0.7;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Background gradient
          const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.65);
          grad.addColorStop(0, palette.auroraB + '55');
          grad.addColorStop(0.55, palette.backgroundSecondary);
          grad.addColorStop(1, palette.background);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          if (arCameraOverlay) {
            // Subtle AR spatial perspective grid
            ctx.strokeStyle = palette.primary + '33';
            ctx.lineWidth = 1;
            for (let gx = 0; gx <= w; gx += 40) {
              ctx.beginPath();
              ctx.moveTo(gx, h * 0.65);
              ctx.lineTo(w / 2 + (gx - w / 2) * 2.4, h);
              ctx.stroke();
            }
            for (let gy = h * 0.65; gy <= h; gy += 22) {
              ctx.beginPath();
              ctx.moveTo(0, gy);
              ctx.lineTo(w, gy);
              ctx.stroke();
            }
          }

          const spectrum = audioEngine.getSpectrumBars(16, phase);
          const bass = spectrum[1] ?? 0.5;

          // Center glowing crystal energy ring
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, 52 + bass * 42, 0, Math.PI * 2);
          ctx.strokeStyle = palette.primary;
          ctx.lineWidth = 3 + bass * 4;
          ctx.shadowBlur = 22;
          ctx.shadowColor = palette.primary;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Orbiting 3D perspective Crystal Musical Notes
          notes.forEach((n, idx) => {
            n.angle += n.speed * (isPlaying ? 1.35 : 0.45);
            const z = Math.sin(n.angle); // -1..1 depth
            const scale = 0.65 + (z + 1) * 0.48 + (spectrum[idx % spectrum.length] ?? 0.3) * 0.35;
            const x = w / 2 + Math.cos(n.angle) * (n.radius + bass * 26);
            const y = h / 2 + n.yBias + Math.sin(n.angle * 2) * 26;

            ctx.save();
            ctx.translate(x, y);
            ctx.scale(scale, scale);
            ctx.font = 'bold 28px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = idx % 3 === 0 ? palette.primary : idx % 3 === 1 ? palette.secondary : palette.accent;
            ctx.shadowBlur = 16;
            ctx.shadowColor = palette.primary;
            ctx.fillText(n.symbol, 0, 0);
            ctx.restore();
          });
        }
      }
      if (!settings.batterySaverMode) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [palette, isPlaying, arCameraOverlay, intensity, settings.batterySaverMode]);

  return (
    <ModalShell
      title="AR Crystal Visualizer"
      subtitle={`Live 3D Musical Notes • ${formFactor.targetFps}fps FFT Audio-Reactive`}
    >
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <SonixCard elevated style={{ padding: 10 }}>
          {Platform.OS === 'web' ? (
            <View style={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                width={520}
                height={340}
                style={{ width: '100%', height: 320, borderRadius: 16, display: 'block' }}
              />
            </View>
          ) : (
            <View style={[styles.canvasWrap, { height: 300, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.backgroundSecondary }]}>
              <Svg width={280} height={260} viewBox="0 0 280 260">
                <Circle
                  cx={140}
                  cy={130}
                  r={58 + Math.sin(tick * 0.15) * 14}
                  stroke={palette.primary}
                  strokeWidth={3}
                  fill="none"
                />
                <Path
                  d="M140 160V90L178 78V100"
                  stroke={palette.accent}
                  strokeWidth={5}
                  strokeLinecap="round"
                  fill="none"
                />
                <Circle cx={128} cy={160} r={14} fill={palette.primary} />
              </Svg>
            </View>
          )}
        </SonixCard>

        <View style={styles.controlsRow}>
          <SonixPill
            label={`📷 AR Grid: ${arCameraOverlay ? 'ON' : 'OFF'}`}
            active={arCameraOverlay}
            onPress={() => setArCameraOverlay((v) => !v)}
          />
          <SonixPill
            label={`⚡ Energy: ${intensity.toUpperCase()}`}
            active={intensity === 'hyper'}
            onPress={() => setIntensity((p) => (p === 'hyper' ? 'chill' : 'hyper'))}
          />
          <SonixButton
            label={isPlaying ? 'Pause Reactive Audio' : 'Play Reactive Audio'}
            active={isPlaying}
            compact
            onPress={togglePlayPause}
          />
        </View>

        <SonixCard>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }}>
            Active Audio Source: {currentTrack.title}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
            Reacting in real time to Web Audio AnalyserNode FFT frequencies & active Cover Theme palette.
          </Text>
        </SonixCard>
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
  canvasWrap: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
});
