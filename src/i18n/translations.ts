import type { UILanguage } from '../types';

export interface TranslationDictionary {
  tabs: {
    home: string;
    artists: string;
    search: string;
    podcasts: string;
    lyrics: string;
    library: string;
  };
  header: {
    settings: string;
    notifications: string;
    mobileView: string;
    desktopWide: string;
    noteShield: string;
  };
  home: {
    aiMixes: string;
    recommendedNearYou: string;
    localTop50: string;
    newReleases: string;
    upcomingCountdown: string;
    pinned: string;
    djStudio: string;
    humRecorder: string;
    playAll: string;
  };
  artists: {
    followedCreators: string;
    singers: string;
    podcasts: string;
    follow: string;
    following: string;
    monthlyListeners: string;
  };
  search: {
    placeholder: string;
    all: string;
    byLyrics: string;
    artists: string;
    videos: string;
    podcasts: string;
    studioOnly: string;
    importLink: string;
    importPlaceholder: string;
    holdToPreview: string;
    humToSearch: string;
    coverScan: string;
  };
  lyrics: {
    karaokeCoach: string;
    vocabVault: string;
    floatingLyrics: string;
    shareStory: string;
    tapLineSeek: string;
    tapWordTranslate: string;
    noTrack: string;
  };
  library: {
    offline: string;
    favorites: string;
    allUnified: string;
    djSets: string;
    timeCapsules: string;
    playlists: string;
    privateVault: string;
    trash30Day: string;
    dualShare: string;
    keepForever: string;
    moveCopy: string;
  };
  settings: {
    title: string;
    secLanguages: string;
    secDesignStudio: string;
    secAccounts: string;
    secPlayerPip: string;
    secStoragePrivacy: string;
    secQuickStudios: string;
    uiStyleTitle: string;
    colorThemesTitle: string;
    dynamicCoverToggle: string;
    dynamicCoverDesc: string;
    uiLanguage: string;
    contentLanguage: string;
    dualLine: string;
    pinyin: string;
    autoTranslateDownload: string;
  };
  common: {
    play: string;
    pause: string;
    close: string;
    save: string;
    delete: string;
    cancel: string;
    offlineReady: string;
    live: string;
  };
}

