import assert from "node:assert/strict";
import { test } from "node:test";

import { mergeReviews, parseReviewSheet, readTranslations, reviewText, translationBatches, type ImportedReview } from "./external-reviews.ts";

const HEADER = ["#", "Người đánh giá", "Hồ sơ", "Số sao", "Ngày (Google ghi)", "Ngày ước tính", "Tháng", "Nội dung (bản dịch tiếng Việt của Google)", "Chi tiết dịch vụ / ghi chú", "Chủ quán trả lời"];
const review = (o: Partial<ImportedReview> = {}): ImportedReview =>
  ({ author: "Khách A", author_info: "", stars: 5, reviewed_on: "2026-12-01", content: "Tốt", details: "", reply: "", ...o });
const stored = (o: Partial<ImportedReview> = {}, author_no = 1) => ({ ...review(o), author_no, translations: null });

test("đọc file: bỏ chữ giữ chỗ, đếm dòng sai, từ chối sheet khác mẫu", () => {
  const day = new Date(Date.UTC(2026, 11, 28));
  const out = parseReviewSheet([HEADER,
    [1, "Khách A", "1 bài", 4, "hôm qua", day, "2026-12", "(không có chữ)", null, "Không có"],
    [2, "Khách B", "", 9, "", day, "", "x", null, null],
    []]);
  assert.deepEqual(out, { rows: [review({ author_info: "1 bài", stars: 4, reviewed_on: "2026-12-28", content: "" })], skipped: 1 });
  assert.equal(parseReviewSheet([["Tổng", 63]]), null);
});

test("nhập lại cùng file không ghi gì, kể cả khi ngày ước tính lệch", () => {
  assert.deepEqual(mergeReviews([stored()], [review({ reviewed_on: "2026-12-09" })]), []);
});

test("nhập lại: thêm người mới, sửa bài thì dịch lại, chỉ đổi sao thì giữ bản dịch", () => {
  const tr = readTranslations('{"1":{"content":{"vi":"Tốt","en":"Good","id":"Bagus"}}}', [review()])[0];
  const old = [{ ...stored(), translations: tr }];
  assert.equal(mergeReviews(old, [review({ author: "Khách B" })])[0].author, "Khách B");
  assert.equal(mergeReviews(old, [review({ content: "Tệ" })])[0].translations, null);
  assert.deepEqual(mergeReviews(old, [review({ stars: 1 })])[0].translations, tr);
});

test("hai người trùng tên là hai đánh giá, có người thứ ba mới thì người cũ giữ số", () => {
  const two = [review({ content: "mới", reviewed_on: "2026-12-02" }), review({ content: "cũ" })];
  const first = mergeReviews([], two);
  assert.deepEqual(first.map((r) => [r.content, r.author_no]), [["cũ", 1], ["mới", 2]]);
  assert.deepEqual(mergeReviews(first, [review({ content: "mới nữa", reviewed_on: "2026-12-20" }), ...two]).map((r) => [r.content, r.author_no]), [["mới nữa", 3]]);
});

test("bản dịch: thiếu một ngôn ngữ thì để dịch lại, chỉ có emoji thì lấy bản gốc", () => {
  const rows = [review(), review({ content: "Tệ" })];
  const [a, b] = readTranslations('{"1":{"content":{"vi":"Tốt","en":"Good","id":"Bagus"}},"2":{"content":{"vi":"","en":"Bad","id":"Buruk"}}}', rows);
  assert.deepEqual([a?.vi.content, a?.en.content, a?.id.content], ["Tốt", "Good", "Bagus"]);
  assert.equal(b, null);
  assert.deepEqual(readTranslations("lỗi", rows), [null, null]);
  assert.equal(readTranslations("{}", [review({ content: "😍👍" })])[0]?.en.content, "😍👍");
  assert.equal(reviewText({ ...rows[0], translations: a }, "content", "id"), "Bagus");
  assert.equal(reviewText({ ...rows[1], translations: null }, "content", "id"), "Tệ");
});

test("chia lô: bài dài đứng riêng, không quá 8 bài một lô", () => {
  assert.deepEqual(translationBatches([review({ content: "a".repeat(3000) }), ...Array.from({ length: 9 }, () => review())]).map((b) => b.length), [1, 8, 1]);
});
