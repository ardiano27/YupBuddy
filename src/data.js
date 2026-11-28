// ============================================================
// data.js — All static content, translations, flashcards
// ============================================================

export const SCENARIOS = [
  {
    id: 'noodles',
    label: '🍜 Ordering Noodles',
    category: 'Food',
    en: 'I would like a bowl of beef noodle soup, not too spicy please.',
    zh: '我想要一碗牛肉面，请不要太辣。',
    pinyin: 'Wǒ xiǎng yào yī wǎn niúròu miàn, qǐng bú yào tài là.',
  },
  {
    id: 'didi',
    label: '🚖 Taking a Didi',
    category: 'Transport',
    en: 'Please take me to this address. I am in a hurry.',
    zh: '请送我去这个地址，我有点着急。',
    pinyin: 'Qǐng sòng wǒ qù zhège dìzhǐ, wǒ yǒudiǎn zhāojí.',
  },
  {
    id: 'directions',
    label: '📍 Directions',
    category: 'Transport',
    en: 'Excuse me, how do I get to the nearest subway station?',
    zh: '不好意思，请问最近的地铁站怎么走？',
    pinyin: 'Bù hǎoyìsi, qǐngwèn zuìjìn de dìtiě zhàn zěnme zǒu?',
  },
  {
    id: 'bargain',
    label: '🛍️ Bargaining',
    category: 'Shopping',
    en: 'Can you give me a better price? I will pay cash.',
    zh: '能便宜点吗？我付现金。',
    pinyin: 'Néng piányí diǎn ma? Wǒ fù xiànjīn.',
  },
  {
    id: 'hotel',
    label: '🏨 Hotel Check-in',
    category: 'Hotel',
    en: 'I have a reservation. My name is on the booking.',
    zh: '我有预订，我的名字在预订单上。',
    pinyin: 'Wǒ yǒu yùdìng, wǒ de míngzi zài yùdìng dān shàng.',
  },
  {
    id: 'emergency',
    label: '🆘 Emergency',
    category: 'Emergency',
    en: 'Please call an ambulance. This is an emergency.',
    zh: '请叫救护车，这是紧急情况。',
    pinyin: 'Qǐng jiào jiùhùchē, zhè shì jǐnjí qíngkuàng.',
  },
]

export const QUICK_TRANSLATIONS = {
  'hello': { zh: '你好', pinyin: 'Nǐ hǎo' },
  'thank you': { zh: '谢谢', pinyin: 'Xièxiè' },
  'sorry': { zh: '对不起', pinyin: 'Duìbuqǐ' },
  'help': { zh: '帮助', pinyin: 'Bāngzhù' },
  'water': { zh: '水', pinyin: 'Shuǐ' },
  'food': { zh: '食物', pinyin: 'Shíwù' },
  'bathroom': { zh: '洗手间', pinyin: 'Xǐshǒujiān' },
  'hospital': { zh: '医院', pinyin: 'Yīyuàn' },
  'taxi': { zh: '出租车', pinyin: 'Chūzūchē' },
  'hotel': { zh: '酒店', pinyin: 'Jiǔdiàn' },
  'price': { zh: '价格', pinyin: 'Jiàgé' },
  'cheap': { zh: '便宜', pinyin: 'Piányí' },
}

export const FLASHCARDS = [
  {
    id: 'canteen',
    category: 'Canteen',
    emoji: '🍱',
    front: 'Ordering at the canteen',
    back_zh: '打包带走',
    back_pinyin: 'Dǎbāo dài zǒu',
    tip: '💡 "Dǎbāo" means takeaway. Hold up fingers for quantity — most staff understand.',
  },
  {
    id: 'taxi',
    category: 'Taxi / Didi',
    emoji: '🚕',
    front: 'Tell the driver your stop',
    back_zh: '在这里停一下',
    back_pinyin: 'Zài zhèlǐ tíng yīxià',
    tip: '💡 Say it firmly. Drivers respond to confident tone. Show maps if unsure.',
  },
  {
    id: 'admin',
    category: 'Registration',
    emoji: '🏛️',
    front: 'At the registration office',
    back_zh: '我需要办理登记手续',
    back_pinyin: 'Wǒ xūyào bànlǐ dēngjì shǒuxù',
    tip: '💡 Bring your passport and university ID. Always carry photocopies.',
  },
  {
    id: 'hospital',
    category: 'Health',
    emoji: '🏥',
    front: 'I need to see a doctor',
    back_zh: '我需要看医生',
    back_pinyin: 'Wǒ xūyào kàn yīshēng',
    tip: '💡 International clinics (国际诊所 Guójì zhěnsuǒ) have English-speaking staff.',
  },
]

/* Scenarios shown on the landing page — pulled from the same phrase set the
   app actually uses, so marketing copy and product behaviour never diverge. */
