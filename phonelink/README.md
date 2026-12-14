# PhoneLink

אפליקציית Windows (Python + PySide6) לעבודה עם פלאפון אנדרואיד מהמחשב, בדומה ל-Android Auto / CarPlay.

יכולות: שיקוף ושליטה בעכבר/מקלדת (scrcpy), התראות בטופס Windows, חיוג/מענה/SMS, גלישה בקבצים, גלריה, העלאה והורדה.

## התקנה (Windows)
1. `pip install -r requirements.txt`
2. הורד [platform-tools](https://developer.android.com/tools/releases/platform-tools) ו-[scrcpy](https://github.com/Genymobile/scrcpy/releases) ושים אותם בתיקיית `tools/` (או ב-PATH).
3. בפלאפון: הגדרות > אפשרויות מפתח > ניפוי באגים ב-USB.
4. `python -m phonelink`

## חיבור
- **USB**: כבל + אישור RSA בפלאפון.
- **אלחוטי**: ניפוי באגים אלחוטי (אנדרואיד 11+), לשונית "חיבור" > צימוד. או חיבור USB ואז "העבר למצב אלחוטי".
- **בלוטות'**: לא יכול לשאת שיקוף מסך. עוקפים עם Hotspot / Wi-Fi. (שיחות ומדיה בבלוטות' אפשריים בנפרד דרך מערכת ההפעלה.)

## בדיקות
`python -m pytest tests`
