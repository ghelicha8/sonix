import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isRTLLanguage, TRANSLATIONS } from '../src/i18n/translations.ts';
import {
  parseAndDeduplicateUris,
  sha256HexSync,
} from '../src/services/noteShieldService.ts';
import {
  parseRssFeedXml,
  parseUniversalMediaLink,
} from '../src/services/platformAdapters.ts';
import { generateQrMatrix } from '../src/services/storyExportService.ts';
import { computeAndroidFormFactor } from '../src/theme/androidFormFactorCore.ts';
import {
  buildDynamicCoverPalette,
  contrastRatio,
} from '../src/theme/coverThemeEngine.ts';
import { COLOR_THEME_LIST, COLOR_THEMES } from '../src/theme/palettes.ts';
import { getSurfaceTokens, UI_STYLE_LIST } from '../src/theme/uiStyles.ts';

const ROOT = path.resolve(process.cwd());

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

console.log('\n=== SONIX GOD-MODE CORE VERIFICATION SUITE ===\n');

test('1. All 8 Structural UI Design Systems exist and generate distinct surface tokens', () => {
  assert.equal(UI_STYLE_LIST.length, 8, 'Must define exactly 8 UI Design Systems');
  const expectedIds = [
    'glassmorphism',
    'claymorphism',
    'neumorphism',
    'skeuomorphism',
    'skeuomorphic-hardware',
    'neo-brutalism',
    'plasma-glow',
    'hand-drawn-sketch',
  ];
  const actualIds = UI_STYLE_LIST.map((s) => s.id);
  for (const id of expectedIds) {
    assert.ok(actualIds.includes(id as never), `Missing UI style: ${id}`);
  }

  const basePalette = COLOR_THEMES['crystal-neon'];
  const serialized = new Set<string>();
  for (const style of UI_STYLE_LIST) {
    const tokens = getSurfaceTokens(style.id, basePalette, { variant: 'card' });
    assert.ok(tokens.container.backgroundColor, `${style.id} missing backgroundColor`);
    assert.ok(typeof tokens.container.borderRadius === 'number', `${style.id} missing borderRadius`);
    serialized.add(JSON.stringify(tokens));
  }
  assert.equal(serialized.size, 8, 'All 8 UI Design Systems must produce distinct visual token bundles');
});

test('2. All 9 Artistic Color Themes exist with valid palettes', () => {
  assert.equal(COLOR_THEME_LIST.length, 9, 'Must define exactly 9 artistic color themes');
  for (const theme of COLOR_THEME_LIST) {
    assert.ok(theme.background.startsWith('#'));
    assert.ok(theme.primary.startsWith('#'));
    assert.ok(theme.text.startsWith('#'));
  }
});

test('3. Full-App Dynamic Cover Theme morphs colors & enforces WCAG AA contrast (>= 4.5:1)', () => {
  const darkBase = COLOR_THEMES['crystal-neon'];
  const lightBase = COLOR_THEMES['crisp-light'];

  const neonMorphed = buildDynamicCoverPalette(['#DB2777', '#FF2A85', '#FFE600'], darkBase);
  const desertMorphed = buildDynamicCoverPalette(['#B45309', '#F59E0B', '#FDE047'], darkBase);
  const lightMorphed = buildDynamicCoverPalette(['#047857', '#10B981', '#38BDF8'], lightBase);

  assert.notEqual(neonMorphed.background, desertMorphed.background, 'Different covers must morph background');
  assert.notEqual(neonMorphed.primary, desertMorphed.primary, 'Different covers must morph primary accent');

  for (const p of [neonMorphed, desertMorphed, lightMorphed]) {
    const textContrast = contrastRatio(p.text, p.surface);
    const mutedContrast = contrastRatio(p.textMuted, p.surface);
    const onPrimaryContrast = contrastRatio(p.textOnPrimary, p.primary);
    assert.ok(textContrast >= 4.5, `Text contrast too low: ${textContrast}`);
    assert.ok(mutedContrast >= 4.5, `Muted text contrast too low: ${mutedContrast}`);
    assert.ok(onPrimaryContrast >= 4.5, `TextOnPrimary contrast too low: ${onPrimaryContrast}`);
  }
});

test('4. Strict Information Architecture: Zero misplaced controls in Lyrics, Home, Artists & Global Settings presence', () => {
  const stripComments = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

  const lyricsCode = stripComments(fs.readFileSync(path.join(ROOT, 'app/(tabs)/lyrics.tsx'), 'utf8'));
  assert.ok(!lyricsCode.includes('updateSettings'), 'Lyrics screen must NEVER mutate settings');
  assert.ok(!lyricsCode.includes('Original | English'), 'Lyrics screen must NOT have language picker pills');
  assert.ok(!lyricsCode.includes('contentLanguage:'), 'Lyrics screen must NOT expose language selector');

  const homeCode = stripComments(fs.readFileSync(path.join(ROOT, 'app/(tabs)/index.tsx'), 'utf8'));
  assert.ok(!homeCode.includes('updateSettings'), 'Home screen must NEVER contain settings/theme/language toggles');

  const shellSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/AppShell.tsx'), 'utf8');
  assert.ok(shellSrc.includes('/settings'), 'Global AppShell must provide persistent access to Settings');
  assert.ok(shellSrc.includes('/note-shield'), 'Global AppShell must provide persistent Note Shield button');
  assert.ok(shellSrc.includes('SAFE_SCROLL_PADDING_BOTTOM'), 'Global AppShell must export safe mini-player inset');
});