export const CONTEXT_SCENARIOS = [
  {
    id: 'noodles',
    label: 'At the canteen counter',
    en: 'I would like a bowl of beef noodle soup, not too spicy please.',
    zh: '我想要一碗牛肉面，请不要太辣。',
    pinyin: 'Wǒ xiǎng yào yī wǎn niúròu miàn, qǐng bú yào tài là.',
  },
  {
    id: 'directions',
    label: 'In the subway station',
    en: 'Excuse me, how do I get to the nearest subway station?',
    zh: '不好意思，请问最近的地铁站怎么走？',
    pinyin: 'Bù hǎoyìsi, qǐngwèn zuìjìn de dìtiě zhàn zěnme zǒu?',
  },
  {
    id: 'didi',
    label: 'Getting into a Didi',
    en: 'Please take me to this address. I am in a hurry.',
    zh: '请送我去这个地址，我有点着急。',
    pinyin: 'Qǐng sòng wǒ qù zhège dìzhǐ, wǒ yǒudiǎn zhāojí.',
  },
  {
    id: 'emergency',
    label: 'At the campus clinic',
    en: 'Please call an ambulance. This is an emergency.',
    zh: '请叫救护车，这是紧急情况。',
    pinyin: 'Qǐng jiào jiùhùchē, zhè shì jǐnjí qíngkuàng.',
  },
]

/* Features that ship in this build. Anything else belongs in UPCOMING. */
export const SHIPPED_FEATURES = [
  {
    id: 'voice',
    title: 'Real microphone capture',
    desc: 'Tap once to record, tap again to stop. MediaRecorder captures actual audio and releases the microphone immediately. Recognition uses your configured speech endpoint, or the browser recognizer where it exists — never a simulated transcript.',
    icon: 'mic',
  },
  {
    id: 'text',
    title: 'Text translation',
    desc: 'Type a sentence in English or Chinese, press Enter, and get characters plus pinyin back.',
    icon: 'type',
  },
  {
    id: 'pinyin',
    title: 'Pinyin with tone marks',
    desc: 'Every result is shown with tone-marked pinyin. Tap a syllable to hear it read on its own.',
    icon: 'languages',
  },
  {
    id: 'audio',
    title: 'Native audio playback',
    desc: 'Play any phrase out loud at a study speed (0.6×) or a natural one (1.4×) — useful when you need a shopkeeper to hear it.',
    icon: 'volume',
  },
  {
    id: 'merchant',
    title: 'Merchant View',
    desc: 'One tap flips your phone into a full-screen, high-contrast phrase designed to be read across a counter.',
    icon: 'maximize',
  },
  {
    id: 'history',
    title: 'History & starred phrases',
    desc: 'Everything you translate is searchable, star-able and deletable — stored in your browser, never on a server.',
    icon: 'history',
  },
  {
    id: 'learn',
    title: 'Learn mode',
    desc: 'Scenario flashcards with real street tips, plus saved phrases you can review whenever you have a spare minute.',
    icon: 'book',
  },
]

export const UPCOMING = [
  'Live neural translation API (this build matches an offline phrase set unless an endpoint is configured)',
  'Two-way conversation mode',
  'Pronunciation scoring from your microphone',
  'Sync across devices',
]

export const FAQS = [
  {
    q: 'Does YupBuddy work behind the Great Firewall?',
    a: 'The interface, fonts and offline phrase set are bundled with the page, so the app itself works without a VPN. Saved phrases and history stay in your browser. If you configure speech, translation or audio endpoints, pick providers reachable from your own network — mainland China needs regionally accessible services; see docs/PROVIDERS.md.',
  },
  {
    q: 'Is the translation real, or a demo?',
    a: 'Voice capture with MediaRecorder, pinyin, audio playback, Merchant View and history are all real and run in your browser. Recognition uses a speech endpoint you configure, or the browser’s own recognizer where available; if neither exists, the app says transcription is not configured instead of inventing text. Translation matches an offline phrase set unless you configure an endpoint — the app shows which provider is active.',
  },
  {
    q: 'What is Merchant View and when should I use it?',
    a: 'Merchant View fills the whole screen with the Chinese phrase in very large, high-contrast type — sized to be read across a noisy counter, through a taxi partition, or from a few metres away. It also tries to keep the screen awake while it is open. Use it when handing someone your phone is faster than repeating yourself.',
  },
  {
    q: 'Where is my data stored?',
    a: 'History, starred phrases and settings live in localStorage on this device — there is no account, server-side storage or sync. Recorded audio stays in memory for one request; if you configure a speech endpoint it is uploaded there directly, and object URLs are revoked afterwards. No API keys are stored in the browser.',
  },
  {
    q: 'Do I need to install anything?',
    a: 'No. Open the translator in a modern browser over HTTPS or localhost and start speaking or typing. Browser speech recognition is not available everywhere (it is often unreachable in mainland China); in that case, configure a speech endpoint on your own backend. No demo transcript is ever substituted for a real one.',
  },
  {
    q: 'Which languages are supported?',
    a: 'English ⇄ Simplified Mandarin, with tone-marked pinyin on every result. Additional languages are on the roadmap after the Mandarin experience is solid.',
  },
]
