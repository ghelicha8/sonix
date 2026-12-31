import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSonixTheme } from '../../theme/ThemeContext';
import type { CustomPalette, GradientDirection } from '../../types';
import { CloseIcon, PaletteIcon } from '../icons/MusicalNoteIcons';
import { SonixButton, SonixCard, SonixPill, SonixToggle } from '../ui/SonixPrimitives';

const QUICK_SWATCHES = [
  '#00E5FF',
  '#FF2A85',
  '#8B5CF6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#38BDF8',
  '#F472B6',
  '#EAB308',
  '#2DD4BF',
  '#070912',
  '#111827',
  '#1A102E',
  '#F8FAFC',
  '#FFFFFF',
  '#0F172A',
];

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

interface CustomPaletteEditorProps {
  initialPalette?: CustomPalette | null;
  onSave: (palette: CustomPalette) => void;
  onCancel?: () => void;
}

export function CustomPaletteEditor({ initialPalette, onSave, onCancel }: CustomPaletteEditorProps) {
  const { palette } = useSonixTheme();

  const [name, setName] = useState(initialPalette?.name || 'My Custom Studio');
  const [isDark, setIsDark] = useState(initialPalette?.isDark ?? true);
  const [primary, setPrimary] = useState(initialPalette?.primary || '#38BDF8');
  const [secondary, setSecondary] = useState(initialPalette?.secondary || '#A855F7');
  const [accent, setAccent] = useState(initialPalette?.accent || '#F472B6');
  const [background, setBackground] = useState(initialPalette?.background || '#080B14');
  const [surface, setSurface] = useState(initialPalette?.surface || '#131826');
  const [textColor, setTextColor] = useState(initialPalette?.text || '#F8FAFC');
  const [gradientStart, setGradientStart] = useState(initialPalette?.gradientStart || '#0EA5E9');
  const [gradientEnd, setGradientEnd] = useState(initialPalette?.gradientEnd || '#A855F7');
  const [gradientDirection, setGradientDirection] = useState<GradientDirection>(
    initialPalette?.gradientDirection || 'diagonal'
  );
  const [activeField, setActiveField] = useState<
    'primary' | 'secondary' | 'accent' | 'background' | 'surface' | 'text' | 'gradientStart' | 'gradientEnd'
  >('primary');

  const fields: Array<{
    key: typeof activeField;
    label: string;
    val: string;
    setter: (v: string) => void;
  }> = [
    { key: 'primary', label: 'Primary', val: primary, setter: setPrimary },
    { key: 'secondary', label: 'Secondary', val: secondary, setter: setSecondary },
    { key: 'accent', label: 'Accent', val: accent, setter: setAccent },
    { key: 'background', label: 'Background', val: background, setter: setBackground },
    { key: 'surface', label: 'Surface', val: surface, setter: setSurface },
    { key: 'text', label: 'Text', val: textColor, setter: setTextColor },
    { key: 'gradientStart', label: 'Grad Start', val: gradientStart, setter: setGradientStart },
    { key: 'gradientEnd', label: 'Grad End', val: gradientEnd, setter: setGradientEnd },
  ];

  const currentFieldObj = fields.find((f) => f.key === activeField) ?? fields[0];

  const handleSave = () => {
    const safeHex = (v: string, fallback: string) => (HEX_REGEX.test(v.trim()) ? v.trim().toUpperCase() : fallback);
    const created: CustomPalette = {
      id: initialPalette?.id || `custom-${Date.now()}`,
      name: name.trim() || 'Custom Palette',
      isDark,
      primary: safeHex(primary, '#38BDF8'),
      secondary: safeHex(secondary, '#A855F7'),
      accent: safeHex(accent, '#F472B6'),
      background: safeHex(background, isDark ? '#080B14' : '#F4F7FC'),
      surface: safeHex(surface, isDark ? '#131826' : '#FFFFFF'),
      text: safeHex(textColor, isDark ? '#F8FAFC' : '#0F172A'),
      gradientStart: safeHex(gradientStart, '#0EA5E9'),
      gradientEnd: safeHex(gradientEnd, '#A855F7'),
      gradientDirection,
      createdAt: initialPalette?.createdAt || new Date().toISOString(),
    };
    onSave(created);
  };

  return (
    <SonixCard elevated style={{ gap: 12 }}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {initialPalette ? 'Edit Custom Palette' : 'Create Custom Color Palette'}
        </Text>
        {onCancel && (
          <Pressable onPress={onCancel} style={{ padding: 4 }}>
            <CloseIcon size={18} color={palette.textSecondary} />
          </Pressable>
        )}
      </View>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Palette name (e.g., Tehran Neon Night)"
        placeholderTextColor={palette.textMuted}
        style={[
          styles.input,
          { color: palette.textPrimary, borderColor: palette.border, backgroundColor: palette.surfaceElevated },
        ]}
      />

      <View style={styles.switchRow}>
        <Text style={{ color: palette.textPrimary, fontSize: 13, fontWeight: '700' }}>
          Dark Mode Polarity
        </Text>
        <SonixToggle
          value={isDark}
          onValueChange={(nextDark) => {
            setIsDark(nextDark);
            if (nextDark && background === '#F4F7FC') {
              setBackground('#080B14');
              setSurface('#131826');
              setTextColor('#F8FAFC');
            } else if (!nextDark && background === '#080B14') {
              setBackground('#F4F7FC');
              setSurface('#FFFFFF');
              setTextColor('#0F172A');
            }
          }}
        />
      </View>

      <View style={styles.slotGrid}>
        {fields.map((f) => {
          const selected = activeField === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setActiveField(f.key)}
              style={[
                styles.slotChip,
                {
                  borderColor: selected ? palette.primary : palette.border,
                  borderWidth: selected ? 2 : 1,
                  backgroundColor: palette.surfaceElevated,
                },
              ]}
            >
              <View style={[styles.swatchDot, { backgroundColor: HEX_REGEX.test(f.val) ? f.val : '#38BDF8' }]} />
              <Text style={{ color: palette.textPrimary, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={[
              styles.largePreviewDot,
              {
                backgroundColor: HEX_REGEX.test(currentFieldObj.val) ? currentFieldObj.val : '#38BDF8',
                borderColor: palette.border,
              },
            ]}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.textSecondary, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
              Editing: {currentFieldObj.label} (HEX)
            </Text>
            <TextInput
              value={currentFieldObj.val}
              onChangeText={(txt) => currentFieldObj.setter(txt.startsWith('#') ? txt : `#${txt}`)}
              autoCapitalize="characters"
              maxLength={7}
              style={[
                styles.input,
                {
                  color: palette.textPrimary,
                  borderColor: palette.border,
                  backgroundColor: palette.surfaceElevated,
                  paddingVertical: 7,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.swatchGrid}>
          {QUICK_SWATCHES.map((hex) => (
            <Pressable
              key={hex}
              onPress={() => currentFieldObj.setter(hex)}
              style={[
                styles.quickSwatch,
                {
                  backgroundColor: hex,
                  borderColor: currentFieldObj.val.toUpperCase() === hex ? palette.primary : 'rgba(255,255,255,0.28)',
                  borderWidth: currentFieldObj.val.toUpperCase() === hex ? 2.5 : 1,
                },
              ]}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontWeight: '700' }}>
          Gradient Direction
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['diagonal', 'vertical', 'horizontal'] as const).map((dir) => (
            <SonixPill
              key={dir}
              label={dir.toUpperCase()}
              active={gradientDirection === dir}
              onPress={() => setGradientDirection(dir)}
            />
          ))}
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <SonixButton
          label="Save & Activate Palette"
          active
          icon={<PaletteIcon size={15} color={palette.textOnPrimary} />}
          onPress={handleSave}
          style={{ flex: 1 }}
        />
        {onCancel && <SonixButton label="Cancel" onPress={onCancel} />}
      </View>
    </SonixCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 15,
    fontWeight: '900',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  slotChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  largePreviewDot: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickSwatch: {
    width: 28,
    height: 28,
    borderRadius: 9,
  },
});
