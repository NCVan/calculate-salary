# Lịch làm

Cuốn lịch ghi lại ca làm ở cửa hàng: dự định làm mấy tiếng, thực tế làm mấy tiếng, và tiền công sẽ nhận. Web chạy trên GitHub Pages, dữ liệu nằm trong Google Sheet của riêng bạn.

- **Lịch**: bấm vào một ngày để nhập dự định hoặc thực tế. Nhập giờ vào rồi nhập giờ ra, hoặc chọn số tiếng để giờ ra tự điền.
- **Danh sách**: chọn một hay nhiều tháng để xem từng ngày và tổng tiền. Tổng chỉ tính tiền thực tế, đánh dấu "Bao gồm tiền dự định" để cộng thêm.
- **Cài đặt**: tiền mỗi giờ, danh sách việc, hình nền, kết nối Google Sheet.

```
Trình duyệt (GitHub Pages)  →  Apps Script (chạy trong Sheet của bạn)  →  Google Sheet
```

Mã nguồn không chứa dữ liệu lương hay mã kết nối, nên để repo công khai được.

## 1. Chuẩn bị Google Sheet (khoảng 5 phút, làm một lần)

1. Tạo một Google Sheet mới, đặt tên tuỳ ý.
2. Chọn **Tiện ích mở rộng → Apps Script**. Xoá code có sẵn, dán toàn bộ [apps-script/Code.gs](apps-script/Code.gs), bấm lưu.
3. Trên thanh công cụ chọn hàm **setup**, bấm **Chạy**, rồi cấp quyền. Google sẽ cảnh báo ứng dụng chưa xác minh vì đây là script của chính bạn: chọn **Nâng cao → Đi tới dự án**.
4. Mở **Nhật ký thực thi**, chép **mã kết nối**. Muốn xem lại: tải lại trang Sheet, vào menu **Lịch làm → Xem mã kết nối**.
5. Bấm **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**:
   - Thực thi với tư cách: **Tôi**
   - Ai có quyền truy cập: **Bất kỳ ai**
6. Chép đường dẫn kết thúc bằng `/exec`.

"Bất kỳ ai" nghĩa là ai cũng gọi được đường dẫn, nhưng thiếu mã kết nối thì không đọc hay ghi được gì. Giữ mã như mật khẩu. Nếu lộ, chọn **Lịch làm → Đổi mã kết nối** rồi nối lại trên các máy.

## 2. Bật GitHub Pages (làm một lần)

1. Mở [Settings → Pages](https://github.com/NCVan/calculate-salary/settings/pages) của repo. Tài khoản miễn phí cần để repo **Public** mới dùng được Pages.
2. Chọn **Deploy from a branch**, nhánh `master`, thư mục `/ (root)`, bấm Save.
3. Chờ một hai phút rồi mở https://ncvan.github.io/calculate-salary/

Về sau mỗi lần push lên `master`, web tự cập nhật.

## 3. Nối web với Sheet

Mở web, vào **Cài đặt**, dán đường dẫn `/exec` và mã kết nối. Phải nối thì mới lưu được. Lịch và cài đặt được đọc và ghi trực tiếp trên Sheet, trên máy chỉ nhớ đường dẫn, mã kết nối và hình nền. Không gửi được thì web báo lỗi, bảng nhập vẫn giữ nguyên để bấm lưu lại.

Dùng trên điện thoại: ở máy đã nối, bấm **Chép liên kết cho máy khác**, mở liên kết đó trên điện thoại.

Thêm vào màn hình chính trên iPhone: trong Safari đã nối, vào **Cài đặt → Thêm vào màn hình chính** rồi làm theo hướng dẫn. iPhone tách dữ liệu của biểu tượng khỏi Safari, nên thêm từ trang khác thì phải nhập lại kết nối. Biểu tượng tạo theo cách này chứa mã kết nối.

## Cách tính

- Số tiếng = giờ ra trừ giờ vào, trừ giờ nghỉ. Giờ ra sớm hơn giờ vào nghĩa là làm qua nửa đêm, tính cho ngày bắt đầu.
- Tiền = số tiếng × tiền mỗi giờ của ngày đó. Khi tăng lương, chọn "Từ hôm nay trở đi" để các ngày cũ không bị đổi.
- Tiền từng tháng và tổng chỉ tính giờ thực tế. Khi bật "Bao gồm tiền dự định", tổng cộng thêm những ngày mới có dự định, kể cả ngày đã qua. Ngày có cả hai chỉ tính thực tế, không cộng hai lần.
- Phụ thu làm đêm mặc định tắt, bật trong Cài đặt nếu cửa hàng có trả. Giờ nghỉ được coi như nằm giữa ca.
- Chưa tính thuế, bảo hiểm và tăng ca.

Hình nền chỉ lưu trên từng máy, không gửi lên Sheet.

## Ghi trực tiếp trong Sheet

Thêm dòng vào trang `LichLam`: ngày `2026-12-25` hoặc `25/12/2026`, loại `Dự định` hoặc `Thực tế`, giờ `08:00`. Cột ID và Số giờ để trống, web sẽ tự điền ở lần mở sau. Dòng sai định dạng được giữ nguyên trong Sheet nhưng không hiện trên web.

Sửa cùng một ca trên hai máy thì lần lưu sau cùng được giữ.

## Sửa Code.gs về sau

Dán code mới rồi vào **Triển khai → Quản lý các tùy chọn triển khai → Chỉnh sửa → Phiên bản mới**. Làm vậy đường dẫn `/exec` không đổi.

## Chạy thử trên máy (cần Node.js, không cần cài gói)

- `npm test`: kiểm tra phần tính tiền và backend.
- `npm run dev`: mở web ở http://localhost:5173 với Sheet giả lập.
