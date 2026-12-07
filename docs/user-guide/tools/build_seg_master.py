import json
d = json.load(open("durations.json"))
ms = {k: int(round(v * 1000 + 700)) for k, v in d.items()}
open("seg.js", "w", encoding="utf-8").write(open("segments_master.js", encoding="utf-8").read().replace("__MS__", json.dumps(ms)))
print(ms)
