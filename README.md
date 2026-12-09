# Học Tốt

Ứng dụng quản lý bài tập, lịch học, Pomodoro, tiến độ và lớp học. Đăng nhập bằng email/mật khẩu hoặc Google qua Firebase Authentication; người dùng email/mật khẩu có thể đổi mật khẩu trong Hồ sơ cá nhân. Dữ liệu học tập và lớp học có thể đồng bộ giữa các thiết bị bằng Cloud Firestore.

## Chạy ứng dụng

Ứng dụng dùng ES modules và Firebase CDN, vì vậy hãy chạy qua máy chủ web thay vì mở trực tiếp `index.html` bằng `file://`.

```powershell
python -m http.server 8765
```

Sau đó mở `http://localhost:8765`. Khi triển khai, dùng HTTPS và thêm hostname của website vào **Firebase Console → Authentication → Settings → Authorized domains**. Bật **Email/Password** và **Google** trong **Authentication → Sign-in method** để cho phép cả hai phương thức đăng nhập.

## Bật đồng bộ nhiều thiết bị

1. Mở **Firebase Console → Firestore Database** trong đúng dự án, tạo database nếu chưa có (chọn Production mode).
2. Mở thẻ **Rules**, thay nội dung bằng file [`firestore.rules`](./firestore.rules) trong dự án và nhấn **Publish**. Không bật quyền đọc/ghi công khai.
3. Đăng nhập trên các thiết bị. Bài tập, trạng thái hoàn thành, ảnh đại diện và phiên Pomodoro được đồng bộ riêng tại `users/{uid}/appData/main`; lớp học và mã mời được lưu trong các collection `classes`, `classInvites` và `users/{uid}/classMemberships`.

Nếu bạn vừa tạo database hoặc publish Rules khi ứng dụng đang mở, hãy tải lại trang. Ứng dụng gộp các cập nhật theo thời gian chỉnh sửa, đồng bộ thao tác xóa và giữ bản lưu trên thiết bị khi ngoại tuyến. Trạng thái đồng bộ hiển thị trên thanh trên cùng; lỗi Rules hoặc cấu hình được báo trong giao diện. Mỗi tài khoản chỉ đọc/ghi được tài liệu có UID của chính mình.

## Lớp học

Tạo lớp để nhận mã mời 12 ký tự rồi chia sẻ mã đó. Thành viên đăng nhập tài khoản Học Tốt và nhập mã để tham gia. Từ trang chi tiết lớp, chủ lớp có thể xóa thành viên, giao bài có hạn/ghi chú và xem trạng thái hoàn thành; thành viên tự đánh dấu bài đã làm. Khi chủ xóa lớp, các thành viên cũ nhận thông báo có tên lớp nếu đang mở app hoặc ở lần đăng nhập tiếp theo. Chủ lớp cũng có thể chuyển quyền hoặc xóa lớp; thành viên có thể rời lớp. Rules giới hạn thao tác theo thành viên và chủ lớp. Các lớp được tạo khi ứng dụng dùng `localStorage` không tự động chuyển sang Firestore.

## Cấu hình Firebase

Cấu hình Firebase Web app nằm trong `firebase-config.js`. Các giá trị ở đó là cấu hình client dùng trong trình duyệt, không phải service-account credentials. Hạn chế API key theo referrer/domain trong Google Cloud Console khi có tên miền triển khai chính thức.

## Dữ liệu và quyền riêng tư

Firebase xác thực tài khoản; bài tập, hồ sơ, phiên tập trung, lớp học, bài tập lớp, trạng thái hoàn thành và thông báo xóa lớp được lưu cục bộ và đồng bộ qua Firestore sau khi database và Rules được bật. Thời lượng mở ứng dụng và quyền nhắc lịch chỉ lưu trên từng thiết bị. Dùng **Xuất file JSON** trong trang Hồ sơ để sao lưu dữ liệu học tập.

Nhắc hạn và âm báo Pomodoro chỉ hoạt động khi Học Tốt đang mở. Thông báo trình duyệt cần được cấp quyền. Không lưu mật khẩu Firebase trong ứng dụng; Firebase SDK quản lý thông tin xác thực.

