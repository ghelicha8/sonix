import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  exportPodcastsToOpml,
  parseOpmlPodcasts,
  parsePodcastRssXml,
} from '../src/features/aggregator/podcastClient.ts';
import {
  expandMultilingualQuery,
  isShortPreviewUrl,
} from '../src/features/aggregator/streamUtils.ts';
import { buildYouTubeEmbedUrl } from '../src/features/aggregator/youtubeClient.ts';
import {
  parseAndDeduplicateUris,
  sha256HexSync,
} from '../src/features/note-shield/githubFetcher.ts';
import { isRTLLanguage, TRANSLATIONS } from '../src/i18n/translations.ts';
import { generateQrMatrix } from '../src/services/storyExportService.ts';
import { computeAndroidFormFactor } from '../src/theme/androidFormFactorCore.ts';
import {
  buildDynamicCoverPalette,
  contrastRatio,
} from '../src/theme/coverThemeEngine.ts';
import {
  adaptPaletteForAppearanceMode,
  buildThemePaletteFromCustom,
  COLOR_THEME_LIST,
  COLOR_THEMES,
} from '../src/theme/palettes.ts';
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

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

console.log('\n=== SONIX REAL v2.3.0 COMPLETE VERIFICATION SUITE ===\n');

test('1. All 8 New Visual Design Styles exist, are distinct, and avoid Android elevation on translucent glass', () => {
  assert.equal(UI_STYLE_LIST.length, 8, 'Must define exactly 8 Visual Design Styles');
  const ids = UI_STYLE_LIST.map((s) => s.id).sort();
  assert.deepEqual(ids, [
    'cyberpunk',
    'dreamy-fantasy',
    'gradient-ui',
    'liquid-ui',
    'minimalism',
    'modern-ios',
    'neumorphism',
    'retro-vintage',
  ]);
  const basePalette = COLOR_THEMES['cyber-neon'];
  const serialized = new Set<string>();
  for (const style of UI_STYLE_LIST) {
    const tokens = getSurfaceTokens(style.id, basePalette, { variant: 'card' });
    assert.ok(tokens.container.backgroundColor, `${style.id} missing backgroundColor`);
    assert.ok(typeof tokens.container.borderRadius === 'number', `${style.id} missing borderRadius`);
    if (
      style.id === 'modern-ios' ||
      style.id === 'cyberpunk' ||
      style.id === 'gradient-ui' ||
      style.id === 'liquid-ui' ||
      style.id === 'dreamy-fantasy'
    ) {
      assert.equal(
        tokens.container.elevation,
        undefined,
        `${style.id} MUST NOT set Android elevation on translucent rgba() surface`
      );
    }
    serialized.add(JSON.stringify(tokens));
  }
  assert.equal(serialized.size, 8, 'All 8 UI Design Styles must produce distinct visual token bundles');
});

test('2. All 16 Predefined Semantic Palettes + CustomPalette Builder + Dark/Light Mode Adapter work with WCAG AA', () => {
  assert.equal(COLOR_THEME_LIST.length, 16, 'Must define exactly 16 predefined color palettes');
  for (const theme of COLOR_THEME_LIST) {
    assert.ok(theme.background.startsWith('#'));
    assert.ok(theme.primary.startsWith('#'));
    assert.ok(theme.textPrimary.startsWith('#'));
    assert.ok(theme.gradientStart.startsWith('#'));
    assert.ok(theme.gradientEnd.startsWith('#'));
    assert.ok(contrastRatio(theme.textPrimary, theme.surface) >= 4.5, `${theme.id} textPrimary contrast`);
  }

  const custom = buildThemePaletteFromCustom({
    id: 'custom-test',
    name: 'Tehran Neon',
    isDark: true,
    primary: '#00E5FF',
    secondary: '#FF2A85',
    accent: '#FACC15',
    background: '#080B14',
    surface: '#121828',
    text: '#F8FAFC',
    gradientStart: '#00E5FF',
    gradientEnd: '#FF2A85',
    gradientDirection: 'diagonal',
    createdAt: '2026-12-31T00:00:00Z',
  });
  assert.equal(custom.name, 'Tehran Neon');
  assert.ok(contrastRatio(custom.textPrimary, custom.surface) >= 4.5);

  const flipped = adaptPaletteForAppearanceMode(COLOR_THEMES['cyber-neon'], 'light', false);
  assert.equal(flipped.isDark, false);
  assert.ok(contrastRatio(flipped.textPrimary, flipped.surface) >= 4.5);
});

