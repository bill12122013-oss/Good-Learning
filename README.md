# Học Tốt — bản thử nghiệm

Ứng dụng hiện mở trực tiếp, không yêu cầu tài khoản và chưa có thanh toán. Bài
tập, hồ sơ, streak và phiên tập trung được lưu trong trình duyệt trên thiết bị
này; dữ liệu không đồng bộ lên máy chủ hoặc thiết bị khác. Không lưu thông tin
nhạy cảm trong bản thử nghiệm này.

## Chạy ứng dụng

Phục vụ thư mục này bằng localhost hoặc HTTPS rồi mở `index.html`. Không cần cấu
hình Supabase hay MoMo để dùng các chức năng học tập.

## Dữ liệu và nhắc bài

- Dữ liệu mới nằm trong localStorage của trình duyệt (`hoctot.local.v1`).
- Nếu tìm thấy dữ liệu bài tập từ bản demo cũ (`hoctot.users.v1`), ứng dụng nhập
  bài tập và lịch sử học của hồ sơ đang dùng sang hồ sơ trên thiết bị; mật khẩu
  cũ được xóa. Nếu có nhiều hồ sơ cũ nhưng không xác định được hồ sơ đang dùng,
  ứng dụng không nhập để tránh trộn dữ liệu.
- Thông báo bài đến hạn cần được cho phép trong trình duyệt và chỉ kiểm tra khi
  mở ứng dụng. Push khi ứng dụng đã đóng chưa được bật.
- Bản hiện tại không dùng backend, đăng nhập, thanh toán hoặc push nền.
