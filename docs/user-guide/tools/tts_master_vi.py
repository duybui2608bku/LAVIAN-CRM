import json, asyncio, edge_tts, os, subprocess
segs = json.load(open("narration_master_vi.json", encoding="utf-8"))
async def main():
    for rnd in range(30):
        miss = [s for s in segs if not (os.path.exists(f"tts/{s['id']}.mp3") and os.path.getsize(f"tts/{s['id']}.mp3") > 1000)]
        if not miss: break
        for s in miss:
            try: await edge_tts.Communicate(s["text"], "vi-VN-HoaiMyNeural").save(f"tts/{s['id']}.mp3"); print(rnd, s["id"], "ok", flush=True)
            except Exception: print(rnd, s["id"], "fail", flush=True)
        await asyncio.sleep(15)
asyncio.run(main())
out = {}
for s in segs:
    d = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"tts/{s['id']}.mp3"],capture_output=True,text=True).stdout.strip()
    out[s["id"]] = round(float(d or 0), 2)
json.dump(out, open("durations.json","w"), indent=1); print(out, "total", round(sum(out.values()),1))
