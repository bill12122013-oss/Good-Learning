# Học Tốt

Ứng dụng quản lý bài tập, lịch học, Pomodoro, tiến độ và lớp học. Đăng nhập bằng tài khoản Google qua Firebase Authentication. Dữ liệu học tập và lớp học có thể đồng bộ giữa các thiết bị bằng Cloud Firestore.

## Chạy ứng dụng

Ứng dụng dùng ES modules và Firebase CDN, vì vậy hãy chạy qua máy chủ web thay vì mở trực tiếp `index.html` bằng `file://`.

```powershell
python -m http.server 8765
```

Sau đó mở `http://localhost:8765`. Khi triển khai, dùng HTTPS và thêm hostname của website vào **Firebase Console → Authentication → Settings → Authorized domains**. Bật **Google** trong **Authentication → Sign-in method** và tắt **Email/Password** nếu muốn Firebase chỉ cho phép đăng nhập bằng Google.

Tài khoản Google và tài khoản email/mật khẩu cũ có thể có UID khác nhau trong Firebase. Dữ liệu cũ không tự chuyển sang tài khoản Google; hãy xuất dữ liệu trước khi chuyển phương thức đăng nhập.

## Bật đồng bộ nhiều thiết bị

1. Mở **Firebase Console → Firestore Database** trong đúng dự án, tạo database nếu chưa có (chọn Production mode).
2. Mở thẻ **Rules**, thay nội dung bằng file [`firestore.rules`](./firestore.rules) trong dự án và nhấn **Publish**. Không bật quyền đọc/ghi công khai.
3. Tạo một **unsigned upload preset** trong Cloudinary, giới hạn định dạng và dung lượng tệp theo nhu cầu. Tên Cloudinary và preset được cấu hình trong [`cloudinary.js`](./cloudinary.js); không đặt API secret trong ứng dụng trình duyệt. Preset unsigned có thể bị gọi công khai ngoài ứng dụng, nên hãy giới hạn preset và theo dõi quota; muốn xác thực upload chặt chẽ cần endpoint ký upload phía máy chủ. Không cần tạo Firebase Storage bucket. Link Cloudinary là link công khai cho người biết URL; Firestore Rules không bảo vệ media sau khi link bị chia sẻ.
4. Đăng nhập trên các thiết bị. Bài tập, thời khóa biểu tuần, trạng thái hoàn thành, ảnh đại diện và phiên Pomodoro được đồng bộ riêng tại `users/{uid}/appData/main`; lớp học, bài chia sẻ và mã mời được lưu trong các collection `classes`, `classInvites` và `users/{uid}/classMemberships`. Gói đang chọn của tài khoản `bill12122013@gmail.com` được lưu tại `users/{uid}/plan/current`. ID/tên hồ sơ chỉ hiển thị với người dùng đã đăng nhập trong `publicProfiles`; lời mời và quan hệ bạn bè được lưu trong `friendships`.

Nếu bạn vừa tạo database hoặc publish Rules khi ứng dụng đang mở, hãy tải lại trang. Ứng dụng gộp các cập nhật theo thời gian chỉnh sửa, đồng bộ thao tác xóa và giữ bản lưu trên thiết bị khi ngoại tuyến. Trạng thái đồng bộ hiển thị trên thanh trên cùng; lỗi Rules hoặc cấu hình được báo trong giao diện. Mỗi tài khoản chỉ đọc/ghi được tài liệu có UID của chính mình.

## Lớp học

