# Học Tốt

Ứng dụng quản lý bài tập, lịch học, Pomodoro và tiến độ. Đăng nhập/đăng ký bằng email và mật khẩu qua Firebase Authentication.

## Chạy ứng dụng

Ứng dụng dùng ES modules và Firebase CDN, vì vậy hãy chạy qua máy chủ web thay vì mở trực tiếp `index.html` bằng `file://`.

```powershell
python -m http.server 8765
```

Sau đó mở `http://localhost:8765`. Khi triển khai, dùng HTTPS và thêm hostname của website vào **Firebase Console → Authentication → Settings → Authorized domains**. Bật **Email/Password** trong **Authentication → Sign-in method**.

## Cấu hình Firebase

Cấu hình Firebase Web app nằm trong `firebase-config.js`. Các giá trị ở đó là cấu hình client dùng trong trình duyệt, không phải service-account credentials. Hạn chế API key theo referrer/domain trong Google Cloud Console khi có tên miền triển khai chính thức.

## Dữ liệu và quyền riêng tư

Firebase xác thực tài khoản; bài tập, hồ sơ, streak và phiên tập trung hiện vẫn lưu trong trình duyệt trên thiết bị này, được tách theo Firebase UID. Dữ liệu chưa đồng bộ sang thiết bị khác. Dùng **Xuất file JSON** trong trang Hồ sơ để sao lưu và **Nhập file** để khôi phục.

Nhắc hạn và âm báo Pomodoro chỉ hoạt động khi Học Tốt đang mở. Thông báo trình duyệt cần được cấp quyền. Không lưu mật khẩu Firebase trong ứng dụng; Firebase SDK quản lý thông tin xác thực.