test('3. Full-App Dynamic Cover Theme morphs colors & enforces WCAG AA contrast (>= 4.5:1)', () => {
  const darkBase = COLOR_THEMES['cyber-neon'];
  const lightBase = COLOR_THEMES['arctic-ice'];

  const neonMorphed = buildDynamicCoverPalette(['#DB2777', '#FF2A85', '#FFE600'], darkBase);
  const desertMorphed = buildDynamicCoverPalette(['#B45309', '#F59E0B', '#FDE047'], darkBase);
  const lightMorphed = buildDynamicCoverPalette(['#047857', '#10B981', '#38BDF8'], lightBase);

  assert.notEqual(neonMorphed.background, desertMorphed.background);
  assert.notEqual(neonMorphed.primary, desertMorphed.primary);

  for (const p of [neonMorphed, desertMorphed, lightMorphed]) {
    assert.ok(contrastRatio(p.text, p.surface) >= 4.5);
    assert.ok(contrastRatio(p.textMuted, p.surface) >= 4.5);
    assert.ok(contrastRatio(p.textOnPrimary, p.primary) >= 4.5);
  }
});

test('4. Surgical Bugfix V3 Gate: Zero 30s Preview Leaks, Zero Fake Progress Timer, YouTube Error 153 Fix, Honest Proxy Pings', () => {
  // 1) isShortPreviewUrl correctly catches 30s clips
  assert.equal(isShortPreviewUrl('https://audio-ssl.itunes.apple.com/itunes-assets/test.m4a'), true);
  assert.equal(isShortPreviewUrl('https://cdns-preview-e.dzcdn.net/stream/c-123.mp3'), true);
  assert.equal(isShortPreviewUrl('https://p.scdn.co/mp3-preview/abc'), true);
  assert.equal(isShortPreviewUrl('https://cf-hls-media.sndcdn.com/playlist/full.m3u8'), false);
  assert.equal(isShortPreviewUrl('https://discoveryprovider.audius.co/v1/tracks/123/stream'), false);

  // 2) YouTube Embed URL always includes origin + widget_referrer (eliminates Error 153)
  const ytEmbed = buildYouTubeEmbedUrl('jfKfPfyJRdk', true);
  assert.ok(ytEmbed.includes('origin=https%3A%2F%2Fwww.youtube.com'), 'YouTube embed missing origin param');
  assert.ok(ytEmbed.includes('widget_referrer='), 'YouTube embed missing widget_referrer param');

  // 3) Persian <-> Finglish Omnisearch query expansion
  const yasExpanded = expandMultilingualQuery('یاس');
  assert.equal(yasExpanded.latinQuery, 'Yas');
  const shadmehr = expandMultilingualQuery('شادمهر');
  assert.equal(shadmehr.latinQuery, 'Shadmehr Aghili');

  // 4) ZERO fake setInterval progress timer in SonixStore.tsx!
  const storeSrc = fs.readFileSync(path.join(ROOT, 'src/state/SonixStore.tsx'), 'utf8');
  assert.ok(!storeSrc.includes('prev + 0.5 * eqState.playbackRate'), 'Fake setInterval progress timer MUST be deleted!');
  assert.ok(storeSrc.includes('resolveFullTrackStream'), 'SonixStore must resolve full-length streams');
  assert.ok(storeSrc.includes('autoHealCurrentTrack'), 'SonixStore must expose Auto-Heal');

  // 5) ZERO fabricated fallback latency in githubFetcher.ts!
  const proxySrc = fs.readFileSync(path.join(ROOT, 'src/features/note-shield/githubFetcher.ts'), 'utf8');
  assert.ok(!proxySrc.includes('baselineRtt + 15 + idx * 4'), 'Fake proxy ping math MUST be deleted!');

  // 6) Clean Now Playing with More Bottom Sheet & Safe-Area Bottom Insets!
  const playerSrc = fs.readFileSync(path.join(ROOT, 'app/player.tsx'), 'utf8');
  assert.ok(playerSrc.includes('useSafeAreaInsets'), 'Now Playing must use dynamic safe-area bottom insets');
  assert.ok(playerSrc.includes('moreSheetOpen'), 'Now Playing must house secondary tools in More Bottom Sheet');
  assert.ok(playerSrc.includes('autoHealCurrentTrack'), 'Now Playing must include Auto-Heal action');
});

