# Học Tốt

Ứng dụng quản lý bài tập, lịch học, Pomodoro và tiến độ. Đăng nhập/đăng ký bằng email và mật khẩu qua Firebase Authentication; dữ liệu học tập có thể đồng bộ giữa các thiết bị bằng Cloud Firestore.

## Chạy ứng dụng

Ứng dụng dùng ES modules và Firebase CDN, vì vậy hãy chạy qua máy chủ web thay vì mở trực tiếp `index.html` bằng `file://`.

```powershell
python -m http.server 8765
```

Sau đó mở `http://localhost:8765`. Khi triển khai, dùng HTTPS và thêm hostname của website vào **Firebase Console → Authentication → Settings → Authorized domains**. Bật **Email/Password** trong **Authentication → Sign-in method**.

## Bật đồng bộ nhiều thiết bị

1. Mở **Firebase Console → Firestore Database** trong đúng dự án, tạo database nếu chưa có (chọn Production mode).
2. Mở thẻ **Rules**, thay nội dung bằng file [`firestore.rules`](./firestore.rules) trong dự án và nhấn **Publish**. Không bật quyền đọc/ghi công khai.
3. Đăng nhập cùng một tài khoản Học Tốt trên các thiết bị. Bài tập, trạng thái hoàn thành, ảnh đại diện và phiên Pomodoro được đồng bộ riêng tại `users/{uid}/appData/main`.

Nếu bạn vừa tạo database hoặc publish Rules khi ứng dụng đang mở, hãy tải lại trang. Ứng dụng gộp các cập nhật theo thời gian chỉnh sửa, đồng bộ thao tác xóa và giữ bản lưu trên thiết bị khi ngoại tuyến. Trạng thái đồng bộ hiển thị trên thanh trên cùng; lỗi Rules hoặc cấu hình được báo trong giao diện. Mỗi tài khoản chỉ đọc/ghi được tài liệu có UID của chính mình.

## Cấu hình Firebase

Cấu hình Firebase Web app nằm trong `firebase-config.js`. Các giá trị ở đó là cấu hình client dùng trong trình duyệt, không phải service-account credentials. Hạn chế API key theo referrer/domain trong Google Cloud Console khi có tên miền triển khai chính thức.

## Dữ liệu và quyền riêng tư

Firebase xác thực tài khoản; bài tập, hồ sơ và phiên tập trung được lưu cục bộ theo Firebase UID và đồng bộ qua Firestore sau khi database và Rules được bật. Thời lượng mở ứng dụng và quyền nhắc lịch chỉ lưu trên từng thiết bị. Dùng **Xuất file JSON** trong trang Hồ sơ để sao lưu và **Nhập file** để khôi phục.

Nhắc hạn và âm báo Pomodoro chỉ hoạt động khi Học Tốt đang mở. Thông báo trình duyệt cần được cấp quyền. Không lưu mật khẩu Firebase trong ứng dụng; Firebase SDK quản lý thông tin xác thực.

