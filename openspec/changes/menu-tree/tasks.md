# Tasks: menu-tree

## 1. Frontend
- [x] 1.1 `app-shell.tsx`: khai cây mới trong `ITEMS`/`ADMIN_ITEMS`; `visible()` xét quyền từng mục (cha + con) bằng 1 hàm `allowed`
- [x] 1.2 `toMenu`: sidebar mở rộng = cha + con (class `nav-child`, `nav-last`); thu gọn = phẳng
- [x] 1.3 `globals.css`: thụt con + nét nối chữ L (├ / └) bằng token màu `--border`

## 2. Kiểm chứng
- [x] 2.1 tsc + eslint
- [ ] 2.2 Xem trên trình duyệt (mở rộng, thu gọn, dark)
