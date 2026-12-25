## Decisions

- **AI chỉ chọn kỳ và tên chiến dịch**, trả `{"status":"ads","from","to","campaign","show"}`. Máy chủ gọi Facebook bằng `FB_TOKEN`, mã viết câu tóm tắt và xếp nhóm. Token không gửi cho AI, AI không bịa được số. Câu trả lời đã hiện (có tổng chi tiêu, tên chiến dịch) vẫn đi kèm làm ngữ cảnh khi hỏi tiếp, như mọi câu khác.
- **Hỏi gì trả lời nấy** (`show`, chủ dự án dặn 25/12/2026): `spend` = một câu, không thẻ; `numbers` = thêm thẻ số liệu; `campaigns` = thêm nhóm chiến dịch. AI quên ghi thì coi là `numbers`.
- **Dùng lại `getAdsStats`** của trang Marketing nên số khớp trang đó và quyền được kiểm lần nữa.
- **Xếp nhóm bằng luật cố định** (`verdictOf`), so với chi tiêu / tin nhắn trung bình của mọi chiến dịch nhắn tin trong kỳ (TB):
  - Chưa đủ dữ liệu: dưới 5 tin và chi chưa tới 3 lần TB.
  - Đang tốt: từ 15% rẻ hơn TB, hoặc có đặt lịch mà chi tiêu / đặt lịch không cao hơn mức chung.
  - Nên xem lại: từ 30% đắt hơn TB, hoặc đã chi mà không có tin nào.
  - Chiến dịch không nhắm tin nhắn: không xếp hạng.
- **So với kỳ trước:** kỳ dưới 7 ngày có hôm nay thì không so chi tiêu, tin nhắn (ngày chưa hết), chỉ so chi tiêu / tin nhắn.