export const TRANSLATIONS: Record<UILanguage, TranslationDictionary> = {
  en: {
    tabs: {
      home: 'Home',
      artists: 'Artists',
      search: 'Search',
      podcasts: 'Podcasts',
      lyrics: 'Lyrics',
      library: 'Library',
    },
    header: {
      settings: 'Settings',
      notifications: 'Updates',
      mobileView: 'Mobile View',
      desktopWide: 'Desktop Wide',
      noteShield: 'Note Shield',
    },
    home: {
      aiMixes: 'AI Mixes For You',
      recommendedNearYou: 'Recommended Artists Near You',
      localTop50: 'Local Top 50',
      newReleases: 'New Releases',
      upcomingCountdown: 'Upcoming Release Countdown',
      pinned: 'Pinned (Max 5)',
      djStudio: 'Sonix DJ Studio',
      humRecorder: 'Instant Hum Recorder',
      playAll: 'Play Mix',
    },
    artists: {
      followedCreators: 'Followed Artists & Castbox Creators',
      singers: 'Singers',
      podcasts: 'Castbox Podcasts',
      follow: 'Follow',
      following: 'Following',
      monthlyListeners: 'monthly listeners',
    },
    search: {
      placeholder: 'Search tracks, lyrics, artists, podcasts...',
      all: 'All',
      byLyrics: 'By Lyrics',
      artists: 'Artists',
      videos: 'Videos',
      podcasts: 'Podcasts',
      studioOnly: 'Studio Only',
      importLink: 'Universal Link / Reels Audio Importer',
      importPlaceholder: 'Paste Spotify, YouTube, SoundCloud, Reels or RSS link...',
      holdToPreview: 'Hold to Preview (15s)',
      humToSearch: 'Shazam / Hum',
      coverScan: 'Cover Cam',
    },
    lyrics: {
      karaokeCoach: 'Karaoke & Pitch',
      vocabVault: 'Vocab / Vault',
      floatingLyrics: 'Floating Lyrics',
      shareStory: 'Share Story/Reel',
      tapLineSeek: 'Tap any line to seek • Tap any word to translate',
      tapWordTranslate: 'Instant Translation',
      noTrack: 'Play any track to view synced lyrics',
    },
    library: {
      offline: 'Offline Device',
      favorites: 'Favorites',
      allUnified: 'All (Unified)',
      djSets: 'DJ Sets',
      timeCapsules: 'Time Capsules',
      playlists: 'Musical-Note Collage Playlists',
      privateVault: 'Private Vault',
      trash30Day: '30-Day Trash',
      dualShare: 'Dual-Mode Share',
      keepForever: 'Keep Forever',
      moveCopy: 'Move / Copy',
    },
    settings: {
      title: 'Settings',
      secLanguages: 'A. Languages & Offline Auto-Translation',
      secDesignStudio: 'B. UI Design Style & Artistic Theme Studio',
      secAccounts: 'C. Accounts & Artist Monetization',
      secPlayerPip: 'D. Player, Video PiP & Subtitles',
      secStoragePrivacy: 'E. Storage, Downloads, Privacy & Health',
      secQuickStudios: 'F. Quick Access to Dedicated Studios',
      uiStyleTitle: 'Layer 1 — 8 Structural UI Design Systems',
      colorThemesTitle: 'Layer 2 — 9 Artistic Color Palettes',
      dynamicCoverToggle: 'Full-App Dynamic Cover Theme',
      dynamicCoverDesc: 'Color-morphs the entire app from the active album cover with WCAG AA contrast',
      uiLanguage: 'App UI Language (RTL/LTR)',
      contentLanguage: 'Content / Lyrics / Subtitle Language',
      dualLine: 'Dual-Line Synced Lyrics',
      pinyin: 'Pinyin / Romanization',
      autoTranslateDownload: 'Auto-Translate 4 Languages on Download',
    },
    common: {
      play: 'Play',
      pause: 'Pause',
      close: 'Close',
      save: 'Save',
      delete: 'Delete',
      cancel: 'Cancel',
      offlineReady: 'Offline',
      live: 'LIVE',
    },
  },
  fa: {
    tabs: {
      home: 'خانه',
      artists: 'آرتیست‌ها',
      search: 'جستجو',
      podcasts: 'پادکست‌ها',
      lyrics: 'متن آهنگ',
      library: 'کتابخانه',
    },
    header: {
      settings: 'تنظیمات',
      notifications: 'اعلان‌ها',
      mobileView: 'نمای موبایل',
      desktopWide: 'نمای دسکتاپ',
      noteShield: 'سپر نُت',
    },
    home: {
      aiMixes: 'میکس‌های هوشمند برای شما',
      recommendedNearYou: 'آرتیست‌های پیشنهادی نزدیک شما',
      localTop50: '۵۰ برتر محلی',
      newReleases: 'انتشارهای جدید',
      upcomingCountdown: 'شمارش معکوس انتشار آینده',
      pinned: 'سنجاق‌شده (حداکثر ۵)',
      djStudio: 'استودیو دی‌جی سونیکس',
      humRecorder: 'ضبط فوری زمزمه',
      playAll: 'پخش میکس',
    },
    artists: {
      followedCreators: 'خوانندگان و پادکسترهای دنبال‌شده',
      singers: 'خوانندگان',
      podcasts: 'پادکست‌های کست‌باکس',
      follow: 'دنبال کردن',
      following: 'دنبال‌شده',
      monthlyListeners: 'شنونده ماهانه',
    },
    search: {
      placeholder: 'جستجوی آهنگ، متن، آرتیست، پادکست...',
      all: 'همه',
      byLyrics: 'بر اساس متن',
      artists: 'آرتیست‌ها',
      videos: 'ویدیوها',
      podcasts: 'پادکست‌ها',
      studioOnly: 'فقط استودیو',
      importLink: 'واردکننده لینک یونیورسال و صدای ریلز',
      importPlaceholder: 'لینک اسپاتیفای، یوتیوب، ساندکلود، ریلز یا RSS...',
      holdToPreview: 'نگه‌دارید برای پیش‌شنیدن (۱۵ث)',
      humToSearch: 'شزم / زمزمه',
      coverScan: 'اسکن کاور',
    },
    lyrics: {
      karaokeCoach: 'کارائوکه و مربی گام',
      vocabVault: 'واژگان / خزانه نقل‌قول',
      floatingLyrics: 'متن شناور',
      shareStory: 'ساخت استوری / ریلز',
      tapLineSeek: 'لمس هر خط برای پرش زمانی • لمس هر واژه برای ترجمه',
      tapWordTranslate: 'ترجمه فوری واژه',
      noTrack: 'یک آهنگ پخش کنید تا متن همگام نمایش داده شود',
    },
    library: {
      offline: 'آفلاین دستگاه',
      favorites: 'علاقه‌مندی‌ها',
      allUnified: 'همه (یکپارچه)',
      djSets: 'ست‌های دی‌جی',
      timeCapsules: 'کپسول‌های زمان',
      playlists: 'پلی‌لیست‌های کلاژ نُت موسیقی',
      privateVault: 'گاوصندوق خصوصی',
      trash30Day: 'سطل زباله ۳۰ روزه',
      dualShare: 'اشتراک‌گذاری دوحالته',
      keepForever: 'نگهداری همیشگی',
      moveCopy: 'انتقال / کپی',
    },
    settings: {
      title: 'تنظیمات',
      secLanguages: 'A. زبان‌ها و ترجمه خودکار آفلاین',
      secDesignStudio: 'B. استودیو سبک طراحی UI و تم هنری',
      secAccounts: 'C. حساب‌ها و درآمدزایی مستقیم آرتیست',
      secPlayerPip: 'D. پخش‌کننده، تصویر در تصویر و زیرنویس',
      secStoragePrivacy: 'E. حافظه، دانلود، حریم خصوصی و سلامت',
      secQuickStudios: 'F. دسترسی سریع به استودیوهای تخصصی',
      uiStyleTitle: 'لایه ۱ — ۸ سیستم ساختاری طراحی UI',
      colorThemesTitle: 'لایه ۲ — ۹ پالت رنگ هنری',
      dynamicCoverToggle: 'تم پویا بر اساس رنگ کاور موزیک',
      dynamicCoverDesc: 'رنگ کل اپلیکیشن را با کنتراست استاندارد WCAG AA از کاور آهنگ می‌سازد',
      uiLanguage: 'زبان رابط کاربری (راست‌چین/چپ‌چین)',
      contentLanguage: 'زبان محتوا، متن آهنگ و زیرنویس',
      dualLine: 'نمایش دوخطی متن آهنگ',
      pinyin: 'پین‌یین / لاتین‌نویسی',
      autoTranslateDownload: 'ترجمه خودکار ۴ زبان هنگام دانلود',
    },
    common: {
      play: 'پخش',
      pause: 'توقف',
      close: 'بستن',
      save: 'ذخیره',
      delete: 'حذف',
      cancel: 'انصراف',
      offlineReady: 'آفلاین',
      live: 'زنده',
    },
  },
  ar: {
    tabs: {
      home: 'الرئيسية',
      artists: 'الفنانون',
      search: 'بحث',
      podcasts: 'البودكاست',
      lyrics: 'الكلمات',
      library: 'المكتبة',
    },
    header: {
      settings: 'الإعدادات',
      notifications: 'التحديثات',
      mobileView: 'عرض الهاتف',
      desktopWide: 'عرض سطح المكتب',
      noteShield: 'درع النغمة',
    },
    home: {
      aiMixes: 'ميكسات الذكاء الاصطناعي لك',
      recommendedNearYou: 'فنانون مقترحون بالقرب منك',
      localTop50: 'أفضل 50 محلياً',
      newReleases: 'الإصدارات الجديدة',
      upcomingCountdown: 'العد التنازلي للإصدار القادم',
      pinned: 'المثبتة (حد أقصى 5)',
      djStudio: 'استوديو دي جي سونيكس',
      humRecorder: 'مسجل الهمهمة الفوري',
      playAll: 'تشغيل الميكس',
    },
    artists: {
      followedCreators: 'الفنانون ومنشئو بودكاست كاستبوكس',
      singers: 'المطربون',
      podcasts: 'بودكاست كاستبوكس',
      follow: 'متابعة',
      following: 'متابَع',
      monthlyListeners: 'مستمع شهرياً',
    },
    search: {
      placeholder: 'ابحث عن الأغاني، الكلمات، الفنانين، البودكاست...',
      all: 'الكل',
      byLyrics: 'بالكلمات',
      artists: 'الفنانون',
      videos: 'الفيديوهات',
      podcasts: 'البودكاست',
      studioOnly: 'استوديو فقط',
      importLink: 'مستورد الروابط الشامل وصوت ريلز',
      importPlaceholder: 'الصق رابط سبوتيفاي، يوتيوب، ساوندكلاود أو RSS...',
      holdToPreview: 'اضغط مطولاً للمعاينة (15ث)',
      humToSearch: 'شازام / همهمة',
      coverScan: 'مسح الغلاف',
    },
    lyrics: {
      karaokeCoach: 'كاريوكي ومدرب النغمة',
      vocabVault: 'المفردات / خزينة الاقتباسات',
      floatingLyrics: 'كلمات عائمة',
      shareStory: 'مشاركة ستوري/ريل',
      tapLineSeek: 'اضغط على أي سطر للانتقال • اضغط على أي كلمة للترجمة',
      tapWordTranslate: 'ترجمة فورية',
      noTrack: 'شغّل أي مسار لعرض الكلمات المتزامنة',
    },
    library: {
      offline: 'أوفلاين الجهاز',
      favorites: 'المفضلة',
      allUnified: 'الكل (موحد)',
      djSets: 'مجموعات دي جي',
      timeCapsules: 'كبسولات الزمن',
      playlists: 'قوائم كولاج النوتة الموسيقية',
      privateVault: 'الخزنة الخاصة',
      trash30Day: 'سلة المهملات 30 يوماً',
      dualShare: 'مشاركة ثنائية الوضع',
      keepForever: 'احتفظ للأبد',
      moveCopy: 'نقل / نسخ',
    },
    settings: {
      title: 'الإعدادات',
      secLanguages: 'A. اللغات والترجمة التلقائية أوفلاين',
      secDesignStudio: 'B. استوديو أنماط الواجهة والسمات الفنية',
      secAccounts: 'C. الحسابات ودعم الفنانين',
      secPlayerPip: 'D. المشغل، صورة داخل صورة والترجمة',
      secStoragePrivacy: 'E. التخزين، الخصوصية وصحة السمع',
      secQuickStudios: 'F. وصول سريع للاستوديوهات المتخصصة',
      uiStyleTitle: 'الطبقة 1 — 8 أنظمة تصميم واجهة هيكلية',
      colorThemesTitle: 'الطبقة 2 — 9 لوحات ألوان فنية',
      dynamicCoverToggle: 'السمة الديناميكية لغلاف الألبوم',
      dynamicCoverDesc: 'تغيير ألوان التطبيق بالكامل من غلاف المسار النشط بتباين WCAG AA',
      uiLanguage: 'لغة واجهة التطبيق (RTL/LTR)',
      contentLanguage: 'لغة المحتوى والكلمات والترجمة',
      dualLine: 'كلمات متزامنة بسطرين',
      pinyin: 'بينيين / النطق اللاتيني',
      autoTranslateDownload: 'ترجمة تلقائية لـ 4 لغات عند التنزيل',
    },
    common: {
      play: 'تشغيل',
      pause: 'إيقاف',
      close: 'إغلاق',
      save: 'حفظ',
      delete: 'حذف',
      cancel: 'إلغاء',
      offlineReady: 'أوفلاين',
      live: 'مباشر',
    },
  },
  zh: {
    tabs: {
      home: '首页',
      artists: '艺人',
      search: '搜索',
      podcasts: '播客',
      lyrics: '歌词',
      library: '音乐库',
    },
    header: {
      settings: '设置',
      notifications: '动态',
      mobileView: '手机视图',
      desktopWide: '宽屏桌面',
      noteShield: '音符护盾',
    },
    home: {
      aiMixes: 'AI 专属混音推荐',
      recommendedNearYou: '附近推荐艺人',
      localTop50: '本地热歌 Top 50',
      newReleases: '最新发行',
      upcomingCountdown: '即将发布倒计时',
      pinned: '置顶内容 (最多5项)',
      djStudio: 'Sonix DJ 工作室',
      humRecorder: '哼唱即时录制',
      playAll: '播放混音',
    },
    artists: {
      followedCreators: '已关注的歌手与 Castbox 播客主',
      singers: '歌手',
      podcasts: 'Castbox 播客',
      follow: '关注',
      following: '已关注',
      monthlyListeners: '月听众',
    },
    search: {
      placeholder: '搜索歌曲、歌词、艺人、播客...',
      all: '全部',
      byLyrics: '按歌词',
      artists: '艺人',
      videos: '视频',
      podcasts: '播客',
      studioOnly: '仅工作室',
      importLink: '全平台链接 / Reels 音频导入',
      importPlaceholder: '粘贴 Spotify、YouTube、SoundCloud、Reels 或 RSS 链接...',
      holdToPreview: '长按试听 (15秒)',
      humToSearch: '听歌识曲',
      coverScan: '封面识别',
    },
    lyrics: {
      karaokeCoach: 'K歌与音准教练',
      vocabVault: '词汇 / 金句库',
      floatingLyrics: '悬浮歌词',
      shareStory: '分享故事/短视频',
      tapLineSeek: '点击歌词行跳转进度 • 点击单词即时翻译',
      tapWordTranslate: '单词速译',
      noTrack: '播放任意曲目以查看同步歌词',
    },
    library: {
      offline: '离线设备',
      favorites: '收藏喜爱',
      allUnified: '全部 (聚合)',
      djSets: 'DJ 混音集',
      timeCapsules: '时间胶囊',
      playlists: '音符拼贴歌单',
      privateVault: '私密保险箱',
      trash30Day: '30天回收站',
      dualShare: '双模式分享',
      keepForever: '永久保留',
      moveCopy: '移动 / 复制',
    },
    settings: {
      title: '设置',
      secLanguages: 'A. 语言与离线自动翻译',
      secDesignStudio: 'B. UI 设计风格与艺术主题工作室',
      secAccounts: 'C. 账号与艺人直连收益',
      secPlayerPip: 'D. 播放器、画中画与字幕',
      secStoragePrivacy: 'E. 存储、下载、隐私与听力健康',
      secQuickStudios: 'F. 专业工作室快捷入口',
      uiStyleTitle: '第1层 — 8套结构化 UI 设计系统',
      colorThemesTitle: '第2层 — 9套艺术配色主题',
      dynamicCoverToggle: '全应用封面动态主题',
      dynamicCoverDesc: '根据当前播放专辑封面实时渐变全应用色彩，并保障 WCAG AA 对比度',
      uiLanguage: '应用界面语言 (RTL/LTR)',
      contentLanguage: '内容 / 歌词 / 字幕语言',
      dualLine: '双语同步歌词',
      pinyin: '拼音 / 罗马音注音',
      autoTranslateDownload: '下载时自动翻译 4 种语言',
    },
    common: {
      play: '播放',
      pause: '暂停',
      close: '关闭',
      save: '保存',
      delete: '删除',
      cancel: '取消',
      offlineReady: '已离线',
      live: '直播',
    },
  },
};

export function isRTLLanguage(lang: UILanguage): boolean {
  return lang === 'fa' || lang === 'ar';
}
