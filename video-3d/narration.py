import subprocess, json, numpy as np, wave, os, sys
SR=44100; DUR=92
# (התחלה, סוף, טקסט לקריינות)
SEG=[
 (0.6,5.9,"נלמד על סדר החנייה והמסעות של בני ישראל במדבר."),
 (6.4,9.4,"במרכז עומד המשכן, ומעליו ענן הכבוד."),
 (9.6,14.5,"הלויים: משה ואהרן במזרח, גרשון במערב, קהת בדרום, ומררי בצפון."),
 (14.7,19.1,"במזרח, דגל יהודה, ובו אריה. איתו יששכר וזבולון."),
 (19.5,23.9,"בדרום, דגל ראובן, ובו דודאים. איתו שמעון וגד."),
 (24.2,28.6,"במערב, דגל אפרים, ובו שור. איתו מנשה ובנימין."),
 (28.95,33.3,"בצפון, דגל דן, ובו נחש. איתו אשר ונפתלי."),
 (33.7,36.9,"כשהענן עולה, מקפלים אוהלים ויוצאים למסע!"),
 (37.2,40.8,"ראשון יוצא מחנה יהודה, ובראשו פרש עם הדגל."),
 (41.2,44.8,"אחריו גרשון ומררי, עם עגלות קרשי המשכן."),
 (45.2,48.8,"אחריהם מחנה ראובן: ראובן, שמעון וגד."),
 (49.2,52.8,"אחריו בני קהת, נושאים ארון, שולחן ומנורה."),
 (53.2,56.8,"אחריהם מחנה אפרים: אפרים, מנשה ובנימין."),
 (57.2,69.5,"ודן אחרון, מאסף לכל המחנות. שימו לב: מחנה דן ממתין עד שמחנה אפרים עובר, ואז מצטרף בסוף השיירה."),
 (70.3,74.7,"כתוב בתורה: כאשר יחנו, כן יסעו, איש על ידו, לדגליהם."),
 (75.3,82.4,"והענן מוביל את כולם. כך הולכים בני ישראל במדבר, יום אחרי יום, בסדר קבוע."),
 (83.3,90.6,"ארבעה דגלים, שנים עשר שבטים, ומשכן אחד באמצע. איש על דגלו, והשם שוכן בתוכם."),
]
def tts(i,text):
    raw=f'narr/s{i:02d}.wav'
    subprocess.run(['espeak-ng','-v','he','-s','150','-p','45','-g','4','-w',raw,text],check=True)
    return raw
def load(path):
    w=wave.open(path);n=w.getnframes();sr=w.getframerate();d=np.frombuffer(w.readframes(n),dtype=np.int16).astype(np.float32)/32768
    if w.getnchannels()==2:d=d.reshape(-1,2).mean(1)
    # המרה ל-44.1k
    x=np.arange(int(len(d)*SR/sr))/SR*sr
    return np.interp(x,np.arange(len(d)),d)
def stretch(d,f):  # האצה פשוטה (שומרת על גובה צליל בקירוב באמצעות resample)
    x=np.arange(int(len(d)/f))*f
    return np.interp(x,np.arange(len(d)),d)
N=SR*DUR;voice=np.zeros(N);log=[]
for i,(a,b,txt) in enumerate(SEG):
    d=load(tts(i,txt));d=d/ (np.abs(d).max()+1e-9)*.9
    # הסרת שקט בקצוות
    nz=np.where(np.abs(d)>.02)[0];d=d[nz[0]:nz[-1]+1]
    dur=len(d)/SR;slot=b-a
    if dur>slot:
        f=dur/slot
        if f>1.35: print('WARN ארוך מדי',i,round(dur,2),'>',slot)
        d=stretch(d,min(f,1.35));dur=len(d)/SR
    s=int(a*SR);voice[s:s+len(d)]+=d[:N-s]
    log.append((i,a,round(dur,2),round(slot,2)))
print(log)
# מוזיקה עם הנמכה בזמן דיבור
w=wave.open('music.wav');m=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).reshape(-1,2).astype(np.float32)/32768
m=m[:N]
env=np.convolve(np.abs(voice),np.ones(int(SR*.25))/int(SR*.25),'same');env=np.clip(env*12,0,1)
duck=1-.62*env
mix=m*duck[:len(m),None]*.9+voice[:len(m),None]*1.0
mix=mix/max(1,np.abs(mix).max())*.92
pcm=(mix*32767).astype(np.int16)
o=wave.open('mix_narr.wav','wb');o.setnchannels(2);o.setsampwidth(2);o.setframerate(SR);o.writeframes(pcm.tobytes());o.close()
open('narration.txt','w',encoding='utf-8').write('\n'.join(f'[{int(a//60)}:{a%60:04.1f}–{int(b//60)}:{b%60:04.1f}] {t}' for a,b,t in SEG)+'\n')
print('ok')