Tạo lớp để nhận mã mời 12 ký tự rồi chia sẻ mã đó. Thành viên đăng nhập tài khoản Học Tốt và nhập mã để tham gia. Gói miễn phí cho phép tạo tối đa 5 lớp, đăng 5 ảnh và 1 video mỗi tháng. Pro (49.000 VND/tháng) cho phép tạo lớp không giới hạn, đăng 30 ảnh và 5 video mỗi tháng. Business (79.000 VND/tháng) cho phép tạo lớp và đăng ảnh không giới hạn, cùng 15 video mỗi tháng. Khi hết lượt, gói Miễn phí được gợi ý nâng cấp Pro, Pro được gợi ý Business; Business nhận thông báo đã hết lượt. Tài khoản `bill12122013@gmail.com` được chuyển miễn phí giữa gói Miễn phí, Pro và Business; lựa chọn được lưu tại `users/{uid}/plan/current`. Ảnh tối đa 10 MB, video tối đa 50 MB. Media được tải lên Cloudinary và bài đăng được cập nhật trực tiếp qua Firestore; cần publish [`firestore.rules`](./firestore.rules) để áp dụng giới hạn bài đăng ở phía máy chủ. Quyền Pro/Business ngoài tài khoản này cần được cấp qua Firebase custom claim `plan` (`pro` hoặc `business`) và `planExpiresAt` (Unix epoch milliseconds, thời điểm hết hạn do hệ thống thanh toán tin cậy cấp, thường là thời điểm mua + 30 ngày); không cấp claim từ ứng dụng trình duyệt. Khi claim hết hạn, Firestore Rules từ chối quyền Pro/Business và ứng dụng tự chuyển về Free, sau đó hỏi người dùng có muốn mua lại không. Claim Pro/Business không có `planExpiresAt` được xem là Free, ngoại trừ tài khoản chuyển gói miễn phí ở trên. Màn hình hiện hiển thị giá nhưng thanh toán trực tuyến chưa khả dụng; backend thanh toán phải cấp/đổi custom claim sau giao dịch để gói có thể được mua thực tế. Xóa bài không hoàn lại lượt đăng trong tháng. Tác giả và chủ lớp có thể xóa bài chia sẻ khỏi Firestore; media đã tải lên Cloudinary không tự bị xóa vì thao tác xóa an toàn cần endpoint phía máy chủ có chữ ký. Chủ lớp có thể xóa thành viên, giao bài có hạn/ghi chú và xem trạng thái hoàn thành; thành viên tự đánh dấu bài đã làm. Khi chủ xóa lớp, các thành viên cũ nhận thông báo có tên lớp nếu đang mở app hoặc ở lần đăng nhập tiếp theo. Chủ lớp cũng có thể chuyển quyền hoặc xóa lớp; thành viên có thể rời lớp. Rules giới hạn thao tác theo thành viên và chủ lớp. Các lớp được tạo khi ứng dụng dùng `localStorage` không tự động chuyển sang Firestore.

Mỗi tài khoản Firebase có một ID ổn định (UID) hiển thị trong Hồ sơ. Người dùng có thể gửi lời mời kết bạn bằng UID hoặc từ danh sách thành viên trong lớp; lời mời cần được chấp nhận. Hồ sơ công khai chỉ lưu UID và tên hiển thị, không công khai email.

## Cấu hình Firebase

Cấu hình Firebase Web app nằm trong `firebase-config.js`. Các giá trị ở đó là cấu hình client dùng trong trình duyệt, không phải service-account credentials. Hạn chế API key theo referrer/domain trong Google Cloud Console khi có tên miền triển khai chính thức.

## Dữ liệu và quyền riêng tư

Firebase xác thực tài khoản; bài tập, thời khóa biểu tuần, hồ sơ, phiên tập trung, lớp học, bài tập lớp, bài chia sẻ, kết bạn, lựa chọn gói và trạng thái hoàn thành được lưu cục bộ/đồng bộ qua Firestore; media lớp học được tải lên Cloudinary bằng unsigned upload preset. Thời lượng mở ứng dụng và quyền nhắc lịch chỉ lưu trên từng thiết bị. Dùng **Xuất dữ liệu** và **Nhập dữ liệu** trong trang Hồ sơ để sao lưu hoặc khôi phục dữ liệu học tập. Tài khoản `bill12122013@gmail.com` có thể chọn miễn phí cả ba gói. Thanh toán chưa khả dụng trong ứng dụng.

Nhắc hạn và âm báo Pomodoro chỉ hoạt động khi Học Tốt đang mở. Bộ đếm Pomodoro tự tạm dừng khi chuyển sang tab khác hoặc rời khỏi trang, rồi tiếp tục khi quay lại. Thông báo trình duyệt cần được cấp quyền. Không lưu mật khẩu Firebase trong ứng dụng; Firebase SDK quản lý thông tin xác thực.

