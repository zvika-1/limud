import numpy as np, wave
SR=44100; DUR=60
N=SR*DUR
out=np.zeros(N)
rng=np.random.default_rng(5)
def hz(m): return 440*2**((m-69)/12)
def pluck(t0,midi,vel=.5,dur=2.2):
    n=int(SR*dur); t=np.arange(n)/SR; f=hz(midi)
    s=sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*(2.2+k*1.6)) for k,a in [(1,1),(2,.5),(3,.28),(4,.12)])
    s*=np.minimum(1,t*400)
    i=int(t0*SR); e=min(N,i+n)
    if i<N: out[i:e]+=vel*s[:e-i]
def bell(t0,midi,vel=.25):
    n=int(SR*2.5); t=np.arange(n)/SR; f=hz(midi)
    s=sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*d) for r,a,d in [(1,1,2.2),(2.76,.5,3.2),(5.4,.25,4.5)])
    i=int(t0*SR); e=min(N,i+n)
    if i<N: out[i:e]+=vel*s[:e-i]
def drum(t0,vel=.5):
    n=int(SR*.5); t=np.arange(n)/SR
    s=np.sin(2*np.pi*(70+60*np.exp(-t*25))*t)*np.exp(-t*9)+.15*rng.standard_normal(n)*np.exp(-t*40)
    i=int(t0*SR); e=min(N,i+n)
    if i<N: out[i:e]+=vel*s[:e-i]
# סולם חיג'אז על רה
sc=[62,63,66,67,69,70,72,74]
pat=[0,2,4,2,3,1,0,1, 0,2,4,5,4,3,2,0, 4,5,4,3,2,3,1,0, 0,1,2,3,4,3,2,1]
step=0.42
t=1.0;k=0
while t<DUR-2:
    m=sc[pat[k%len(pat)]]+(12 if (k//16)%2 and pat[k%len(pat)]>3 else 0)
    pluck(t,m,.42+.1*((k%4)==0)); 
    if k%8==0: pluck(t,m-24 if m>60 else m-12,.35,3)
    t+=step;k+=1
# פעמון בכל תחילת שלב
for ts in [6.2,10,14.5,19.25,24,28.75,33.5,36,38.4,40.8,43.2,45.6,48,50.6,53.4]:
    bell(ts,86,.2)
# תוף מסגרת
tt=6.0
while tt<57: drum(tt,.45); drum(tt+.84,.22) if int(tt/1.68)%2 else None; tt+=1.68
# דרון
t=np.arange(N)/SR
drone=.07*np.sin(2*np.pi*hz(38)*t)+.04*np.sin(2*np.pi*hz(45)*t)+.02*np.sin(2*np.pi*hz(50)*t)
out+=drone*np.minimum(1,t/4)
# הדהוד
ir_n=int(SR*1.8); ir=rng.standard_normal(ir_n)*np.exp(-np.arange(ir_n)/SR*2.6)
ir[0]=0
L=1<<int(np.ceil(np.log2(N+ir_n)))
wet=np.fft.irfft(np.fft.rfft(out,L)*np.fft.rfft(ir,L),L)[:N]
wet*=np.abs(out).max()/np.abs(wet).max()*.7
mix=out*.8+wet*.55
mix*=np.minimum(1,t/2)*np.minimum(1,(DUR-t)/1.5)
mix=mix/np.abs(mix).max()*.85
st=np.stack([mix,np.roll(mix,60)*.97],1)
pcm=(st*32767).astype(np.int16)
w=wave.open('music.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes());w.close()
print('ok')
