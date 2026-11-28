"""Generate original preset dialogue and card calls. Requires edge-tts, ffmpeg and network access.
All clips are checked in so normal builds and gameplay are self-contained.
"""
import asyncio,json,os,subprocess,sys
from pathlib import Path
import edge_tts
import edge_tts.communicate as communicate
communicate._SSL_CTX.load_default_certs()
async def main():
    semaphore=asyncio.Semaphore(3)
    only=set(sys.argv[1:]);calls=[item for item in json.loads(Path('shared/table-audio.json').read_text()) if not only or 'call-'+item['id'] in only]
    phrases=[item for item in json.loads(Path('shared/table-messages.json').read_text())['voice'] if not only or 'voice-'+item['id'] in only]
    async def one(item,kind):
        key=item['id'];target=Path('assets/audio')/f'{kind}-{key}-v1.mp3';raw=Path('/tmp')/f'shengji-{kind}-{key}.mp3'
        voice='zh-CN-YunxiNeural' if kind=='call' else 'zh-CN-XiaoxiaoNeural'
        text=item.get('spoken',item['text'])
        async with semaphore:
            await edge_tts.Communicate(text,voice,rate='+8%' if kind=='call' else '+4%',pitch='+0Hz',proxy=os.environ.get('HTTPS_PROXY'),connect_timeout=10,receive_timeout=25).save(str(raw))
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(raw),'-af','silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB:start_silence=0.035,areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB:start_silence=0.05,areverse,afade=t=in:d=0.006,loudnorm=I=-18:TP=-2:LRA=9','-ar','24000','-ac','1','-b:a','64k',str(target)],check=True)
        print(kind,key,target.stat().st_size,flush=True)
    await asyncio.gather(*(one(item,'call') for item in calls),*(one(item,'voice') for item in phrases))
asyncio.run(main())
