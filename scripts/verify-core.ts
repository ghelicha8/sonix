import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  exportPodcastsToOpml,
  parseOpmlPodcasts,
  parsePodcastRssXml,
} from '../src/features/aggregator/podcastClient.ts';
import {
  parseAndDeduplicateUris,
  sha256HexSync,
} from '../src/features/note-shield/githubFetcher.ts';
import { buildYouTubeEmbedUrl } from '../src/features/aggregator/youtubeClient.ts';
import { isRTLLanguage, TRANSLATIONS } from '../src/i18n/translations.ts';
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

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

console.log('\n=== SONIX REAL v2.1.0 CORE VERIFICATION SUITE ===\n');

test('1. All 8 Structural UI Design Systems exist & zero Android elevation on translucent glass/plasma', () => {
  assert.equal(UI_STYLE_LIST.length, 8, 'Must define exactly 8 UI Design Systems');
  const basePalette = COLOR_THEMES['crystal-neon'];
  const serialized = new Set<string>();
  for (const style of UI_STYLE_LIST) {
    const tokens = getSurfaceTokens(style.id, basePalette, { variant: 'card' });
    assert.ok(tokens.container.backgroundColor, `${style.id} missing backgroundColor`);
    assert.ok(typeof tokens.container.borderRadius === 'number', `${style.id} missing borderRadius`);
    if (style.id === 'glassmorphism' || style.id === 'plasma-glow') {
      assert.equal(
        tokens.container.elevation,
        undefined,
        `${style.id} MUST NOT set Android elevation on translucent rgba() surface`
      );
    }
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
    assert.ok(contrastRatio(p.text, p.surface) >= 4.5);
    assert.ok(contrastRatio(p.textMuted, p.surface) >= 4.5);
    assert.ok(contrastRatio(p.textOnPrimary, p.primary) >= 4.5);
  }
});

test('4. New 5-Tab Navigation Architecture: Podcasts replaced Lyrics tab & Lyrics is a Player Modal', () => {
  const stripComments = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

  assert.ok(!fs.existsSync(path.join(ROOT, 'app/(tabs)/lyrics.tsx')), 'app/(tabs)/lyrics.tsx MUST be deleted');
  assert.ok(fs.existsSync(path.join(ROOT, 'app/(tabs)/podcasts.tsx')), 'app/(tabs)/podcasts.tsx MUST exist');
  assert.ok(fs.existsSync(path.join(ROOT, 'app/lyrics.tsx')), 'app/lyrics.tsx modal MUST exist');

  const lyricsCode = stripComments(fs.readFileSync(path.join(ROOT, 'app/lyrics.tsx'), 'utf8'));
  assert.ok(!lyricsCode.includes('updateSettings'), 'Lyrics modal must NEVER mutate settings');
  assert.ok(!lyricsCode.includes('contentLanguage:'), 'Lyrics modal must NOT expose language selector');

  const shellSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/AppShell.tsx'), 'utf8');
  assert.ok(shellSrc.includes("href: '/podcasts'"), 'AppShell Tab 4 must route to /podcasts');
  assert.ok(shellSrc.includes('SAFE_SCROLL_PADDING_BOTTOM = 175'), 'Safe scroll padding must be 175');
  assert.ok(shellSrc.includes('pointerEvents="box-none"'), 'Mini-Player wrapper must use pointerEvents="box-none"');

  const bgSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/AmbientBackground.tsx'), 'utf8');
  assert.ok(bgSrc.includes('RadialGradient'), 'AmbientBackground must use SVG RadialGradient for Android');
});

