import json, asyncio, subprocess, sys
import edge_tts
VOICE = "en-US-AvaNeural"
segs = json.load(open("narration.json", encoding="utf-8"))
async def main():
    for s in segs:
        await edge_tts.Communicate(s["text"], VOICE, rate="+0%").save(f"tts/{s['id']}.mp3")
asyncio.run(main())
out = {}
for s in segs:
    d = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"tts/{s['id']}.mp3"],capture_output=True,text=True).stdout.strip()
    out[s["id"]] = round(float(d), 2)
json.dump(out, open("durations.json","w"), indent=1); print(out, "total", round(sum(out.values()),1))
