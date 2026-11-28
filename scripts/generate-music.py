"""Generate an original, seamless 32-bar acoustic card-table loop (no sampled music).
Requires numpy, scipy and ffmpeg; generated MP3 is checked in for dependency-free builds.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.io.wavfile import write
SR = 32000
BEAT = 60 / 112
BARS = 32
DURATION = BARS * 4 * BEAT
mix = np.zeros((int(DURATION * SR), 2), dtype=np.float64)
rng = np.random.default_rng(81231)
def add(start, note, length, amp, kind='pluck', pan=0):
    n = int(length * SR)
    t = np.arange(n) / SR
    hz = 440 * 2 ** ((note - 69) / 12)
    if kind == 'pluck':
        wave = sum(np.sin(2*np.pi*hz*k*t) * np.exp(-t*(4+k*1.1)) / k**1.7 for k in range(1,6))
        wave *= np.minimum(t/.006, 1) * np.minimum((length-t)/.025, 1)
    elif kind == 'bass':
        wave = (np.sin(2*np.pi*hz*t)+.18*np.sin(2*np.pi*hz*2*t))*np.exp(-t*6)*np.minimum(t/.008,1)
    else:
        wave = (np.sin(2*np.pi*hz*t)*.8+rng.normal(0,.1,n))*np.exp(-t*55)*np.minimum(t/.002,1)
    pos = int(start * SR) % len(mix)
    signal = wave[:,None] * amp * np.array([np.sqrt((1-pan)/2),np.sqrt((1+pan)/2)])
    # Wrap the note tails into the first bar for a click-free musical loop.
    end = min(n, len(mix)-pos)
    mix[pos:pos+end] += signal[:end]
    if end<n: mix[:n-end] += signal[end:]
# Original pentatonic phrases; two alternating sections with short call-and-response rests.
phrases = [
 [72,76,79,None,81,79,76,74], [72,None,67,69,72,74,76,None],
 [76,79,81,79,76,None,74,72], [69,72,74,None,67,None,69,72],
 [79,None,81,84,81,79,76,None], [74,76,79,76,74,None,72,69],
 [72,74,76,None,79,76,74,None], [69,None,67,69,72,None,None,None]
]
chords = [(48,[60,64,67]),(45,[57,60,64]),(53,[57,60,65]),(55,[59,62,67])]
for bar in range(BARS):
    root,chord = chords[bar%4]
    phrase = phrases[(bar//4*2+bar%4)%len(phrases)]
    for step,note in enumerate(phrase):
        if note is not None: add((bar*4+step*.5)*BEAT,note,BEAT*.85,.12,'pluck',-.12)
    for beat in range(4):
        add((bar*4+beat)*BEAT,root+(7 if beat%2 else 0),BEAT*.8,.13,'bass',0)
        for j,note in enumerate(chord): add((bar*4+beat+.52+j*.018)*BEAT,note,BEAT*.4,.035,'pluck',.3)
        add((bar*4+beat+.5)*BEAT,88,.07,.025,'wood',.2)
    if bar%4==3: add((bar*4+3.75)*BEAT,91,.07,.023,'wood',-.2)
mix = np.tanh(mix*1.2)
mix *= .72 / max(.72, np.max(np.abs(mix)))
output = Path('assets/audio/table-theme-v1.mp3')
output.parent.mkdir(parents=True,exist_ok=True)
write('/tmp/shengji-table-theme.wav',SR,(mix*32767).astype(np.int16))
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i','/tmp/shengji-table-theme.wav','-codec:a','libmp3lame','-b:a','80k','-metadata','title=好牌逢知己','-metadata','artist=升级小馆','-write_xing','1',str(output)],check=True)
print(f'Generated original {DURATION:.1f}s loop: {output}')