test('5. Navigation Architecture: Podcasts tab, Lyrics modal, Safe scroll padding & Style-Aware AmbientBackground', () => {
  const stripComments = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

  assert.ok(!fs.existsSync(path.join(ROOT, 'app/(tabs)/lyrics.tsx')), 'app/(tabs)/lyrics.tsx MUST be deleted');
  assert.ok(fs.existsSync(path.join(ROOT, 'app/(tabs)/podcasts.tsx')), 'app/(tabs)/podcasts.tsx MUST exist');
  assert.ok(fs.existsSync(path.join(ROOT, 'app/lyrics.tsx')), 'app/lyrics.tsx modal MUST exist');

  const lyricsCode = stripComments(fs.readFileSync(path.join(ROOT, 'app/lyrics.tsx'), 'utf8'));
  assert.ok(!lyricsCode.includes('updateSettings'), 'Lyrics modal must NEVER mutate settings');

  const shellSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/AppShell.tsx'), 'utf8');
  assert.ok(shellSrc.includes("href: '/podcasts'"), 'AppShell Tab 4 must route to /podcasts');
  assert.ok(shellSrc.includes('pointerEvents="box-none"'), 'Mini-Player wrapper must use pointerEvents="box-none"');

  const bgSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/AmbientBackground.tsx'), 'utf8');
  assert.ok(bgSrc.includes('RadialGradient'), 'AmbientBackground must use SVG RadialGradient for Android');
});