test('5. Note Shield real FIPS 180-4 SHA-256 hashing & deduplication', () => {
  const abcHash = sha256HexSync('abc');
  assert.equal(
    abcHash,
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'SHA-256 output must match FIPS 180-4 vector'
  );
  const sample = [
    'vless://1111@nl.example.com:443#NL-01',
    'vless://1111@nl.example.com:443#NL-01',
    'trojan://2222@de.example.com:443#DE-02',
    'not-a-proxy-line',
  ];
  const parsed = parseAndDeduplicateUris(sample, 'test.txt');
  assert.equal(parsed.nodes.length, 2);
  assert.equal(parsed.duplicatesRemoved, 1);
});

test('6. Multi-Platform Castbox RSS XML parser & Universal Link / Reels Importer', () => {
  const xml = `
    <rss><channel><title>Sonix Tech Pod</title>
    <item><title>Ep 101 Spatial Audio</title><pubDate>Dec 27</pubDate><enclosure url="https://cdn.example.com/ep101.mp3" type="audio/mpeg"/></item>
    </channel></rss>
  `;
  const eps = parseRssFeedXml(xml);
  assert.equal(eps.length, 1);
  assert.equal(eps[0].title, 'Ep 101 Spatial Audio');
  assert.equal(eps[0].audioUrl, 'https://cdn.example.com/ep101.mp3');

  const ytTrack = parseUniversalMediaLink('https://youtu.be/jfKfPfyJRdk');
  assert.ok(ytTrack);
  if (!ytTrack) throw new Error('ytTrack null');
  assert.equal(ytTrack.platform, 'youtube');
  assert.equal(ytTrack.youtubeId, 'jfKfPfyJRdk');
});

test('7. Android-First Multi-Form-Factor & API 26-36 GPU Tiering Engine', () => {
  const phoneApi29 = computeAndroidFormFactor({ width: 390, height: 844, platformOS: 'android', androidApiLevel: 29 });
  assert.equal(phoneApi29.windowSizeClass, 'compact');
  assert.equal(phoneApi29.gpuTier, 'balanced-60hz-api26-30');
  assert.equal(phoneApi29.allowRealtimeBlur, false);
  assert.equal(phoneApi29.djDeckCount, 2);

  const tabletApi35 = computeAndroidFormFactor({ width: 1280, height: 800, platformOS: 'android', androidApiLevel: 35 });
  assert.equal(tabletApi35.windowSizeClass, 'expanded');
  assert.equal(tabletApi35.gpuTier, 'flagship-120hz-api31+');
  assert.equal(tabletApi35.allowRealtimeBlur, true);
  assert.equal(tabletApi35.djDeckCount, 4);
  assert.equal(tabletApi35.useNavigationRail, true);

  const flexFold = computeAndroidFormFactor({ width: 720, height: 740, simulatedPosture: 'flex-tabletop' });
  assert.equal(flexFold.isFlexTabletop, true);

  const tv = computeAndroidFormFactor({ width: 1920, height: 1080 });
  assert.equal(tv.isLeanbackTv, true);
});

test('8. Multilingual i18n (EN/FA/AR/ZH), RTL/LTR & QR Matrix Generation', () => {
  for (const lang of ['en', 'fa', 'ar', 'zh'] as const) {
    assert.ok(TRANSLATIONS[lang].tabs.home.length > 0);
    assert.ok(TRANSLATIONS[lang].settings.dynamicCoverToggle.length > 0);
  }
  assert.equal(isRTLLanguage('fa'), true);
  assert.equal(isRTLLanguage('ar'), true);
  assert.equal(isRTLLanguage('en'), false);
  assert.equal(isRTLLanguage('zh'), false);

  const qr = generateQrMatrix('https://sonix.app/track/trk-prismatic', 21);
  assert.equal(qr.length, 21);
  assert.equal(qr[0][0], true);
});

test('9. 3D Crystal Logo Assets & All 6 Android Native Config Plugins exist', () => {
  const requiredPaths = [
    'assets/icon.png',
    'assets/adaptive-icon.png',
    'assets/monochrome-icon.png',
    'modules/note-shield/app.plugin.js',
    'modules/audio-dsp/app.plugin.js',
    'modules/dj-engine/app.plugin.js',
    'modules/video-pip/app.plugin.js',
    'modules/local-network/app.plugin.js',
    'modules/system-hooks/app.plugin.js',
  ];
  for (const rel of requiredPaths) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required asset/plugin: ${rel}`);
  }
});

test('10. Zero-Emoji Policy: 100% Graphical Vector SVG Icons across app/ and src/', () => {
  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  const files = [...walk(path.join(ROOT, 'app')), ...walk(path.join(ROOT, 'src'))];
  const emojiRegex = /\p{Extended_Pictographic}/u;
  const violations: string[] = [];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    if (emojiRegex.test(content)) {
      const match = content.match(emojiRegex)?.[0];
      violations.push(`${path.relative(ROOT, f)} -> "${match}"`);
    }
  }
  assert.deepEqual(violations, [], `Found forbidden emojis in UI/code: ${violations.join(', ')}`);
});

console.log(`\nALL ${passed} CORE VERIFICATION GATES PASSED (100%)!\n`);
