# חיבור Coach Timor ל-Supabase: מדריך צעד אחר צעד

זמן: כ-10 דקות. עושים את זה פעם אחת. עד שמסיימים, המערכת עובדת במצב הדגמה.

> **הפרויקט הזה (22.12.2026):** שלבים 1, 2, 3, 5 ו-6 בוצעו כבר דרך החיבור ל-Composio. ההרשמה העצמית כבויה, אורך הסיסמה המינימלי הוא 10 תווים, ו-Site URL מצביע על האתר ב-GitHub Pages. סיסמת המסד נוצרה אקראית ולא נשמרה, כי האפליקציה לא צריכה אותה. אם פעם תצטרך אותה: Project Settings ← Database ← Reset database password. **נשאר רק שלב 4.**
>
> שמות הכפתורים בלוח של Supabase משתנים מדי פעם. אם משהו לא נמצא בדיוק בשם שכתוב כאן, מחפשים שם דומה באותו אזור.

## 1. יצירת הפרויקט

1. נכנסים ל-https://supabase.com/dashboard עם החשבון שלך.
2. **New project**.
   - **Name:** `coach-timor`
   - **Database Password:** לוחצים Generate ושומרים במנהל הסיסמאות. האפליקציה לא צריכה אותה, אבל היא שלך למקרה חירום.
   - **Region:** Central EU (Frankfurt)
   - **Plan:** Free
3. **Create new project** ומחכים כשתי דקות.

## 2. יצירת הטבלאות

1. בתפריט הצד: **SQL Editor**, ואז **New query**.
2. מעתיקים את **כל** התוכן של `supabase/schema.sql` ומדביקים.
3. **Run**. מצופה: `Success. No rows returned`.
4. בדיקה: **Table Editor** מציג 9 טבלאות, ובכל אחת מופיע סימון של RLS פעיל.

## 3. כיבוי הרשמה עצמית

**Authentication** ← **Sign In / Providers** (או Providers):
- **Email** נשאר מופעל.
- **Allow new users to sign up**: **לכבות**. ככה אף אחד לא יכול לפתוח לעצמו משתמש.
- שומרים (Save).

## 4. יצירת משתמש בדיקה

**Authentication** ← **Users** ← **Add user** ← **Create new user**:
- Email: המייל שלך (בשלב הבדיקות)
- Password: סיסמה חזקה
- מסמנים **Auto Confirm User**
- **Create user**

## 5. העתקת הכתובת והמפתח הציבורי

**Project Settings** ← **API** (או **Data API** ו-**API Keys**):
- **Project URL**: נראה כמו `https://abcdefgh.supabase.co`
- המפתח הציבורי: **anon public** או **publishable** (מתחיל ב-`sb_publishable_` או ב-`eyJ`)

**לא להעתיק** את `service_role` או `secret`. המפתח הזה עוקף את כל ההגנות.

את הכתובת ואת המפתח הציבורי שולחים ל-Claude בצ'אט, או מדביקים בעצמך ב-`js/config.js`:
```js
export const CONFIG = {
  SUPABASE_URL: 'https://abcdefgh.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_...',
};
```
אחרי זה: בדיקות, commit ו-push (ראו README).

## 6. בדיקה שהמידע מוגן

Claude מריץ את הבדיקה הזו, ואפשר גם להריץ אותה בעצמך. בקשה **בלי התחברות** צריכה להיחסם:
```bash
curl "https://<project>.supabase.co/rest/v1/trainees?select=*" -H "apikey: <המפתח הציבורי>"
```
מצופה: שגיאת הרשאה (`permission denied`) או `[]`. **אם חוזרים נתונים, עוצרים** ובודקים שקובץ ה-SQL רץ עד הסוף.

## במסירה לטימור

1. יוצרים לטימור משתמש (שלב 4) עם המייל שלו. הוא בוחר סיסמה, או שאתה בוחר והוא מחליף.
2. מוחקים את נתוני הבדיקה שלך. ב-SQL Editor מחליפים את המייל ומריצים:
   ```sql
   do $$
   declare uid uuid := (select id from auth.users where email = 'המייל-שלך@example.com');
   begin
     delete from public.attendance where owner_id = uid;
     delete from public.group_sessions where owner_id = uid;
     delete from public.branch_payments where owner_id = uid;
     delete from public.private_lessons where owner_id = uid;
     delete from public.progress_notes where owner_id = uid;
     delete from public.trainees where owner_id = uid;
     delete from public.groups where owner_id = uid;
     delete from public.plans where owner_id = uid;
     delete from public.settings where owner_id = uid;
   end $$;
   ```
   אחר כך אפשר למחוק את משתמש הבדיקה ב-Users.
3. **לעולם לא למחוק את המשתמש של טימור.** המסד יחסום את זה בכל מקרה כל עוד יש לו נתונים.

## אם טימור שכח את הסיסמה

ב-SQL Editor (מחליפים את הסיסמה ואת המייל):
```sql
update auth.users
set encrypted_password = crypt('סיסמה-חדשה-וחזקה', gen_salt('bf'))
where email = 'timor@example.com';
```
**עוד לא נבדק בפרויקט הזה.** כדאי לנסות קודם על משתמש הבדיקה, ולוודא שהכניסה עם הסיסמה החדשה עובדת.

## אם הפרויקט הושהה

אחרי שבוע בלי שימוש, Supabase משהה פרויקט חינמי. בכניסה למערכת תופיע שגיאת חיבור. נכנסים ללוח של Supabase, פותחים את הפרויקט ולוחצים **Restore**. החזרה לוקחת כמה דקות.
