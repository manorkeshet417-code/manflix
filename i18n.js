/* MANFLIX – English / Hebrew language switch.
   English is the source text; HE maps it to Hebrew. Static HTML is translated by walking
   text nodes and a few attributes; elements with data-i18n="key" swap their whole innerHTML;
   anything inside [data-noi18n] is left alone (dynamic content is translated with I18N.t). */
(function () {
  "use strict";
  const KEY = "manflix-lang";

  const HE = {
    // ---------- landing / auth ----------
    "Sign In": "כניסה",
    "Movies, videos and live streams from Man Studio.": "סרטים, סרטונים ושידורים חיים של Man Studio.",
    "Everything in one place. Watch anywhere, anytime.": "כל התוכן במקום אחד. צפו בכל מקום, בכל זמן.",
    "Ready to watch? Create your membership – it takes less than a minute.": "מוכנים לצפות? הצטרפו למנוי – זה לוקח פחות מדקה.",
    "Get Started ›": "הצטרפו עכשיו ›",
    "Create your account": "יצירת מנוי",
    "Username": "שם משתמש",
    "Email": "אימייל",
    "Password (at least 6 characters)": "סיסמה (6 תווים לפחות)",
    "Show password": "הצגת הסיסמה",
    "Hide password": "הסתרת הסיסמה",
    terms_agree: 'קראתי ואני מסכים/ה <a href="#" data-open="terms">לתנאי השימוש</a> ול<a href="#" data-open="privacy">מדיניות הפרטיות</a> של MANFLIX',
    "Sign Up & Watch": "הרשמה וצפייה",
    "Already a member?": "כבר יש לך מנוי?",
    "Sign in": "התחבר/י",
    "Username or email": "שם משתמש או אימייל",
    "Password": "סיסמה",
    "New to MANFLIX?": "חדש/ה ב-MANFLIX?",
    "Sign up now": "הירשמו עכשיו",
    "Almost there ✉️": "כמעט סיימנו ✉️",
    "We sent you a confirmation email. Click the link in it, then come back here to sign in.": "שלחנו לך מייל אימות. לחצ/י על הקישור במייל ואז חזור/י לכאן להתחבר.",
    "Go to Sign In": "לכניסה",
    "Terms of Use": "תנאי שימוש",
    "Privacy Policy": "מדיניות פרטיות",
    "📲 Get the app": "📲 להורדת האפליקציה",
    "We couldn't reach the server. Check your internet connection and refresh the page.": "לא הצלחנו להתחבר לשרת. בדקו את חיבור האינטרנט ורעננו את הדף.",
    "Username must be at least 2 characters": "שם המשתמש חייב להכיל לפחות 2 תווים",
    "Please enter a valid email address": "כתובת אימייל לא תקינה",
    "Password must be at least 6 characters": "הסיסמה חייבת להכיל לפחות 6 תווים",
    "You must accept the Terms of Use and Privacy Policy to sign up": "יש לאשר את תנאי השימוש ומדיניות הפרטיות כדי להירשם",
    "That username is taken or reserved – please choose another": "שם המשתמש הזה תפוס או שמור – בחרו שם אחר",
    "This email is already registered. Try signing in.": "האימייל הזה כבר רשום. נסו להתחבר.",
    "Please enter your username/email and password": "יש למלא שם משתמש/אימייל וסיסמה",
    "Incorrect username/email or password": "שם משתמש/אימייל או סיסמה שגויים",
    "Please confirm your email before signing in – check your inbox": "צריך לאמת את האימייל לפני הכניסה – בדקו את תיבת הדואר",
    "We couldn't send the confirmation email (email limit reached). Please try again later.": "השרת לא הצליח לשלוח מייל אימות (מגבלת מיילים). נסו שוב מאוחר יותר.",
    "Too many attempts. Please try again in a minute.": "יותר מדי ניסיונות. נסו שוב בעוד דקה.",
    "That username is taken or not allowed": "שם המשתמש תפוס או לא תקין",
    "Password is too weak – try a longer one": "הסיסמה חלשה מדי – נסו סיסמה ארוכה יותר",
    "Something went wrong, please try again": "משהו השתבש, נסו שוב",

    // ---------- browse ----------
    "Home": "בית",
    "Movies": "סרטים",
    "Videos": "סרטונים",
    "Live": "שידורים חיים",
    "My List": "הרשימה שלי",
    "Search": "חיפוש",
    "Titles, categories...": "כותרים, קטגוריות...",
    "⚙ Admin": "⚙ ניהול",
    "📲 Get the MANFLIX app": "📲 האפליקציה של MANFLIX",
    "Sign out of MANFLIX": "התנתקות מ-MANFLIX",
    "Movie": "סרט",
    "Video": "סרטון",
    "Live stream": "שידור חי",
    "Coming {date}": "יוצא ב-{date}",
    "Coming soon to MANFLIX": "בקרוב ב-MANFLIX",
    "✓ Saved to My List": "✓ נשמר ברשימה שלי",
    "🔔 Remind Me": "🔔 הזכירו לי",
    "Watch Live": "צפייה בשידור",
    "Play": "הפעלה",
    "Couldn't load content": "שגיאה בטעינת התוכן",
    "👑 MANFLIX Admin": "👑 מנהל/ת MANFLIX",
    "Active member": "מנוי/ה פעיל/ה",
    'No results for "{q}"': 'לא נמצאו תוצאות ל"{q}"',
    "Your list is empty": "הרשימה שלך ריקה",
    "Tap ＋ on any title to add it here.": "לחצו על ＋ בכל כותר כדי להוסיף אותו לכאן.",
    "Nothing here yet": "עוד אין כאן תוכן",
    "Click ⚙ Admin to upload your first movie, video or live stream.": "לחצו על ⚙ ניהול כדי להעלות את הסרט, הסרטון או השידור הראשון.",
    "Man Studio is preparing new content – check back soon!": "Man Studio מכינים תוכן חדש – חזרו בקרוב!",
    "Search results": "תוצאות חיפוש",
    "🔴 Live Now": "🔴 משודר עכשיו",
    "⏳ Coming Soon to MANFLIX": "⏳ בקרוב ב-MANFLIX",
    "Top 10 on MANFLIX Today": "10 המובילים ב-MANFLIX היום",
    "New on MANFLIX": "חדש ב-MANFLIX",
    "Past Streams": "שידורים קודמים",
    "Welcome to MANFLIX": "ברוכים הבאים ל-MANFLIX",
    "The home of every Man Studio movie, video and live stream.": "הבית של כל הסרטים, הסרטונים והשידורים החיים של Man Studio.",
    "ⓘ More Info": "ⓘ מידע נוסף",
    "Previous": "הקודם",
    "Next": "הבא",
    "Remove from My List": "הסרה מהרשימה שלי",
    "Add to My List": "הוספה לרשימה שלי",
    "New": "חדש",
    "No description.": "אין תיאור.",
    "Type": "סוג",
    "Category": "קטגוריה",
    "Produced by": "הפקה",
    "Views": "צפיות",
    "Couldn't update your list": "לא הצלחנו לעדכן את הרשימה",
    "Removed from My List": "הוסר מהרשימה שלי",
    "🔔 Saved! You'll find it in My List when it's out": "🔔 נשמר! תמצאו אותו ב'הרשימה שלי' כשייצא",
    "Added to My List": "נוסף לרשימה שלי",
    "⏳ {when} – not available to watch yet": "⏳ {when} – עדיין לא ניתן לצפות",
    "Loading...": "טוען...",
    "Couldn't load the video.": "לא ניתן לטעון את הווידאו.",
    "The stream hasn't started yet – check back soon!": "השידור עוד לא התחיל – חזרו בקרוב!",
    "This title doesn't have a video yet.": "לכותר הזה עוד אין וידאו.",
    "← Back": "→ חזרה",
    "▶ Not loading? Open on YouTube": "▶ לא נטען? פתחו ב-YouTube",
    "Close": "סגירה",
    "👑 Welcome, {name} – admin mode on": "👑 ברוך הבא, {name} – מצב מנהל פעיל",
    "Loading error": "שגיאה בטעינה",

    // categories (stored in English, shown translated)
    "General": "כללי", "Action": "אקשן", "Comedy": "קומדיה", "Drama": "דרמה", "Vlogs": "ולוגים",
    "Music": "מוזיקה", "Streams": "שידורים", "Games": "משחקים", "Events": "אירועים", "Thriller": "מתח",
    "Sci-Fi": "מדע בדיוני", "Adventure": "הרפתקאות", "Horror": "אימה", "Animation": "אנימציה",
    "Documentary": "דוקומנטרי", "Kids": "ילדים", "Sports": "ספורט", "Trailers": "טריילרים",

    // ---------- admin ----------
    "← Back to browsing": "→ חזרה לצפייה",
    "Upload new content": "העלאת תוכן חדש",
    "🎬 Movie": "🎬 סרט",
    "📹 Video": "📹 סרטון",
    "🔴 Live stream": "🔴 שידור חי",
    "Title": "כותרת",
    "e.g. Action, Comedy, Vlogs": "למשל: Action, Comedy, Vlogs",
    "Year": "שנה",
    "Duration": "משך",
    "1h 45m / 12 min": "1:45 שעות / 12 דק'",
    "Age rating": "דירוג גיל",
    "Description": "תיאור",
    "Poster / thumbnail": "תמונת פוסטר / תמונה ממוזערת",
    "Upload image": "העלאת תמונה",
    "Or image link": "או קישור לתמונה",
    legend_video: "וידאו",
    "Upload video file": "העלאת קובץ וידאו",
    "Or link (YouTube / Twitch / mp4 / m3u8)": "או קישור (YouTube / Twitch / mp4 / m3u8)",
    "Paste a YouTube link – title and poster fill in automatically": "הדביקו קישור מיוטיוב – הכותרת והתמונה יתמלאו לבד",
    "For a live stream, paste a YouTube Live, Twitch or HLS (m3u8) link. On the Supabase free plan video files are limited to 50MB – use a link for larger files.":
      "לשידור חי: הדביקו קישור לשידור ב-YouTube Live, Twitch או HLS (m3u8). בתוכנית החינמית של Supabase קובץ וידאו מוגבל ל-50MB – לקבצים גדולים השתמשו בקישור.",
    "⭐ Feature in the main banner": "⭐ להציג בבאנר הראשי",
    "🔴 On air now (LIVE)": "🔴 משודר עכשיו (LIVE)",
    "⏳ COMING SOON (not watchable yet)": "⏳ COMING SOON (בקרוב – עדיין לא ניתן לצפייה)",
    "Release date (optional)": "תאריך יציאה (לא חובה)",
    "YYYY-MM-DD, e.g. 2027-03-01": "שנה-חודש-יום, למשל 2027-03-01",
    "Release date must look like 2027-03-01": "תאריך היציאה צריך להיות בפורמט 2027-03-01",
    "Choose file": "בחירת קובץ",
    "No file chosen": "לא נבחר קובץ",
    "Publish": "פרסום",
    "Cancel edit": "ביטול עריכה",
    "All content": "כל התוכן",
    "Registered members": "מנויים רשומים",
    "Live streams": "שידורים חיים",
    "Total views": "סה״כ צפיות",
    "{n} views": "{n} צפיות",
    "· ⭐ Banner": "· ⭐ באנר",
    "· 📁 File": "· 📁 קובץ",
    "· 🔗 Link": "· 🔗 קישור",
    "· ⚠ No video": "· ⚠ אין וידאו",
    "⏹ End stream": "⏹ סיום שידור",
    "🔴 Go live": "🔴 התחלת שידור",
    "🚀 Release now": "🚀 שחרור לצפייה",
    "Unfeature": "הסרה מבאנר",
    "⭐ Feature": "⭐ לבאנר",
    "✏ Edit": "✏ עריכה",
    "🗑 Delete": "🗑 מחיקה",
    "No content uploaded yet.": "עדיין לא הועלה תוכן.",
    'Permanently delete "{title}"?': 'למחוק את "{title}" לצמיתות?',
    "This can't be undone.": "אי אפשר לבטל את הפעולה.",
    "Delete": "מחיקה",
    "Cancel": "ביטול",
    "Delete failed": "המחיקה נכשלה",
    "Deleted": "נמחק",
    "Update failed": "העדכון נכשל",
    "🔴 You're live!": "🔴 השידור באוויר!",
    "Stream ended": "השידור הסתיים",
    "⏳ Marked as COMING SOON": "⏳ סומן כ-COMING SOON",
    "🚀 Released!": "🚀 שוחרר לצפייה!",
    "Updated": "עודכן",
    "Edit: {title}": "עריכה: {title}",
    "Save changes": "שמירת שינויים",
    "Loading details from YouTube...": "טוען פרטים מיוטיוב...",
    "YouTube video": "סרטון YouTube",
    "Channel: {name} · ": "ערוץ: {name} · ",
    "Title and poster filled in automatically": "הכותרת והתמונה מולאו אוטומטית",
    "Couldn't read the details – the video may be private or block embedding": "לא הצלחנו לקרוא את הפרטים – ייתכן שהסרטון פרטי או שהטמעה חסומה בו",
    "Title is required": "חובה להזין כותרת",
    "The video file is over 50MB. Upload a smaller file or use a link.": "קובץ הווידאו גדול מ-50MB. העלו קובץ קטן יותר או השתמשו בקישור.",
    "That video link isn't valid": "קישור הווידאו לא תקין",
    "That image link isn't valid": "קישור התמונה לא תקין",
    "Uploading video... {p}%": "מעלה וידאו... {p}%",
    "Changes saved ✓": "השינויים נשמרו ✓",
    "Published on MANFLIX ✓": "פורסם ב-MANFLIX ✓",
    "Save failed: ": "השמירה נכשלה: ",

    // ---------- trailers ----------
    "Trailer": "טריילר",
    "Teaser": "טיזר",
    "🎞 Trailers & Teasers": "🎞 טריילרים וטיזרים",
    "The trailer file is over 50MB. Upload a smaller file or use a link.": "קובץ הטריילר גדול מ-50MB. העלו קובץ קטן יותר או השתמשו בקישור.",
    "That trailer link isn't valid": "קישור הטריילר לא תקין",
    "Uploading trailer... {p}%": "מעלה טריילר... {p}%",

    // ---------- spin-offs, clips, new & hot ----------
    "The countdown to": "הספירה לאחור לשנת",
    "Happy New Year from Man Studio!": "שנה אזרחית טובה מ-Man Studio!",
    "Until midnight, {zone}": "עד חצות, {zone}",
    "🌍 Midnight around the world": "🌍 חצות ברחבי העולם",
    "▶ Play": "▶ הפעלה",
    "▶ Watch our 2026 film": "▶ לצפייה בסרט שלנו על 2026",
    "🎬 At midnight, our 2026 film opens right here": "🎬 בחצות נפתח כאן הסרט שלנו על 2026",
    "💌 Send a greeting to everyone who is here now": "💌 שלחו ברכה לכל מי שנמצא כאן עכשיו",
    "Greeting": "ברכה",
    "Country": "מדינה",
    "Without a country": "בלי מדינה",
    "Send 🚀": "שליחה 🚀",
    "{wish} from {country}!": "{wish} מ{country}!",
    "🎆 Happy New Year": "🎆 שנה אזרחית טובה",
    "🎉 Hello 2027": "🎉 שלום 2027",
    "✨ Good luck in 2027": "✨ בהצלחה ב-2027",
    "🥳 Let's celebrate": "🥳 חוגגים",
    "❤️ Love to everyone": "❤️ אהבה לכולם",
    "👋 Goodbye 2026": "👋 להתראות 2026",
    "One moment, your last greeting is still flying": "רגע, הברכה הקודמת עוד באוויר",
    "Couldn't send the greeting. Try again in a moment.": "הברכה לא נשלחה. נסו שוב עוד רגע.",
    "✨ Tap the sky to launch fireworks": "✨ לחצו על השמיים כדי לשגר זיקוקים",
    "Auckland": "אוקלנד", "Tokyo": "טוקיו", "New Delhi": "ניו דלהי", "Jerusalem": "ירושלים", "London": "לונדון", "New York": "ניו יורק", "Los Angeles": "לוס אנג'לס",
    "🎆 Happy New Year from Man Studio!": "🎆 שנה אזרחית טובה מ-Man Studio!",
    "Play {name}": "הפעלת {name}",
    "New & Hot": "חדש וחם",
    "🎞 Trailers & teasers (optional)": "🎞 טריילרים וטיזרים (לא חובה)",
    "Up to 2 trailers and 3 teasers. Each one can be a link or a file. Viewers can watch them even while the title is COMING SOON.": "עד 2 טריילרים ו-3 טיזרים. כל אחד יכול להיות קישור או קובץ. אפשר לצפות בהם גם כשהכותר עדיין COMING SOON.",
    "🔀 Spin-off (optional)": "🔀 ספין-אוף (לא חובה)",
    "Spin-off of": "ספין-אוף של",
    "Spin-off of {title}": "ספין-אוף של {title}",
    "Not a spin-off": "לא ספין-אוף",
    "Pick the movie or series this title grew out of. Both pages will link to each other, and they get a shared \"Universe\" row.": "בחרו את הסרט או הסדרה שממנו הכותר הזה יצא. שני הדפים יקושרו אחד לשני, ותהיה להם שורת \"עולם\" משותפת.",
    "More details (optional)": "עוד פרטים (לא חובה)",
    "Cast & creators": "שחקנים ויוצרים",
    "Cast & creators:": "שחקנים ויוצרים:",
    "Names, separated by commas": "שמות, מופרדים בפסיקים",
    "Everyone who opens the page sees these names. Add only people who agreed; stage names are best.": "כל מי שפותח את הדף רואה את השמות. הוסיפו רק אנשים שהסכימו, ועדיף שמות במה.",
    "Intro starts at": "הפתיח מתחיל ב-",
    "Intro ends at": "הפתיח נגמר ב-",
    "Shows a \"Skip Intro\" button during these seconds.": "בשניות האלה יופיע כפתור \"דילוג על הפתיח\".",
    "Skip Intro ⏭": "דילוג על הפתיח ⏭",
    "The intro times must look like 0:10 and 0:45, and the end must come after the start": "זמני הפתיח צריכים להיראות כמו 0:10 ו-0:45, והסוף חייב להיות אחרי ההתחלה",
    "{p}% Match": "{p}% התאמה",
    "#{n} on MANFLIX": "מקום {n} ב-MANFLIX",
    "Surprise me": "תפתיעו אותי",
    "Nothing to pick from yet": "עוד אין ממה לבחור",
    "🎲 We picked {title} for you": "🎲 בחרנו לך את {title}",
    "Because you watched {title}": "כי צפית ב-{title}",
    "🔀 The {title} Universe": "🔀 העולם של {title}",
    "SPIN-OFF": "ספין-אוף",
    "THE ORIGINAL": "המקור",
    "＋ Spin-off": "＋ ספין-אוף",
    "⏳ Coming Soon": "⏳ בקרוב",
    "Soon": "בקרוב",
    "Nothing on the way right now.": "כרגע אין משהו בדרך.",
    "🆕 Just Arrived": "🆕 הרגע הגיע",
    "Paste a YouTube / Vimeo / mp4 link": "הדביקו קישור YouTube / Vimeo / mp4",
    "Remove": "הסרה",
    "＋ Add trailer": "＋ הוספת טריילר",
    "＋ Add teaser": "＋ הוספת טיזר",
    "📁 Uploaded file": "📁 קובץ שהועלה",

    // ---------- title pages ----------
    "About {title}": "על {title}",
    "More Like This": "עוד בסגנון הזה",
    "Share": "שיתוף",
    "Release": "יציאה",
    "Coming soon": "בקרוב",
    "🔗 Link copied – share it with friends": "🔗 הקישור הועתק – שתפו אותו עם חברים",
    "Copy this link:": "העתיקו את הקישור:",

    // ---------- profiles, countdown, continue watching ----------
    "Who's watching?": "מי צופה?",
    "Manage Profiles": "ניהול פרופילים",
    "✏ Manage Profiles": "✏ ניהול פרופילים",
    "Done": "סיום",
    "Add Profile": "הוספת פרופיל",
    "Edit Profile": "עריכת פרופיל",
    "Profile name": "שם הפרופיל",
    "Name": "שם",
    "Choose an icon": "בחרו דמות",
    "Save": "שמירה",
    "Delete Profile": "מחיקת הפרופיל",
    "Up to 5 profiles per account. Each one has its own My List and Continue Watching.": "עד 5 פרופילים לכל חשבון. לכל פרופיל יש רשימה ו\"המשך צפייה\" משלו.",
    "Please enter a name": "נא לכתוב שם",
    "You already have a profile with that name": "כבר יש לכם פרופיל בשם הזה",
    "You can have up to 5 profiles": "אפשר עד 5 פרופילים",
    "Couldn't save the profile": "לא הצלחנו לשמור את הפרופיל",
    "Couldn't delete the profile": "לא הצלחנו למחוק את הפרופיל",
    "Delete the profile \"{name}\"? Its My List and Continue Watching will be deleted too.": "למחוק את הפרופיל \"{name}\"? גם הרשימה וה\"המשך צפייה\" שלו יימחקו.",
    "🔊 Intro sound: On": "🔊 צליל פתיחה: פועל",
    "🔇 Intro sound: Off": "🔇 צליל פתיחה: כבוי",
    "Continue Watching for {name}": "להמשיך לצפות, {name}",
    "Resume": "המשך צפייה",
    "↺ Start over": "↺ מההתחלה",
    "{m} min left": "נשארו {m} דק׳",
    "Resuming from {time}": "ממשיכים מ-{time}",
    "Premieres in": "הבכורה בעוד",
    "Days": "ימים",
    "Hours": "שעות",
    "Minutes": "דקות",
    "Seconds": "שניות",
    "Coming {date} at {time}": "יוצא ב-{date} בשעה {time}",
    "🎉 Out now on MANFLIX!": "🎉 יצא עכשיו ב-MANFLIX!",
    "Release time (Israel time)": "שעת יציאה (שעון ישראל)",
    "HH:MM, e.g. 20:00": "שש:דד, למשל 20:00",
    "Release time must look like 20:00": "שעת היציאה צריכה להיות בפורמט 20:00",
    "When the countdown reaches zero the title opens for everyone by itself.": "כשהספירה לאחור מגיעה לאפס, הכותר נפתח לצפייה לכולם לבד.",

    // ---------- series, likes, guests ----------
    "Series": "סדרות",
    "kind_series": "סדרה",
    "Part of series": "שייך לסדרה",
    "Episode": "פרק",
    "Episodes": "פרקים",
    "Seasons": "עונות",
    "Season": "עונה",
    "Season {n}": "עונה {n}",
    "Episode number": "מספר הפרק",
    "S{s}:E{e}": "ע{s} פ{e}",
    "1 episode": "פרק אחד",
    "{n} episodes": "{n} פרקים",
    "The first episodes are on their way.": "הפרקים הראשונים בדרך.",
    "✓ Watched": "✓ נצפה",
    "Next episode in {n}": "הפרק הבא בעוד {n}",
    "Play now": "לנגן עכשיו",
    "⏭ Next episode": "⏭ הפרק הבא",
    "📺 Series": "📺 סדרה",
    "🎞 Episode of a series": "🎞 פרק של סדרה",
    "＋ Episode": "＋ פרק",
    "First publish the series itself, then add its episodes with the \"＋ Episode\" button in the list below.": "קודם מפרסמים את הסדרה עצמה, ואז מוסיפים לה פרקים עם הכפתור \"＋ פרק\" ברשימה למטה.",
    "Create a series first, then add episodes to it": "קודם יוצרים סדרה, ואז מוסיפים לה פרקים",
    "Season and episode must be whole numbers, starting from 1": "העונה והפרק צריכים להיות מספרים שלמים, החל מ-1",
    "That episode number already exists in this season": "כבר יש פרק עם המספר הזה בעונה הזאת",
    "Permanently delete \"{title}\" and all its episodes ({n})?": "למחוק לצמיתות את \"{title}\" עם כל הפרקים ({n})?",
    "Like": "אהבתי",
    "Remove like": "ביטול לייק",
    "Likes": "לייקים",
    "Couldn't save your like": "לא הצלחנו לשמור את הלייק",
    "👍 Most Loved on MANFLIX": "👍 הכי אהובים ב-MANFLIX",
    "Total likes": "סך הלייקים",
    "👤 {n} watched": "👤 {n} צפו",
    "✅ {p}% reached the end": "✅ {p}% הגיעו לסוף",
    "📊 {p}% watched on average": "📊 {p}% נצפו בממוצע",
    "Sign Up Free": "הרשמה חינם",
    "🔓 Watch without an account": "🔓 לצפייה בלי חשבון",
    "🔓 No account needed to watch": "🔓 אפשר לצפות בלי חשבון",
    "Sign up free": "הרשמה בחינם",
    "Sign up free to watch": "הרשמה בחינם כדי לצפות",
    "← MANFLIX home": "→ לעמוד הראשי",
    "Sound on": "הפעלת קול",
    "Sound off": "השתקה",

    // ---------- install page ----------
    "▶ Open in browser": "▶ פתיחה בדפדפן",
    "Get the MANFLIX app": "האפליקציה של MANFLIX",
    "Movies, videos and live streams from Man Studio – right on your computer or phone. Free, and no app store needed.":
      "סרטים, סרטונים ושידורים חיים של Man Studio – ישר במחשב או בטלפון. בחינם, ובלי חנות אפליקציות.",
    "Computer": "מחשב",
    "Mobile": "מובייל",
    "⬇ Install on this computer": "⬇ התקנה במחשב הזה",
    "⬇ Install on this phone": "⬇ התקנה בטלפון הזה",
    "Chrome or Edge": "Chrome או Edge",
    "Safari on Mac": "Safari במק",
    inst_d1: "לחצו על <b>התקנה במחשב הזה</b> למעלה – או על <b>סמל ההתקנה ⊕</b> בקצה שורת הכתובת.",
    inst_d2: "לחצו על <b>Install</b>. MANFLIX תיפתח בחלון משלה ותקבל אייקון בשולחן העבודה / בתפריט התחל.",
    inst_mac: "פתחו את התפריט <b>File</b> (או Share ⬆) ← <b>Add to Dock</b>.",
    inst_a1: "הקישו על <b>התקנה בטלפון הזה</b> למעלה – או על התפריט <b>⋮</b> ← <b>Install app</b>.",
    inst_a2: "הקישו על <b>Install</b>. MANFLIX תופיע במסך הבית.",
    inst_i1: "פתחו את הדף הזה ב-<b>Safari</b> והקישו על <b>Share ⬆</b>.",
    inst_i2: "בחרו <b>Add to Home Screen</b> ← <b>Add</b>.",
    "Copy link": "העתקת קישור",
    "Link copied ✓": "הקישור הועתק ✓",
    "⚡ Opens instantly": "⚡ נפתחת מיד",
    "Its own window and icon, like any app.": "חלון ואייקון משלה, כמו כל אפליקציה.",
    "🔄 Always up to date": "🔄 תמיד מעודכנת",
    "New movies and features arrive automatically.": "סרטים ותכונות חדשים מגיעים אוטומטית.",
    "🔒 Same account": "🔒 אותו חשבון",
    "Sign in with your MANFLIX username or email.": "נכנסים עם שם המשתמש או האימייל של MANFLIX.",
    "💾 Tiny": "💾 קטנטנה",
    "Takes almost no space on your device.": "כמעט לא תופסת מקום במכשיר.",
    "✓ MANFLIX is already installed – you're using the app.": "✓ MANFLIX כבר מותקנת – את/ה משתמש/ת באפליקציה.",
    "▶ Open MANFLIX": "▶ פתיחת MANFLIX",
    "Ready to install – one click and you're done.": "מוכן להתקנה – לחיצה אחת וזהו.",
    "✓ Installed! Find MANFLIX on your desktop / home screen.": "✓ הותקן! MANFLIX מחכה לך בשולחן העבודה / במסך הבית.",
    "MANFLIX installed ✓": "MANFLIX הותקנה ✓",
    "✓ Installing MANFLIX…": "✓ מתקין את MANFLIX…",
    "Install cancelled – you can try again anytime.": "ההתקנה בוטלה – אפשר לנסות שוב בכל זמן.",
    "On iPhone / iPad: tap Share ⬆ in Safari, then “Add to Home Screen”.": "באייפון / אייפד: הקישו על Share ⬆ ב-Safari ואז על „Add to Home Screen”.",
    "Your browser didn't offer a one-click install – follow the steps in the box (or it's already installed).": "הדפדפן שלך לא הציע התקנה בלחיצה אחת – עקבו אחרי השלבים בתיבה (או שהאפליקציה כבר מותקנת).",
  };

  const ATTRS = ["placeholder", "title", "aria-label", "alt"];
  const orig = new WeakMap();      // text node -> original English
  const origAttr = new WeakMap();  // element -> { attr: English }
  const origHTML = new WeakMap();  // [data-i18n] element -> English innerHTML

  let lang = "en";
  try { lang = localStorage.getItem(KEY) === "he" ? "he" : "en"; } catch {}

  function t(s, vars) {
    let r = lang === "he" && HE[s] != null ? HE[s] : s;
    if (vars) r = r.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return r;
  }
  const skip = (el) => !el || !!el.closest("[data-noi18n],[data-i18n],script,style,noscript");

  function apply(root) {
    root = root || document.body;
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === "he" ? "rtl" : "ltr";

    root.querySelectorAll("[data-i18n]").forEach((el) => {
      if (el.closest("[data-noi18n]")) return;
      if (!origHTML.has(el)) origHTML.set(el, el.innerHTML);
      const key = el.dataset.i18n;
      el.innerHTML = lang === "he" && HE[key] != null ? HE[key] : origHTML.get(el);
    });

    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (skip(n.parentElement)) continue;
      if (!orig.has(n)) orig.set(n, n.nodeValue);
      const en = orig.get(n), key = en.trim();
      if (!key || HE[key] == null) continue;
      n.nodeValue = lang === "he" ? en.replace(key, HE[key]) : en;
    }

    root.querySelectorAll("*").forEach((el) => {
      if (el.closest("[data-noi18n]")) return;
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        let o = origAttr.get(el);
        if (!o) origAttr.set(el, (o = {}));
        if (!(a in o)) o[a] = el.getAttribute(a);
        if (HE[o[a]] != null) el.setAttribute(a, lang === "he" ? HE[o[a]] : o[a]);
      }
    });

    if (!apply._title) apply._title = document.title;
    document.title = t(apply._title);

    document.querySelectorAll("[data-lang-toggle]").forEach((b) => {
      b.textContent = lang === "he" ? "🌐 English" : "🌐 עברית";
      b.setAttribute("lang", lang === "he" ? "en" : "he");
      b.title = lang === "he" ? "Switch to English" : "מעבר לעברית";
    });
  }

  function set(next) {
    lang = next === "he" ? "he" : "en";
    try { localStorage.setItem(KEY, lang); } catch {}
    apply();
    document.dispatchEvent(new CustomEvent("manflix:lang", { detail: lang }));
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-lang-toggle]")) { e.preventDefault(); set(lang === "he" ? "en" : "he"); }
  });

  window.I18N = {
    t, apply, set,
    get lang() { return lang; },
    locale: () => (lang === "he" ? "he-IL" : "en-US"),
    rtl: () => lang === "he",
  };
  apply();
})();