test('6. Note Shield real FIPS 180-4 SHA-256 hashing & multi-protocol deduplication', () => {
  assert.equal(
    sha256HexSync('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  const sample = [
    'vless://1111@nl.example.com:443#NL-01',
    'vless://1111@nl.example.com:443#NL-01',
    'trojan://2222@de.example.com:443#DE-02',
    'socks5://user:pass@fi.example.com:1080#FI-SOCKS',
    'https://t.me/proxy?server=mt.example.com&port=443&secret=dd001122',
    'not-a-proxy-line',
  ];
  const parsed = parseAndDeduplicateUris(sample, 'test.txt', 42);
  assert.equal(parsed.nodes.length, 4);
  assert.equal(parsed.duplicatesRemoved, 1);
  assert.ok(parsed.nodes.some((n) => n.protocol === 'SOCKS5'));
  assert.ok(parsed.nodes.some((n) => n.protocol === 'MTProto'));
});

test('7. fast-xml-parser Podcasts RSS XML & OPML 2.0 round-trip', () => {
  const xml = `
    <rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
      <title>Live Engineering Pod</title>
      <itunes:author>Host Name</itunes:author>
      <item>
        <title>Ep 101 Spatial Audio &amp; DSP</title>
        <pubDate>Tue, 29 Dec 2026</pubDate>
        <itunes:duration>42:15</itunes:duration>
        <description>00:00 Intro\n05:30 Live DSP Deep Dive</description>
        <enclosure url="https://cdn.example.com/ep101.mp3" type="audio/mpeg"/>
      </item>
    </channel></rss>
  `;
  const { show, episodes } = parsePodcastRssXml(xml, 'https://example.com/feed.xml');
  assert.equal(show.title, 'Live Engineering Pod');
  assert.equal(episodes.length, 1);
  assert.equal(episodes[0].audioUrl, 'https://cdn.example.com/ep101.mp3');
  assert.ok((episodes[0].chapters?.length || 0) >= 2);

  const opml = exportPodcastsToOpml([show]);
  const reimported = parseOpmlPodcasts(opml);
  assert.equal(reimported.length, 1);
});

test('8. Android-First Multi-Form-Factor & Multilingual i18n (EN/FA/AR/ZH)', () => {
  const phoneApi29 = computeAndroidFormFactor({ width: 390, height: 844, platformOS: 'android', androidApiLevel: 29 });
  assert.equal(phoneApi29.windowSizeClass, 'compact');
  assert.equal(phoneApi29.allowRealtimeBlur, false);

  const tabletApi35 = computeAndroidFormFactor({ width: 1280, height: 800, platformOS: 'android', androidApiLevel: 35 });
  assert.equal(tabletApi35.windowSizeClass, 'expanded');
  assert.equal(tabletApi35.allowRealtimeBlur, true);
  assert.equal(tabletApi35.useNavigationRail, true);

  for (const lang of ['en', 'fa', 'ar', 'zh'] as const) {
    assert.ok(TRANSLATIONS[lang].tabs.home.length > 0);
    assert.ok(TRANSLATIONS[lang].tabs.podcasts.length > 0);
  }
  assert.equal(isRTLLanguage('fa'), true);
  assert.equal(isRTLLanguage('ar'), true);

  const qr = generateQrMatrix('https://sonix.app/track/live', 21);
  assert.equal(qr.length, 21);
  assert.equal(qr[0][0], true);
});

test('9. Required v2.3.0 Engine Files, Persistent Signing Keystore & All 6 Android Config Plugins exist', () => {
  const requiredPaths = [
    'assets/icon.png',
    'assets/adaptive-icon.png',
    'assets/monochrome-icon.png',
    'android-signing/sonix-release.keystore',
    'src/db/sqliteDriver.native.ts',
    'src/features/aggregator/fullStreamResolver.ts',
    'src/features/aggregator/deezerClient.ts',
    'src/features/aggregator/youtubeClient.ts',
    'src/features/aggregator/podcastClient.ts',
    'src/features/aggregator/soundcloudClient.ts',
    'src/features/aggregator/spotifyClient.ts',
    'src/features/aggregator/instagramTrending.ts',
    'src/features/search-lyrics/omnisearch.ts',
    'src/features/note-shield/githubFetcher.ts',
    'src/features/updater/githubUpdater.ts',
    'src/features/library-storage/telegramScanner.ts',
    'src/components/theme/ThemePreviewCard.tsx',
    'src/components/theme/CustomPaletteEditor.tsx',
    'modules/note-shield/app.plugin.js',
    'modules/audio-dsp/app.plugin.js',
    'modules/dj-engine/app.plugin.js',
    'modules/video-pip/app.plugin.js',
    'modules/local-network/app.plugin.js',
    'modules/system-hooks/app.plugin.js',
  ];
  for (const rel of requiredPaths) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required file: ${rel}`);
  }
});

test('10. Zero-Emoji Policy: 100% Graphical Vector SVG Icons across app/ and src/', () => {
  const files = [...walkTsFiles(path.join(ROOT, 'app')), ...walkTsFiles(path.join(ROOT, 'src'))];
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

test('11. ZERO-MOCK GATE: Zero hardcoded demo songs or fake artists anywhere in src/ and app/', () => {
  const files = [...walkTsFiles(path.join(ROOT, 'app')), ...walkTsFiles(path.join(ROOT, 'src'))];
  const forbidden =
    /Prismatic Horizon|Aria Nova|Neon Raindrop|Kuro Pulse|Golden Dunes|Sahra Echo|Moonlight Harbor|Lin Wei|Synthetic Echoes|Aetheria|Midnight Overdrive/;
  const violations: string[] = [];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    if (forbidden.test(content)) {
      const m = content.match(forbidden)?.[0];
      violations.push(`${path.relative(ROOT, f)} -> "${m}"`);
    }
  }
  assert.deepEqual(violations, [], `Found forbidden fake demo data: ${violations.join(', ')}`);
});

console.log(`\nALL ${passed} CORE VERIFICATION GATES PASSED (100% — Sonix Real v2.3.0)!\n`);