test('5. Note Shield real FIPS 180-4 SHA-256 hashing & multi-protocol deduplication', () => {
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

test('6. fast-xml-parser Podcasts RSS XML & OPML 2.0 round-trip + Universal Link Parser', () => {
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
  assert.equal(episodes[0].title, 'Ep 101 Spatial Audio & DSP');
  assert.equal(episodes[0].audioUrl, 'https://cdn.example.com/ep101.mp3');
  assert.ok((episodes[0].chapters?.length || 0) >= 2, 'Must extract episode chapters');

  const opml = exportPodcastsToOpml([show]);
  const reimported = parseOpmlPodcasts(opml);
  assert.equal(reimported.length, 1);
  assert.equal(reimported[0].feedUrl, 'https://example.com/feed.xml');

  const ytEmbed = buildYouTubeEmbedUrl('jfKfPfyJRdk', true);
  assert.ok(ytEmbed.includes('https://www.youtube.com/embed/jfKfPfyJRdk'));
});

test('7. Android-First Multi-Form-Factor & API 26-36 GPU Tiering Engine', () => {
  const phoneApi29 = computeAndroidFormFactor({ width: 390, height: 844, platformOS: 'android', androidApiLevel: 29 });
  assert.equal(phoneApi29.windowSizeClass, 'compact');
  assert.equal(phoneApi29.allowRealtimeBlur, false);

  const tabletApi35 = computeAndroidFormFactor({ width: 1280, height: 800, platformOS: 'android', androidApiLevel: 35 });
  assert.equal(tabletApi35.windowSizeClass, 'expanded');
  assert.equal(tabletApi35.allowRealtimeBlur, true);
  assert.equal(tabletApi35.useNavigationRail, true);
});

test('8. Multilingual i18n (EN/FA/AR/ZH with Podcasts tab), RTL/LTR & QR Matrix Generation', () => {
  for (const lang of ['en', 'fa', 'ar', 'zh'] as const) {
    assert.ok(TRANSLATIONS[lang].tabs.home.length > 0);
    assert.ok(TRANSLATIONS[lang].tabs.podcasts.length > 0, `Missing podcasts tab label for ${lang}`);
  }
  assert.equal(isRTLLanguage('fa'), true);
  assert.equal(isRTLLanguage('ar'), true);
  assert.equal(isRTLLanguage('en'), false);
  assert.equal(isRTLLanguage('zh'), false);

  const qr = generateQrMatrix('https://sonix.app/track/live', 21);
  assert.equal(qr.length, 21);
  assert.equal(qr[0][0], true);
});

test('9. 3D Crystal Logo Assets, SQLite Native Driver & All 6 Android Config Plugins exist', () => {
  const requiredPaths = [
    'assets/icon.png',
    'assets/adaptive-icon.png',
    'assets/monochrome-icon.png',
    'src/db/sqliteDriver.native.ts',
    'src/features/aggregator/youtubeClient.ts',
    'src/features/aggregator/podcastClient.ts',
    'src/features/aggregator/soundcloudClient.ts',
    'src/features/aggregator/spotifyClient.ts',
    'src/features/note-shield/githubFetcher.ts',
    'modules/note-shield/app.plugin.js',
    'modules/audio-dsp/app.plugin.js',
    'modules/dj-engine/app.plugin.js',
    'modules/video-pip/app.plugin.js',
    'modules/local-network/app.plugin.js',
    'modules/system-hooks/app.plugin.js',
  ];
  for (const rel of requiredPaths) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required asset/module: ${rel}`);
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

test('12. v2.2.0 Add-On Gate: GitHub Auto-Updater, Telegram Scanner + Intent-Filters, Instagram Reels & Lyrics Sing-Along', () => {
  const requiredV220 = [
    'src/features/updater/githubUpdater.ts',
    'src/features/library-storage/telegramScanner.ts',
    'src/features/aggregator/instagramTrending.ts',
    'android-signing/sonix-release.keystore',
  ];
  for (const rel of requiredV220) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing v2.2.0 deliverable: ${rel}`);
  }

  const pluginSrc = fs.readFileSync(path.join(ROOT, 'modules/system-hooks/app.plugin.js'), 'utf8');
  assert.ok(pluginSrc.includes('REQUEST_INSTALL_PACKAGES'), 'Missing REQUEST_INSTALL_PACKAGES permission');
  assert.ok(pluginSrc.includes('androidx.core.content.FileProvider'), 'Missing FileProvider');
  assert.ok(pluginSrc.includes('sonix-release.keystore'), 'Missing persistent release keystore config');
  assert.ok(pluginSrc.includes('android.intent.action.SEND') && pluginSrc.includes('audio/*'), 'Missing Telegram/WhatsApp audio/* intent-filter');

  const lyricsSrc = fs.readFileSync(path.join(ROOT, 'app/lyrics.tsx'), 'utf8');
  assert.ok(lyricsSrc.includes('vocalRemoverLevel'), 'Lyrics modal must wire Vocal Remover slider');
  assert.ok(lyricsSrc.includes('Shadowing 0.75x'), 'Lyrics modal must wire Shadowing 0.75x line repeat');
  assert.ok(lyricsSrc.includes('Pitch Coach'), 'Lyrics modal must wire Live Vocal Pitch Coach');

  const settingsSrc = fs.readFileSync(path.join(ROOT, 'app/settings.tsx'), 'utf8');
  assert.ok(settingsSrc.includes('About & App Updates'), 'Settings must include About & App Updates section');

  const homeSrc = fs.readFileSync(path.join(ROOT, 'app/(tabs)/index.tsx'), 'utf8');
  assert.ok(homeSrc.includes('Instagram Trending / Reels Hits'), 'Home must include Instagram Trending / Reels Hits');

  const libSrc = fs.readFileSync(path.join(ROOT, 'app/(tabs)/library.tsx'), 'utf8');
  assert.ok(libSrc.includes("key: 'telegram'"), 'Library must include Telegram filter pill');
});

console.log(`\nALL ${passed} CORE VERIFICATION GATES PASSED (100% — Sonix Real v2.2.0)!\n`);
