// Chuyển ảnh khách cũ từ CDN công khai (i.ibytecdn.org) sang bucket riêng tư `customer-files`. Chạy 1 lần, chạy lại an toàn.
//   Xem trước (không ghi gì):  node --env-file=.env.local scripts/migrate-customer-photos.mjs
//   Chuyển thử 3 ảnh:          node --env-file=.env.local scripts/migrate-customer-photos.mjs --run --limit=3
//   Chuyển hết:                node --env-file=.env.local scripts/migrate-customer-photos.mjs --run
// Cần TRƯỚC: migration 20261212120000_customer_files_bucket.sql đã chạy + app bản có /api/files đã lên production
// (app cũ không mở được đường dẫn mới). Mỗi ảnh: tải về → tải lên → tải lại so từng byte → mới đổi đường dẫn trong DB.
// Ảnh gốc trên CDN không xoá được từ đây. File đối chiếu cũ → mới ghi vào photo-migration.log (đã gitignore).
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

import { CUSTOMER_FILES_BUCKET, FILE_EXT } from "../lib/customer-files.ts";
import { sniffImageType } from "../lib/image-type.ts";

const RUN = process.argv.includes("--run");
const LIMIT = Number(process.argv.find((a) => a.startsWith("--limit="))?.slice(8) ?? Infinity);
const OLD = "https://i.ibytecdn.org/";
const SOURCES = [
  { kind: "tour", table: "tours", columns: ["before_images", "after_images", "extra_images"] },
  { kind: "deposit", table: "customers", columns: ["payment_confirm_url"] },
  { kind: "payment", table: "treatment_card_payments", columns: ["images"] },
];

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) throw new Error("Thiếu NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY — chạy với --env-file=.env.local");
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
const bucket = db.storage.from(CUSTOMER_FILES_BUCKET);
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const sha = (b) => createHash("sha256").update(b).digest("hex");

/** Tên file suy từ URL cũ → chạy lại dùng đúng file đã tải lên, không sinh bản thừa. */
const nameOf = (oldUrl, ext) => {
  const h = sha(oldUrl);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}.${ext}`;
};

async function copy(kind, oldUrl) {
  const res = await fetch(oldUrl, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`CDN trả ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const type = sniffImageType(bytes.subarray(0, 16));
  if (!type) throw new Error("không phải ảnh");
  const path = `${kind}/${nameOf(oldUrl, FILE_EXT[type])}`;
  must(await bucket.upload(path, bytes, { contentType: type, upsert: true }));
  const back = Buffer.from(await must(await bucket.download(path)).arrayBuffer());
  if (sha(back) !== sha(bytes)) throw new Error("bản tải lên khác bản gốc");
  return `/api/files/${path}`;
}

let done = 0, failed = 0, found = 0;
for (const { kind, table, columns } of SOURCES) {
  for (const column of columns) {
    const isArray = column !== "payment_confirm_url";
    for (let from = 0, rows = []; from === 0 || rows.length === 1000; from += 1000) {
      rows = must(await db.from(table).select(`id, ${column}`).not(column, "is", null).order("id").range(from, from + 999));
      for (const row of rows) {
        for (const oldUrl of [row[column]].flat().filter((u) => u.startsWith(OLD))) {
          found++;
          if (!RUN || done + failed >= LIMIT) continue;
          try {
            const newUrl = await copy(kind, oldUrl);
            // Đọc lại ngay trước khi ghi + chỉ ghi khi dòng còn ảnh cũ: không đè ảnh nhân viên vừa thêm / xoá.
            const now = must(await db.from(table).select(column).eq("id", row.id).single())[column];
            const next = isArray ? now.map((u) => (u === oldUrl ? newUrl : u)) : newUrl;
            const q = db.from(table).update({ [column]: next }).eq("id", row.id);
            const saved = must(await (isArray ? q.contains(column, [oldUrl]) : q.eq(column, oldUrl)).select("id"));
            if (!saved.length) throw new Error("dòng vừa đổi, chạy lại script");
            appendFileSync("photo-migration.log", `${table}.${column}\t${row.id}\t${oldUrl}\t${newUrl}\n`);
            done++;
          } catch (e) {
            failed++;
            console.error(`LỖI ${table}.${column} ${row.id}: ${e.message}`);
          }
        }
      }
    }
  }
}
console.log(RUN ? `Đã chuyển ${done}/${found} ảnh, lỗi ${failed}.` : `Tìm thấy ${found} ảnh còn trên CDN. Chưa ghi gì — thêm --run để chuyển.`);
process.exitCode = failed ? 1 : 0;
