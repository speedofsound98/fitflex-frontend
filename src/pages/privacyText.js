// privacyText.js — the words of /privacy and /he/privacy. Every line describes what the site really does: when a
// feature starts storing or sending something new, change both languages here and move UPDATED.
//   section = { title, body?: [paragraphs], list?: [items] }
export const UPDATED = '2026-12-30';

export const PRIVACY = {
  en: {
    title: 'Privacy policy',
    intro: 'What FitFlex knows about you, why, who else sees it, and how to have it deleted.',
    updated: 'Last updated',
    sections: [
      { title: 'Who runs FitFlex', body: ['FitFlex is run by Nadav Hardof, who is responsible for the personal data on this site.'] },
      { title: 'What we keep', list: [
        'Your account: name, email and password. The password is stored only in scrambled (hashed) form. Your phone number, a short bio and the kinds of training you like, if you add them.',
        'What you do here: bookings, credits, messages, groups and events you join, and studios and people you follow.',
        'Training: runs, routes, plans and personal bests. An imported run can include GPS points, heart rate and other readings from your watch.',
        'Nutrition: the food and water you log, and body details if you fill them in to get targets.',
        'Garmin: if you connect an account, the key that lets us fetch your activities, stored encrypted, and the data it brings.',
        'Studios: the details, photos, schedule and articles a studio adds to its page.',
      ] },
      { title: 'What we use it for', body: ['To run the features you use: booking classes, showing your training, sending messages and reminders, and keeping accounts safe. We don\'t sell your data, show ads or use tracking tools.'] },
      { title: 'Who can see it', list: [
        'A studio you book with sees your name, email, and phone number if you added one.',
        'Your runs are private unless you choose to share them. People you run or share a plan with see what the invitation says they will.',
        'Groups you join, and what you post there, can be seen by other people. So can the parts of your profile you make public.',
        'If you post a lap time to the race board on the home page, it shows your first name and the first letter of your last name.',
        'Studio pages and blog articles are public.',
      ] },
      { title: 'Services we rely on', body: ['These companies handle some data so the site can work. They may store it outside your country.'], list: [
        'Vercel and Render host the site and its server. Our database is kept by a hosting provider too.',
        'Resend sends our emails. Twilio sends WhatsApp messages from studios, when that is switched on.',
        'Cloudinary stores the photos studios upload.',
        'Stripe handles payment if you buy credits. We never see or keep your card number.',
        'MapTiler and OpenStreetMap services draw maps and plan routes. They get the map area or route points, never your name.',
        'Google Fonts supplies the site\'s lettering, so Google receives your IP address when a page loads.',
      ] },
      { title: 'Location', body: ['We use your device\'s location only when your browser allows it, to centre the route map near you.'] },
      { title: 'Cookies and browser storage', body: ['We use one cookie to keep you signed in, for up to 7 days. Your browser also remembers your sign-in, language and light or dark mode. There are no advertising or tracking cookies.'] },
      { title: 'How long we keep it', body: ['We keep your data while you have an account. You can delete runs, plans and food entries yourself at any time.'] },
      { title: 'Your choices', body: ['You can ask for a copy of your data, ask us to correct it, or ask us to delete your account and what is in it. Write to us from the email address on your account. You can turn off reminder emails in Settings. You can also complain to the data protection authority where you live.'] },
      { title: 'Changes', body: ['When this policy changes, we update this page and the date at the top.'] },
    ],
    contact: 'Questions or requests',
    contactBody: 'Write to',
  },
  he: {
    title: 'מדיניות פרטיות',
    intro: 'מה FitFlex יודעת עליכם, למה, מי עוד רואה את זה ואיך מוחקים.',
    updated: 'עודכן לאחרונה',
    sections: [
      { title: 'מי מפעיל את FitFlex', body: ['FitFlex מופעלת על ידי Nadav Hardof, האחראי למידע האישי באתר.'] },
      { title: 'מה אנחנו שומרים', list: [
        'החשבון: שם, אימייל וסיסמה. הסיסמה נשמרת רק בצורה מוצפנת. גם מספר טלפון, כמה מילים עליכם וסוגי האימון שאתם אוהבים, אם הוספתם.',
        'הפעילות באתר: הזמנות, קרדיטים, הודעות, קבוצות ואירועים שהצטרפתם אליהם, וסטודיואים ואנשים שאתם עוקבים אחריהם.',
        'אימונים: ריצות, מסלולים, תוכניות ושיאים אישיים. ריצה מיובאת יכולה לכלול נקודות GPS, דופק ונתונים נוספים מהשעון.',
        'תזונה: האוכל והמים שאתם רושמים, ונתוני גוף אם מילאתם אותם כדי לקבל יעדים.',
        'Garmin: אם חיברתם חשבון, המפתח שמאפשר לנו להביא את הפעילויות, שנשמר מוצפן, והנתונים שמגיעים דרכו.',
        'סטודיואים: הפרטים, התמונות, מערכת השעות והמאמרים שהסטודיו מוסיף לעמוד שלו.',
      ] },
      { title: 'למה אנחנו משתמשים במידע', body: ['כדי להפעיל את מה שאתם משתמשים בו: הזמנת שיעורים, הצגת האימונים, שליחת הודעות ותזכורות ושמירה על החשבונות. אנחנו לא מוכרים מידע, לא מציגים פרסומות ולא משתמשים בכלי מעקב.'] },
      { title: 'מי יכול לראות', list: [
        'סטודיו שהזמנתם אצלו רואה את השם, האימייל ומספר הטלפון, אם הוספתם.',
        'הריצות שלכם פרטיות, אלא אם בחרתם לשתף. מי שרץ איתכם או שותף לתוכנית רואה את מה שכתוב בהזמנה.',
        'קבוצות שהצטרפתם אליהן ומה שאתם כותבים בהן גלויים לאנשים אחרים. כך גם החלקים בפרופיל שבחרתם להציג.',
        'אם שלחתם זמן הקפה ללוח המרוץ בעמוד הבית, יופיעו בו השם הפרטי והאות הראשונה של שם המשפחה.',
        'עמודי סטודיו ומאמרים בבלוג פתוחים לכולם.',
      ] },
      { title: 'שירותים שאנחנו נעזרים בהם', body: ['החברות האלה מטפלות בחלק מהמידע כדי שהאתר יעבוד. ייתכן שהן שומרות אותו מחוץ למדינה שלכם.'], list: [
        'Vercel ו־Render מארחות את האתר ואת השרת. גם מסד הנתונים נמצא אצל ספק אחסון.',
        'Resend שולחת את האימיילים שלנו. Twilio שולחת הודעות וואטסאפ מסטודיואים, כשהאפשרות פעילה.',
        'Cloudinary שומרת את התמונות שסטודיואים מעלים.',
        'Stripe מטפלת בתשלום אם אתם קונים קרדיטים. אנחנו לא רואים ולא שומרים את מספר הכרטיס.',
        'MapTiler ושירותי OpenStreetMap מציגים מפות ומתכננים מסלולים. הם מקבלים את אזור המפה או את נקודות המסלול, אף פעם לא את השם שלכם.',
        'Google Fonts מספקת את הגופנים באתר, ולכן Google מקבלת את כתובת ה־IP שלכם כשעמוד נטען.',
      ] },
      { title: 'מיקום', body: ['אנחנו משתמשים במיקום של המכשיר רק אם אישרתם בדפדפן, כדי לפתוח את מפת המסלולים באזור שלכם.'] },
      { title: 'עוגיות ואחסון בדפדפן', body: ['עוגייה אחת שומרת אתכם מחוברים, עד 7 ימים. הדפדפן זוכר גם את ההתחברות, את השפה ואת המצב הבהיר או הכהה. אין עוגיות פרסום או מעקב.'] },
      { title: 'כמה זמן המידע נשמר', body: ['המידע נשמר כל עוד יש לכם חשבון. ריצות, תוכניות ורישומי אוכל אפשר למחוק לבד בכל רגע.'] },
      { title: 'מה אפשר לבקש', body: ['אפשר לבקש עותק של המידע, לבקש לתקן אותו, או לבקש למחוק את החשבון ואת מה שיש בו. כתבו לנו מכתובת האימייל של החשבון. תזכורות באימייל אפשר לכבות בהגדרות. אפשר גם להתלונן ברשות להגנת הפרטיות במקום שבו אתם גרים.'] },
      { title: 'שינויים', body: ['כשהמדיניות משתנה, אנחנו מעדכנים את העמוד הזה ואת התאריך שבראשו.'] },
    ],
    contact: 'שאלות ובקשות',
    contactBody: 'כתבו לנו אל',
  },
};
