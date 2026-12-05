# Ghép cặp khung magenta→cyan (flashes.json) với nhật ký D.log (log.txt: "s00:16325 s01:15364 ... s26:19901! ...").
# Đi ngược từ cuối, khớp theo thời lượng; mỗi id lấy cặp cuối cùng không lỗi → pairs.json theo thứ tự narration.
import json, sys
nar = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "narration_sales_id.json", encoding="utf-8"))
ev = json.load(open("flashes.json"))
log = [(x.split(":")[0], int(x.split(":")[1].rstrip("!")) / 1000, x.endswith("!")) for x in open("log.txt").read().split()]
pairs = [(ev[i], ev[i + 1]) for i in range(len(ev) - 1) if ev[i]["k"] == "M" and ev[i + 1]["k"] == "C"]
got, pi = {}, len(pairs) - 1
for sid, tot, bad in reversed(log):
    while pi >= 0 and abs((pairs[pi][1]["t"] - pairs[pi][0]["end"]) - tot) > 0.35: pi -= 1
    if pi < 0: break
    if not bad and sid not in got: got[sid] = pairs[pi]
    pi -= 1
miss = [s["id"] for s in nar if s["id"] not in got]
assert not miss, f"thiếu {miss}"
out = [[got[s["id"]][0], got[s["id"]][1]] for s in nar]
json.dump(out, open("pairs.json", "w"))
print(len(pairs), "pairs;", len(out), "matched")
