# Writing FitFlex in Hebrew

The Hebrew site should read as if it was written in Israel, not translated. The English file
tells you what a string has to say, not how. Write what an Israeli copywriter would put on that
screen, then check it still says the same thing.

`src/locales/locales.test.js` enforces the mechanical rules and the banned phrasings below. It
cannot judge whether a sentence sounds natural, so every new or changed string also goes through
the review in "Process".

## Who we talk to

- **Plural, all the way.** Verbs and pronouns: "הזינו את האימייל שלכם", "מצאו סטודיו לידכם",
  "יש לכם 3 קרדיטים". Never singular pronouns (שלך, לך, אותך, איתך, עליך) and never singular
  commands (לחץ, הזן, בחר). Plural is how Israeli sites stay gender-neutral.
- **No slashes for gender** (חבר/ה, מחובר/ת, את/ה). Rephrase: plural ("חברי הקבוצה"), a noun
  that doesn't change ("מתאמנים", "משתתפים"), or a verbal noun ("הרשמה כמתאמנים").
- **When we greet someone by name**, plural sounds wrong ("היי דנה, טוב שחזרתם"). Use a phrase with
  no person in it: "היי {{name}}, טוב לראות שוב".
- **When there's no neutral form for one person**, use the plural ("מהעוקבים שלכם", "מגיעים") or the
  masculine as the generic for a counted noun ("חבר אחד"). The home page quiz says "אתם" with plural
  titles ("רצי כבישים", "שומרי איזון").
- **Empty states** start with "עוד אין…". **Progress** is plural: "שומרים…", "טוענים…".
- **Casual, warm, short.** Like a friend at the studio desk, not a bank. "משהו השתבש" not
  "אירעה שגיאה"; "כדי" not "על מנת"; "לא" not "אינו/אינה"; no "אנא", "הינו", "נא".

## Shapes of strings

| Where | Shape | Example |
|---|---|---|
| Button, tab, menu item | Verbal noun, or a short plural command for a strong call to action | "שמירה", "הזמנת שיעור", "בואו נתחיל" |
| Call to action on the home page and 3D world | Infinitive is fine there, kept the same across those pages | "למצוא שיעור", "להתחיל הקפה על זמן" |
| Heading | Noun phrase, not a command | "השיעורים הקרובים", "הגדרות חשבון" |
| Hint, empty state, help | Plural imperative, one idea per sentence | "עוד אין ריצות. תעדו את הראשונה." |
| Confirmation (after an action) | Passive or past, short | "נשמר", "ההזמנה בוטלה. הקרדיטים חזרו אליכם." |
| Question in a dialog | Plain question, no "האם" | "למחוק את הקבוצה?" |
| Error | What happened plus what to do | "לא הצלחנו לשמור. נסו שוב." |

Big poster titles (Anton/Karantina) can be punchier and shorter than the English: "מצאו את
החבורה שלכם" beats a literal "Find your pack".

## Don't translate English idioms word for word

Write the Hebrew way of saying the idea. Some that went wrong before:

| English | Wrong (literal) | Right |
|---|---|---|
| What kind of mover are you? | איזה סוג של תנועה את/ה? | מה סגנון התנועה שלכם? |
| works at every studio | עובד בכל סטודיו | תקף בכל הסטודיואים |
| opens on your kinds | נפתח עליהם | מוצג מסונן לפיהם |
| all time (stats) | מאז ומעולם | כל הזמנים |
| splits | פיצולים | ספליטים |
| loops (running) | לולאות | מסלולים מעגליים |
| from your door | מהדלת | מהבית |
| timed lap | הקפה מתוזמנת | הקפה על זמן |
| directory | מדריך | אינדקס |
| Say hello | אפשר להתחיל בשלום | כתבו שלום! |
| Do you want to…? | האם ברצונך…? | ל…? |
| Please enter… | אנא הזן… | הזינו… |
| An error occurred | אירעה שגיאה | משהו השתבש |
| in order to | על מנת | כדי |

## Words

credit קרדיט (pl. קרדיטים, short קרד׳) · studio סטודיו (pl. סטודיואים) · class שיעור ·
appointment תור · book להזמין / הזמנה · member מתאמן, in groups חבר בקבוצה (plural forms) ·
group קבוצה · event אירוע · run ריצה · route מסלול · pace קצב · splits ספליטים · PR שיא
אישי · dashboard לוח בקרה (the member's own area on the home page: האזור האישי) · follow מעקב / במעקב / מעקב בחזרה · verified מאומת · settings הגדרות · sign up הרשמה · log in
התחברות · log out התנתקות · kinds of mover סגנונות תנועה · km ק"מ · min דק׳ · Garmin,
Strava, Waze, HIIT, FitFlex stay in Latin.

Numbers: `_one` may say the number in words ("ריצה אחת"); `_two` uses the dual where Hebrew has
one (יומיים, שבועיים, חודשיים, שנתיים, פעמיים, שעתיים). Keep every `{{placeholder}}`.

## Process for a new or changed string

1. Look at where it shows (grep the key in `src`). Write the Hebrew for that spot.
2. Back-translate your Hebrew to English literally. If it sounds like a different sentence, or
   like a robot, rewrite.
3. Read it aloud. Would you say it to a friend? If not, rewrite.
4. `npx vitest run src/locales` must pass.
5. Product names and Garmin's English menu names ("Export Original") stay as they are; if a line
   quotes them, add its key to `QUOTES_ENGLISH_UI` in `hebrewStyle.js`.
6. In the pull request, list the changed Hebrew strings with their English, so a Hebrew reader can
   skim them in one go.
