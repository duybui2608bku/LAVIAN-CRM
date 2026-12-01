import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { metaEvent, metaPhone, metaRegion, metaText } from "./meta-capi.ts";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

test("metaPhone: số lưu dạng 0812-… → 62812…, số có mã nước giữ nguyên", () => {
  assert.equal(metaPhone("0812-1214-1243"), "6281212141243");
  assert.equal(metaPhone("+62 812 1214 1243"), "6281212141243");
  assert.equal(metaPhone("84912345678"), "84912345678");
  assert.equal(metaPhone("0060 17-902 9839"), "60179029839");
});

test("metaText / metaRegion: chữ thường, bỏ dấu câu + khoảng trắng (giữ chữ có dấu), bỏ tiền tố vùng", () => {
  assert.equal(metaText("Siti Nur'aini"), "sitinuraini");
  assert.equal(metaText("Valéry"), "valéry");
  assert.equal(metaText("Nguyễn"), "nguyễn"); // dạng NFD → gộp NFC rồi mới băm
  assert.equal(metaRegion("Kota Administrasi Jakarta Pusat"), "jakartapusat");
  assert.equal(metaRegion("Kabupaten Bogor"), "bogor");
  assert.equal(metaRegion("Daerah Khusus Ibukota Jakarta"), "jakarta");
  assert.equal(metaRegion("Jawa Barat"), "jawabarat");
});

test("metaEvent: event_id theo loại, mọi trường có dữ liệu đều băm SHA-256", () => {
  const e = metaEvent(
    "Schedule",
    "appt1",
    { id: "cust1", phone: "0812-1214-1243", full_name: " Siti  Nur Aini ", city: "Kota Bandung", province: "Jawa Barat" },
    1_700_000_000_500,
  );
  assert.deepEqual(e, {
    event_name: "Schedule",
    event_time: 1_700_000_000,
    event_id: "schedule-appt1",
    action_source: "physical_store",
    custom_data: { order_id: "schedule-appt1" },
    user_data: {
      ph: [sha("6281212141243")],
      fn: [sha("siti")],
      ln: [sha("aini")],
      ct: [sha("bandung")],
      st: [sha("jawabarat")],
      country: [sha("id")],
      external_id: [sha("cust1")],
    },
  });
});

test("metaEvent: tên 1 chữ, không vùng → chỉ gửi trường có", () => {
  const u = JSON.parse(JSON.stringify(metaEvent("Lead", "cust1", { id: "cust1", phone: "0812-1214-1243", full_name: "Ratna" }))).user_data;
  assert.deepEqual(Object.keys(u), ["ph", "fn", "country", "external_id"]);
});

test("metaEvent: ShowUp / Purchase — mã theo loại, Purchase kèm value + IDR", () => {
  const c = { id: "c1", phone: "0812-1214-1243" };
  assert.deepEqual(metaEvent("ShowUp", "appt1", c).custom_data, { order_id: "showup-appt1" });
  const p = metaEvent("Purchase", "card1", c, Date.now(), 5_000_000);
  assert.equal(p.event_id, "purchase-card1");
  assert.equal(p.action_source, "physical_store");
  assert.deepEqual(p.custom_data, { order_id: "purchase-card1", value: 5_000_000, currency: "IDR" });
});

test("metaEvent: số nước ngoài → không gửi country (tránh gán sai Indonesia)", () => {
  const u = JSON.parse(JSON.stringify(metaEvent("Lead", "c1", { id: "c1", phone: "60179029839" }))).user_data;
  assert.deepEqual(Object.keys(u), ["ph", "external_id"]);
});
