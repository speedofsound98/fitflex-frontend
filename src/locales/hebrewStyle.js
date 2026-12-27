// Style rules from src/locales/HEBREW.md. Each rule: a pattern that marks a literal or off-voice
// translation, and what to write instead. A failure lists the keys to rewrite.
export const NOT_HE = '(?![\\u05D0-\\u05EA])';
export const START = '(?:^|[^\\u05D0-\\u05EA])';
export const STYLE_RULES = [
  { name: 'singular "you" pronoun (write plural: שלכם, לכם, אתכם, איתכם, עליכם)',
    re: new RegExp(`${START}(שלך|לך|אותך|איתך|עליך|אלייך|אליך|ממך|בשבילך|עלייך|אחריך|אחרייך|לידך)${NOT_HE}`) },
  { name: 'singular command (write plural: הזינו, בחרו, לחצו…)',
    re: new RegExp(`${START}(הזן|הזיני|בחר|בחרי|לחץ|לחצי|הכנס|הכניסי|נסה|נסי|הוסף|הוסיפי|שמור|שמרי|מצא|מצאי|התחבר|התחברי|היכנס|הירשם|צור|ערוך|מחק|שלח)${NOT_HE}`) },
  { name: 'gender slash (rephrase in plural or a neutral noun)', re: /[א-ת]\/[א-ת]/ },
  { name: 'stiff register: אנא / נא / הינו / על מנת / אינו', re: new RegExp(`${START}(אנא|נא|הינו|הינה|הינם|על מנת|אינו|אינה|אינם|ברצונך|ברצונכם)${NOT_HE}`) },
  { name: 'question starting with "האם" (just ask: "למחוק?")', re: /(^|[.!?]\s*)האם\s/ },
  { name: '"אירעה/התרחשה שגיאה" (write: משהו השתבש)', re: /(אירעה|התרחשה) שגיאה/ },
  { name: 'known literal translations (see the table in HEBREW.md)', re: /מאז ומעולם|פיצולים|לולאות|מהדלת|מתוזמנת|סוג של תנועה|עובדת? בכל|נפתחת? עליהם/ },
];

// Latin words allowed inside a Hebrew sentence: names, file types, units.
export const LATIN_WORDS_OK = /^(FitFlex|Garmin|Strava|Stripe|Waze|Google|Maps|HIIT|GPX|FIT|TCX|CSV|Excel|xlsx|API|PR|GPS|km|mi|min|bpm|spm|kcal|AM|PM|Connect|Instagram|Facebook|WhatsApp|TikTok|YouTube|Apple|Health|Android|iPhone|Wi|Fi|ZIP|URL|PDF|MB|USB|Mac|Finder|OpenMTP|Esc|WASD|Shift|Enter)$/i;

// Lines that quote Garmin's own English menu names, which users must find on Garmin's site.
export const QUOTES_ENGLISH_UI = new Set([
  'running.garmin.exportHint', 'running.garmin.keyStep2', 'running.garmin.dropHint',
  'running.garmin.help.all2', 'running.garmin.help.one2', 'running.garmin.help.note',
  'running.garmin.help.watch1', 'running.garmin.help.watch2', 'running.garmin.help.watch3',
]);
