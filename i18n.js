// Học Tốt — Vietnamese / English interface switcher.
// Vietnamese is the source language. When English is selected, text nodes and common
// attributes are translated in place (including content rendered later by app.js/auth.js)
// and the original text is restored when switching back. Strings without an entry stay Vietnamese.
(() => {
  const STORAGE_KEY = "hoctot-language";
  const ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"];
  const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "NOSCRIPT"]);

  const EN = {
    // Auth
    "Đang kiểm tra phiên đăng nhập…": "Checking your session…",
    "Cần kết nối internet để xác thực tài khoản qua Firebase.": "An internet connection is needed to verify your account with Firebase.",
    "KHÔNG GIAN HỌC TẬP CỦA BẠN": "YOUR STUDY SPACE",
    "Chào mừng bạn trở lại": "Welcome back",
    "Đăng nhập bằng Google để tiếp tục kế hoạch học tập của mình.": "Sign in with Google to continue your study plan.",
    "Đăng nhập với Google": "Sign in with Google",
    "Đăng nhập": "Sign in",
    "Tài khoản được xác thực qua Google. Bài tập sẽ đồng bộ riêng giữa các thiết bị khi bật Firestore.": "Your account is verified by Google. Tasks sync privately across your devices when Firestore is enabled.",
    "Đổi ngôn ngữ": "Change language",
    "Tiếng Việt / English": "Tiếng Việt / English",
    // Navigation & topbar
    "KHÔNG GIAN CỦA BẠN": "YOUR SPACE",
    "Điều hướng chính": "Main navigation",
    "Tổng quan": "Overview",
    "Môn học": "Subjects",
    "Thời khóa biểu": "Timetable",
    "Lớp học": "Classes",
    "Thi đua": "Leaderboard",
    "Thống kê": "Analytics",
    "Bài tập": "Assignments",
    "Hồ sơ cá nhân": "Profile",
    "Quản trị": "Admin",
    "Không gian học tập": "Study space",
    "Nội dung chính": "Main content",
    "Mở menu": "Open menu",
    "Đóng menu": "Close menu",
    "Tìm bài tập": "Search assignments",
    "Tìm bài tập...": "Search assignments...",
    "Bắt đầu chuỗi học tập hôm nay nhé.": "Start today's study streak.",
    "Học chút để giữ chuỗi hôm nay.": "Study a little to keep your streak today.",
    "Bắt đầu chuỗi hôm nay nhé.": "Start your streak today.",
    "Đang kết nối": "Connecting",
    "Đang kết nối Firestore": "Connecting to Firestore",
    "Trạng thái đồng bộ: Đang kết nối": "Sync status: Connecting",
    "Bật thông báo": "Enable notifications",
    "Bật nhắc bài": "Turn on reminders",
    "Chưa bật thông báo": "Notifications off",
    "Đăng xuất": "Sign out",
    "Mở hồ sơ": "Open profile",
    // Dashboard
    "Chào buổi sáng, bạn": "Good morning",
    "Mình cùng xem hôm nay có gì cần hoàn thành nhé.": "Let's see what needs doing today.",
    "BẮT ĐẦU NHẸ NHÀNG": "A GENTLE START",
    "Việc học gọn hơn, mỗi ngày tiến một chút.": "Simpler studying, a little progress every day.",
    "Gom bài tập, lịch học và thời gian tập trung vào một nơi — để bạn luôn biết mình nên làm gì tiếp theo.": "Assignments, schedule and focus time in one place — so you always know what to do next.",
    "Thêm bài tập": "Add assignment",
    "Thêm bài tập đầu tiên": "Add your first assignment",
    "Bài tập đang làm": "In progress",
    "Bài tập sắp đến hạn": "Due soon",
    "Bài tập quá hạn": "Overdue",
    "Bài tập đã hoàn thành": "Completed",
    "Bài tập sắp tới": "Upcoming assignments",
    "Trong 3 ngày tới": "Next 3 days",
    "Cần chú ý": "Needs attention",
    "Đã xong": "Done",
    "Tất cả": "All",
    "Cần làm": "To do",
    "Lọc bài tập": "Filter assignments",
    "Xem tất cả": "View all",
    "Hôm nay": "Today",
    "Việc đang chờ": "Pending tasks",
    "Trang vở vẫn đang chờ bạn": "Your notebook is waiting for you",
    "Lên kế hoạch đầu tiên": "Make your first plan",
    "Bạn làm tốt lắm!": "You're doing great!",
    "Cùng hoàn thành từng việc một nhé.": "Let's finish them one at a time.",
    "Tiến bộ của bạn": "Your progress",
    "Xem bạn đã đi được bao xa.": "See how far you've come.",
    "Tiến độ hoàn thành trong 7 ngày qua.": "Completion progress over the last 7 days.",
    "Biểu đồ bài tập hoàn thành trong 7 ngày": "Chart of assignments completed in 7 days",
    "Hoạt động gần đây": "Recent activity",
    "Chưa có dữ liệu": "No data yet",
    "Học đều mỗi ngày": "Study a little every day",
    "Một chút tiến bộ mỗi ngày.": "A little progress every day.",
    "Từng việc một": "One thing at a time",
    // Study tools / pomodoro
    "CÔNG CỤ HỌC TẬP": "STUDY TOOLS",
    "Công cụ học tập": "Study tools",
    "Tập trung và nhìn lại tiến bộ mỗi tuần.": "Focus, and look back at your progress each week.",
    "MỞ MIỄN PHÍ · BẢN THỬ NGHIỆM": "FREE · BETA",
    "TẬP TRUNG CÙNG POMODORO": "FOCUS WITH POMODORO",
    "Một phiên tập trung ngắn, không xao nhãng.": "A short, distraction-free focus session.",
    "Bắt đầu": "Start",
    "Bắt đầu phiên": "Start session",
    "Đặt lại": "Reset",
    "Đặt lại đồng hồ": "Reset timer",
    "Tập trung · nghỉ ngơi": "Focus · break",
    "Thử tập trung 25 phút": "Try a 25-minute focus",
    "BÁO CÁO 7 NGÀY": "7-DAY REPORT",
    "Hoàn thành bài tập và phiên Pomodoro để xem thống kê tuần.": "Complete assignments and Pomodoro sessions to see your weekly stats.",
    "bài hoàn thành": "assignments done",
    "tập trung": "focus",
    "Đã học cùng Pomodoro": "Studied with Pomodoro",
    "đã hoàn thành tuần này": "completed this week",
    // Subjects & timetable
    "PHÂN LOẠI THEO MÔN HỌC": "SORTED BY SUBJECT",
    "Chọn môn để xem tiến độ hoặc thêm bài tập đúng môn.": "Pick a subject to see progress or add an assignment for it.",
    "Tất cả môn học": "All subjects",
    "Tiến độ theo môn": "Progress by subject",
    "KẾ HOẠCH HỌC TẬP": "STUDY PLAN",
    "Lên lịch học cố định hằng tuần và theo dõi bài tập có hạn.": "Set a fixed weekly schedule and track assignments with deadlines.",
    "＋ Thêm tiết học": "＋ Add class period",
    "Thêm tiết học": "Add class period",
    "Chỉnh sửa tiết học": "Edit class period",
    "Thời khóa biểu tuần": "Weekly timetable",
    "Chưa có thời khóa biểu": "No timetable yet",
    "Chưa có lịch học": "No schedule yet",
    "Nhập môn học, ngày và giờ để tạo lịch tuần của bạn.": "Enter a subject, day and time to build your weekly schedule.",
    "Bài tập theo ngày": "Assignments by date",
    "Bài tập có ngày học hoặc hạn nộp một lần.": "Assignments with a study date or one-time deadline.",
    "Chưa có bài tập theo ngày": "No dated assignments",
    "Thêm bài tập rồi chọn ngày học hoặc hạn nộp để hiển thị ở đây.": "Add an assignment and choose a date or deadline to show it here.",
    "Thêm bài tập kèm ngày học hoặc hạn nộp để tạo lịch.": "Add assignments with a date or deadline to build a schedule.",
    "THỜI KHÓA BIỂU HẰNG TUẦN": "WEEKLY TIMETABLE",
    "Chọn ngày và khung giờ học cố định.": "Choose a fixed day and time slot.",
    "Thêm vào thời khóa biểu": "Add to timetable",
    "Các tiết học sẽ lặp lại theo ngày đã chọn.": "Class periods repeat on the chosen days.",
    "Phòng / địa điểm": "Room / location",
    "Ví dụ: Toán, học tiếng Anh...": "e.g. Maths, English class...",
    "Ví dụ: mang sách bài tập": "e.g. bring the workbook",
    "Thứ 2": "Mon", "Thứ 3": "Tue", "Thứ 4": "Wed", "Thứ 5": "Thu", "Thứ 6": "Fri", "Thứ 7": "Sat", "Chủ nhật": "Sun",
    "Tháng trước": "Previous month",
    "Tháng sau": "Next month",
    "Có lịch": "Scheduled",
    "Ngày học": "Study date",
    "Ngày học / hạn nộp": "Study date / deadline",
    // Subject names
    "Toán": "Maths", "Ngữ văn": "Literature", "Tiếng Anh": "English", "Vật lý": "Physics", "Hóa học": "Chemistry",
    "Sinh học": "Biology", "Khoa học": "Science", "Lịch sử": "History", "Địa lý": "Geography", "Tin học": "Computer science",
    "Công nghệ": "Technology", "GDCD": "Civics", "Khác": "Other",
    "Môn tự nhiên": "Natural sciences", "Ngôn ngữ và xã hội": "Languages & humanities", "Công nghệ và môn khác": "Technology & others",
    "Phân môn": "Subject",
    // Task modal & list
    "THÊM VÀO KẾ HOẠCH": "ADD TO YOUR PLAN",
    "Bài tập mới": "New assignment",
    "Chỉnh sửa bài tập": "Edit assignment",
    "Việc nhỏ hôm nay, thành quả ngày mai.": "Small steps today, results tomorrow.",
    "Tên bài tập": "Assignment name",
    "Ví dụ: Ôn tập chương 3 môn Toán": "e.g. Review chapter 3 in Maths",
    "Ghi chú": "Notes",
    "(không bắt buộc)": "(optional)",
    "Không bắt buộc": "Optional",
    "Thêm một chút ghi chú để bạn nhớ nhé...": "Add a short note to help you remember...",
    "Bạn có thể bật thông báo trên trình duyệt để nhận nhắc nhở.": "You can enable browser notifications to get reminders.",
    "Để sau": "Later",
    "Lưu bài tập": "Save assignment",
    "Đóng": "Close",
    "GỌN GÀNG TỪNG VIỆC MỘT": "NEAT, ONE THING AT A TIME",
    "Danh sách bài tập": "Assignment list",
    "Tất cả những điều bạn đang nỗ lực hoàn thành.": "Everything you're working to finish.",
    "Tất cả bài tập": "All assignments",
    "Theo dõi tiến độ học tập của bạn.": "Track your study progress.",
    "Theo dõi bài tập và tiến bộ của bạn.": "Track your assignments and progress.",
    "Chưa có bài tập nào": "No assignments yet",
    "Tạo danh sách việc cần làm để học chủ động hơn.": "Create a to-do list to study more proactively.",
    "Chỉnh sửa": "Edit",
    "Xóa": "Delete",
    // Classes
    "CÙNG NHAU HỌC TẬP": "LEARN TOGETHER",
    "Tạo lớp hoặc tham gia bằng mã mời để học cùng mọi người trên các thiết bị.": "Create a class or join with an invite code to study together across devices.",
    "Tạo lớp mới": "Create a class",
    "Bạn sẽ là chủ lớp và có thể chuyển quyền hoặc xóa lớp.": "You'll be the class owner and can transfer or delete the class.",
    "Tên lớp": "Class name",
    "Ví dụ: Lớp Toán buổi tối": "e.g. Evening Maths class",
    "Gói hiện tại cho phép tạo tối đa 5 lớp.": "Your plan allows up to 5 classes.",
    "＋ Tạo lớp học": "＋ Create class",
    "Tham gia lớp": "Join a class",
    "Nhập mã mời do chủ lớp chia sẻ.": "Enter the invite code shared by the class owner.",
    "Mã mời": "Invite code",
    "Nhập mã gồm 12 ký tự": "Enter the 12-character code",
    "Tham gia lớp →": "Join class →",
    "Lớp của bạn": "Your classes",
    "Các lớp bạn đã tạo hoặc tham gia.": "Classes you created or joined.",
    "Bạn chưa có lớp học nào": "You have no classes yet",
    "Tạo lớp mới hoặc nhập mã mời để bắt đầu học cùng mọi người.": "Create a class or enter an invite code to start learning together.",
    "← Danh sách lớp": "← Class list",
    "KHÔNG GIAN LỚP HỌC": "CLASS SPACE",
    "CHỦ LỚP": "OWNER",
    "THÀNH VIÊN": "MEMBER",
    "Chủ lớp": "Owner",
    "Thành viên": "Member",
    "Giao bài cho cả lớp": "Assign work to the class",
    "Thành viên sẽ thấy bài và tự đánh dấu khi hoàn thành.": "Members will see the work and mark it done themselves.",
    "Tên bài": "Title",
    "Ví dụ: Ôn tập chương 3": "e.g. Review chapter 3",
    "Hạn hoàn thành": "Due date",
    "＋ Giao bài": "＋ Assign",
    "Quản lý thành viên": "Manage members",
    "Chủ lớp có thể xóa thành viên khỏi lớp.": "The owner can remove members from the class.",
    "Chia sẻ với lớp": "Share with the class",
    "Đăng ảnh hoặc video để cả lớp cùng xem.": "Post a photo or video for the whole class.",
    "Lời nhắn": "Message",
    "Chia sẻ điều bạn muốn gửi tới lớp...": "Share something with the class...",
    "Chọn ảnh hoặc video": "Choose a photo or video",
    "Mỗi tài khoản mỗi tháng: tối đa 5 ảnh và 1 video. Ảnh tối đa 10 MB, video tối đa 50 MB. Định dạng: JPG, PNG, WebP, GIF, MP4, WebM hoặc MOV.": "Per account per month: up to 5 photos and 1 video. Photos up to 10 MB, videos up to 50 MB. Formats: JPG, PNG, WebP, GIF, MP4, WebM or MOV.",
    "＋ Đăng lên lớp": "＋ Post to class",
    "Bài chia sẻ": "Shared posts",
    "Ảnh và video mới nhất từ các thành viên.": "Latest photos and videos from members.",
    "Chưa có bài chia sẻ": "No shared posts yet",
    "Đăng ảnh hoặc video đầu tiên cho lớp nhé.": "Post the first photo or video for the class.",
    "Bài tập của lớp": "Class assignments",
    "Bài tập được giao cho các thành viên trong lớp.": "Assignments given to class members.",
    "Chưa có bài tập lớp": "No class assignments yet",
    "Chủ lớp có thể giao bài đầu tiên.": "The owner can assign the first task.",
    "Xóa lớp học": "Delete class",
    "Kết bạn": "Add friend",
    "Xóa khỏi lớp": "Remove from class",
    // New class features
    "Bảng thông báo": "Announcement board",
    "Thông báo từ chủ lớp. Thông báo được ghim luôn hiển thị trên cùng.": "Announcements from the owner. Pinned announcements always stay on top.",
    "Nội dung thông báo": "Announcement text",
    "Ví dụ: Thứ Sáu kiểm tra 15 phút đầu giờ.": "e.g. 15-minute quiz on Friday at the start of class.",
    "Ghim lên đầu": "Pin to top",
    "＋ Đăng thông báo": "＋ Post announcement",
    "Chưa có thông báo": "No announcements yet",
    "Chủ lớp có thể đăng thông báo cho cả lớp.": "The owner can post announcements for the whole class.",
    "📌 Ghim": "📌 Pinned",
    "Ghim": "Pin",
    "Bỏ ghim": "Unpin",
    "Hỏi đáp": "Q&A",
    "Đặt câu hỏi cho chủ lớp. Câu trả lời hiển thị cho cả lớp.": "Ask the owner a question. Answers are visible to the whole class.",
    "Trả lời câu hỏi của thành viên. Câu trả lời hiển thị cho cả lớp.": "Answer members' questions. Answers are visible to the whole class.",
    "Câu hỏi của bạn": "Your question",
    "Bạn muốn hỏi điều gì?": "What would you like to ask?",
    "Gửi câu hỏi": "Send question",
    "Chưa có câu hỏi": "No questions yet",
    "Hãy là người đầu tiên đặt câu hỏi cho lớp.": "Be the first to ask the class a question.",
    "Trả lời từ chủ lớp": "Answer from the owner",
    "Đang chờ chủ lớp trả lời": "Waiting for the owner to reply",
    "Nhập câu trả lời...": "Type an answer...",
    "Trả lời": "Reply",
    "Xóa câu hỏi": "Delete question",
    "Thống kê lớp": "Class statistics",
    "Tỷ lệ hoàn thành, học sinh chưa nộp và học sinh cần hỗ trợ.": "Completion rate, students who haven't submitted and students who need support.",
    "Tỷ lệ hoàn thành cả lớp": "Class completion rate",
    "Bài đã giao": "Assignments given",
    "Lượt bài chưa nộp": "Unsubmitted items",
    "Học sinh cần hỗ trợ": "Students needing support",
    "Chưa có dữ liệu thống kê": "No statistics yet",
    "Giao bài đầu tiên để theo dõi tiến độ cả lớp.": "Assign the first task to track class progress.",
    "Mời thành viên tham gia lớp để xem thống kê.": "Invite members to the class to see statistics.",
    "Cả lớp đã hoàn thành mọi bài. Tuyệt vời!": "The whole class has finished everything. Great job!",
    "Đã đăng thông báo cho lớp.": "Announcement posted.",
    "Đã gửi câu hỏi.": "Question sent.",
    // Leaderboard & referral
    "MỖI NGÀY TIẾN MỘT CHÚT": "A LITTLE PROGRESS EVERY DAY",
    "Thi đua học tập": "Study challenge",
    "Tích lũy XP từ bài hoàn thành và phiên tập trung để cùng bạn bè tiến bộ.": "Earn XP from finished assignments and focus sessions to improve with friends.",
    "Cây đồng hành": "Companion plant",
    "Chăm cây bằng từng phút học và bài tập hoàn thành.": "Grow your plant with every study minute and finished assignment.",
    "Hạt mầm": "Seedling", "Cây non": "Sapling", "Cây đang lớn": "Growing plant", "Cây trưởng thành": "Mature tree", "Cây nở hoa": "Blooming tree",
    "Cây đã nở hoa rực rỡ!": "Your plant is in full bloom!",
    "Còn 50 XP để cây lớn hơn": "50 XP until your plant grows",
    "Còn 50 XP để lên Cấp 2": "50 XP to reach Level 2",
    "Tiến độ phát triển của cây": "Plant growth progress",
    "Huy hiệu chăm chỉ": "Study badges",
    "Bắt đầu hành trình": "Starting the journey",
    "Chuỗi 3 ngày": "3-day streak", "Chuỗi 7 ngày": "7-day streak", "Chuỗi 30 ngày": "30-day streak",
    "Tập trung 5 giờ": "5 hours of focus", "Tập trung 10 giờ": "10 hours of focus",
    "50 bài hoàn thành": "50 assignments done", "100 bài hoàn thành": "100 assignments done",
    "Tân binh": "Rookie", "Chăm chỉ": "Diligent", "Siêu năng suất": "Super productive", "Học bá": "Top student", "Bậc thầy": "Master", "Huyền thoại": "Legend",
    "Bảng xếp hạng": "Leaderboard",
    "So sánh XP trong tuần hoặc tháng hiện tại.": "Compare XP this week or month.",
    "Xếp hạng": "Ranking",
    "Bạn bè": "Friends",
    "Thành viên lớp": "Class members",
    "Thời gian": "Period",
    "Tuần này": "This week",
    "Tháng này": "This month",
    "Bạn": "You",
    "Bạn học": "Student",
    "Đang tải bảng xếp hạng…": "Loading leaderboard…",
    "Kết bạn để cùng xem thứ hạng nhé.": "Add friends to compare rankings.",
    "Chọn lớp có thành viên để xem thứ hạng.": "Pick a class with members to see rankings.",
    "XP: 10 điểm mỗi bài hoàn thành và 1 điểm mỗi 5 phút tập trung.": "XP: 10 points per finished assignment and 1 point per 5 minutes of focus.",
    "Nhiệm vụ nhận XP": "XP quests",
    "Hoàn thành nhiệm vụ để tăng điểm bảng xếp hạng và giúp cây lớn nhanh hơn.": "Complete quests to climb the leaderboard and grow your plant faster.",
    "Hằng ngày": "Daily", "Hằng tuần": "Weekly", "Thành tựu": "Achievements",
    "Mời bạn nhận thưởng": "Invite friends, earn rewards",
    "Chia sẻ mã giới thiệu của bạn. Khi bạn bè nhập mã, cả hai cùng nhận +50 XP.": "Share your referral code. When a friend enters it, you both get +50 XP.",
    "Mã giới thiệu của bạn": "Your referral code",
    "Sao chép mã": "Copy code",
    "Bạn nhận thưởng cho tối đa 10 lời mời.": "You earn rewards for up to 10 invites.",
    "Nhập mã bạn bè đã gửi": "Enter the code your friend sent",
    "Mã gồm 8 ký tự": "8-character code",
    "Nhận thưởng": "Claim reward",
    "Mỗi tài khoản chỉ nhập một mã.": "Each account can enter one code.",
    "Bạn đã nhập mã giới thiệu và nhận +50 XP.": "You entered a referral code and received +50 XP.",
    "Đã sao chép mã giới thiệu.": "Referral code copied.",
    "Mã giới thiệu gồm 8 ký tự (chữ in hoa và số).": "A referral code has 8 characters (capital letters and digits).",
    "Bạn đã nhập mã giới thiệu rồi.": "You've already entered a referral code.",
    "Bạn không thể nhập mã của chính mình.": "You can't enter your own code.",
    "Mã giới thiệu không tồn tại.": "That referral code doesn't exist.",
    "Mã giới thiệu không hợp lệ.": "Invalid referral code.",
    // Friends / chat
    "Kết nối bạn học": "Connect with study buddies",
    "Kết bạn bằng ID": "Add a friend by ID",
    "Nhập ID tài khoản": "Enter account ID",
    "Gửi lời mời": "Send invite",
    "Lời mời đến": "Incoming invites",
    "Lời mời đã gửi": "Sent invites",
    "Chưa có lời mời mới.": "No new invites.",
    "Chưa gửi lời mời nào.": "No invites sent.",
    "Danh sách bạn bè đang trống.": "Your friend list is empty.",
    "Chấp nhận": "Accept",
    "Từ chối": "Decline",
    "Hủy lời mời": "Cancel invite",
    "Hủy kết bạn": "Unfriend",
    "Nhắn tin": "Message",
    "NHẮN TIN": "MESSAGES",
    "Tin nhắn": "Messages",
    "Chỉ gửi được tin nhắn văn bản, không gửi ảnh hoặc video.": "Text messages only — no photos or videos.",
    "Nhập tin nhắn...": "Type a message...",
    "Chưa có tin nhắn. Hãy gửi lời chào đầu tiên!": "No messages yet. Say hello!",
    "Gửi": "Send",
    "ID tài khoản của bạn dùng để tìm và kết bạn.": "Your account ID is used to find and add friends.",
    "Sao chép ID": "Copy ID",
    // Analytics
    "NHÌN LẠI HÀNH TRÌNH HỌC TẬP": "LOOK BACK AT YOUR JOURNEY",
    "Thống kê học tập": "Study analytics",
    "Xem môn học nổi bật và thời lượng bạn học mỗi ngày.": "See your top subjects and how long you study each day.",
    "Môn hoàn thành nhiều nhất": "Most completed subject",
    "Môn nào chiếm nhiều nhất trong số bài đã xong?": "Which subject makes up most of your finished work?",
    "Số bài hoàn thành theo môn": "Completed assignments by subject",
    "Tỷ lệ bài hoàn thành theo môn": "Completion share by subject",
    "Biểu đồ quạt bài hoàn thành theo môn": "Pie chart of completed assignments by subject",
    "Thời gian mở app mỗi ngày": "Daily app time",
    "Thời gian mở app hôm nay": "App time today",
    "Thời gian ứng dụng đang mở và hiển thị trong 7 ngày gần nhất.": "Time the app was open and visible over the last 7 days.",
    "Thời gian tập trung": "Focus time",
    "Phân tích học tập": "Study insights",
    "Điểm nổi bật": "Highlights",
    // Profile
    "GÓC NHỎ CỦA RIÊNG BẠN": "YOUR OWN CORNER",
    "Một chút về bạn và hành trình học tập của mình.": "A little about you and your study journey.",
    "Thay đổi ảnh đại diện": "Change profile picture",
    "Thay ảnh đại diện": "Change profile picture",
    "Tham gia từ": "Member since",
    "Bài tập hoàn thành": "Assignments completed",
    "Dữ liệu lưu trên thiết bị này": "Data stored on this device",
    "Xuất dữ liệu": "Export data",
    "Nhập dữ liệu": "Import data",
    "Nhắc lịch": "Reminders",
    "Gói thành viên": "Membership",
    "GÓI THÀNH VIÊN": "MEMBERSHIP",
    "Bạn muốn nâng cấp gói?": "Want to upgrade your plan?",
    "Xem gói Pro": "View Pro plan",
    "Miễn phí": "Free",
    "Tất cả công cụ đều miễn phí": "All tools are free",
    "Bạn đang dùng gói miễn phí.": "You're on the free plan.",
    "Tối đa 5 lớp": "Up to 5 classes",
    "Tạo lớp không giới hạn": "Unlimited classes",
    "Đăng ảnh không giới hạn": "Unlimited photo posts",
    "5 ảnh và 1 video mỗi tháng": "5 photos and 1 video per month",
    "30 ảnh và 5 video mỗi tháng": "30 photos and 5 videos per month",
    "15 video mỗi tháng": "15 videos per month",
    "/ tháng": "/ month",
    "/ mãi mãi": "/ forever",
    "7 ngày": "7 days",
    "Chuyển sang Miễn phí": "Switch to Free",
    "Chuyển sang Pro": "Switch to Pro",
    "Chuyển sang Business": "Switch to Business",
    "Mua Pro · 49.000đ/tháng": "Buy Pro · 49,000đ/month",
    "Mua Business · 79.000đ/tháng": "Buy Business · 79,000đ/month",
    "Giá và quyền lợi được hiển thị trước; thanh toán trực tuyến chưa khả dụng trong ứng dụng.": "Prices and benefits are shown in advance; online payment isn't available in the app yet.",
    "Email": "Email",
    "Tên": "Name",
    "Ngày tạo": "Created",
    "Lịch sử": "History",
    "Hết hạn": "Expires",
    // Admin
    "CHỈ DÀNH CHO QUẢN TRỊ VIÊN": "ADMINISTRATORS ONLY",
    "Xem tài khoản đã đăng nhập, lớp học đã tạo và gói đang dùng.": "View signed-in accounts, classes created and plans in use.",
    "Làm mới dữ liệu": "Refresh data",
    "Tài khoản đã đăng nhập": "Signed-in accounts",
    "Gói đã mua": "Purchased plans",
    "Lọc theo email hoặc tên": "Filter by email or name",
    "Lọc theo email hoặc tên...": "Filter by email or name...",
    "Lọc theo gói": "Filter by plan",
    "Tất cả gói": "All plans",
    "Lớp học theo tài khoản tạo": "Classes by creator",
    "Tài khoản tạo lớp": "Class creator",
    "Số lần": "Count",
    "Đăng nhập gần nhất": "Last sign-in",
    "Đăng nhập đầu tiên": "First sign-in",
    "Lịch sử đăng nhập gần đây": "Recent sign-in history",
    "Lịch sử đổi gói": "Plan change history",
    "Nguồn": "Source",
    "Trạng thái": "Status",
    "Gói": "Plan",
    "Mục quản trị": "Admin section",
    "Chưa tải dữ liệu.": "Data not loaded.",
    // Misc
    "Cập nhật": "Update",
    "Lưu trữ": "Storage",
    "Kết thúc": "End",
    "Lịch học": "Schedule",
    "Điểm nổi bật": "Highlights",
    "Môn có điểm cao nhất là môn được làm nhiều nhất.": "The top subject is the one you completed most.",
    "Môn học / hoạt động": "Subject / activity",
    "Hạng 1/1": "Rank 1/1",
    "Cấp 1": "Level 1",
    "Cấp 1 · Tân binh": "Level 1 · Rookie",
    "0 phút": "0 min", "0 bài": "0 tasks", "0/0 đã xong": "0/0 done", "0 bạn đã tham gia": "0 friends joined",
    "Dữ liệu được lưu cục bộ và đồng bộ qua Firebase.": "Data is stored locally and synced through Firebase.",
    "Bài tập, hồ sơ và phiên tập trung được đồng bộ riêng theo tài khoản. Nếu mất kết nối, dữ liệu mới vẫn lưu trên thiết bị và sẽ đồng bộ khi có mạng. Nhắc hạn hoạt động khi Học Tốt đang mở.": "Assignments, profile and focus sessions sync privately per account. If you go offline, new data stays on your device and syncs when you're back online. Deadline reminders work while Học Tốt is open.",
    "Firestore từ chối thao tác. Hãy kiểm tra Firestore Rules theo hướng dẫn trong README.": "Firestore rejected the action. Check your Firestore Rules as described in the README.",
    "Không kết nối được Firestore. Kiểm tra mạng rồi thử lại.": "Couldn't reach Firestore. Check your connection and try again.",
    "Đã cập nhật trạng thái bài tập.": "Assignment status updated.",
    "Đã xóa bài tập của lớp.": "Class assignment deleted.",
    "Đánh dấu hoàn thành": "Mark as done",
    "Đánh dấu đã xong": "Mark as done",
    "Đã hoàn thành": "Completed",
    "Chưa hoàn thành": "Not completed",
    "Xóa bài": "Delete assignment"
  };

  Object.assign(EN, {
    // ---- app.js: subjects, dashboard, charts
    "Thêm bài": "Add task",
    "Chưa có tiến độ môn học": "No subject progress yet",
    "Thêm bài tập và chọn môn để theo dõi tại đây.": "Add assignments and pick a subject to track them here.",
    "Hành trình của bạn bắt đầu từ đây": "Your journey starts here",
    "Hoạt động sẽ xuất hiện khi bạn thêm hoặc hoàn thành bài tập.": "Activity will appear when you add or finish assignments.",
    "Hoàn thành bài tập để xem tỷ lệ theo môn.": "Finish assignments to see the share by subject.",
    "Chưa có bài tập hoàn thành.": "No completed assignments yet.",
    "Chưa có bài tập hoàn thành để thống kê": "No completed assignments to chart yet",
    "Thời gian mở ứng dụng mỗi ngày trong 7 ngày gần nhất": "Daily app time over the last 7 days",
    "Bạn đã duy trì nhịp học trong 7 ngày vừa qua. Tiếp tục nhé!": "You've kept a steady study rhythm over the last 7 days. Keep going!",
    "Lưu thay đổi": "Save changes",
    "Đang thực hiện": "In progress",
    "Hạn hôm nay": "Due today",
    "Tạm dừng": "Pause",
    "Bạn đang tập trung. Cứ bình tĩnh làm từng bước.": "You're focusing. Stay calm and take it one step at a time.",
    "Đồng hồ tạm dừng khi bạn rời khỏi tab.": "The timer pauses when you leave the tab.",
    "Bạn chưa có lớp học để xếp hạng.": "You have no class to rank yet.",
    "Không thể tải bảng xếp hạng.": "Couldn't load the leaderboard.",
    // plan labels / notifications
    "TẤT CẢ CÔNG CỤ · MIỄN PHÍ": "ALL TOOLS · FREE",
    "HỌC TỐT BUSINESS": "HỌC TỐT BUSINESS", "HỌC TỐT PRO": "HỌC TỐT PRO",
    "GÓI HIỆN TẠI: MIỄN PHÍ": "CURRENT PLAN: FREE",
    "Học Tốt Business": "Học Tốt Business", "Học Tốt Pro": "Học Tốt Pro",
    "Học Tốt Pro · Quyền truy cập miễn phí": "Học Tốt Pro · Free access",
    "Gói miễn phí": "Free plan",
    "Tài khoản Firebase": "Firebase account",
    "Đồng bộ riêng qua Firebase": "Private sync via Firebase",
    "Đang dùng Pro": "Using Pro", "Đang dùng Business": "Using Business", "Đang dùng Miễn phí": "Using Free",
    "Email bill12122013@gmail.com có thể chuyển đổi giữa các gói miễn phí; không phát sinh thanh toán.": "bill12122013@gmail.com can switch between plans for free; no payment is made.",
    "Đang bật trên trình duyệt": "Enabled in this browser",
    "Tắt thông báo": "Turn off notifications",
    "Đã nhận": "Claimed",
    "Pro": "Pro", "Business": "Business",
    // sync status
    "Đã đồng bộ": "Synced", "Đang đồng bộ": "Syncing", "Ngoại tuyến": "Offline", "Lỗi đồng bộ": "Sync error", "Chưa kết nối": "Not connected",
    "Đang lưu trên thiết bị; chờ đồng bộ": "Saved on device; waiting to sync",
    // admin
    "Mặc định": "Default", "Mua / cấp gói": "Purchase / grant", "Tài khoản quản trị (miễn phí)": "Admin account (free)",
    "Đang hoạt động": "Active", "Đang xóa": "Deleting", "Không giới hạn / không áp dụng": "Unlimited / not applicable",
    "Đang tải dữ liệu...": "Loading data...", "Chưa có dữ liệu.": "No data yet.",
    "Firestore từ chối đọc dữ liệu quản trị. Hãy publish Firestore Rules mới và đăng nhập bằng tài khoản quản trị đã xác thực.": "Firestore refused to read admin data. Publish the latest Firestore Rules and sign in with a verified admin account.",
    "Không thể tải dữ liệu quản trị. Kiểm tra kết nối rồi thử lại.": "Couldn't load admin data. Check your connection and try again.",
    // classes (auth.js)
    "Đang tải lớp học…": "Loading classes…", "Đang tải thông tin lớp…": "Loading class info…",
    "Lớp này không còn tồn tại.": "This class no longer exists.", "Lớp học này không còn tồn tại.": "This class no longer exists.",
    "Xóa khỏi danh sách": "Remove from list",
    "Lớp đang được xóa. Chủ lớp có thể tiếp tục thao tác xóa.": "The class is being deleted. The owner can continue the deletion.",
    "Mã mời tham gia lớp": "Class invite code", "Mở lớp": "Open class",
    "Chọn thành viên nhận quyền chủ lớp": "Pick the member to become owner", "Chọn người nhận quyền chủ lớp": "Pick the new owner",
    "Nhường chủ lớp": "Transfer ownership", "Rời lớp": "Leave class", "Vừa xong": "Just now",
    "Ảnh được chia sẻ với lớp": "Photo shared with the class", "Video được chia sẻ với lớp": "Video shared with the class",
    "Theo dõi tiến độ hoàn thành của từng thành viên.": "Track each member's completion progress.",
    "Đánh dấu hoàn thành khi bạn đã làm xong bài.": "Mark it done when you've finished.",
    "Giao bài đầu tiên cho các thành viên trong lớp.": "Assign the first task to class members.",
    "Chủ lớp chưa giao bài nào.": "The owner hasn't assigned anything yet.",
    "Đã xong · Bỏ chọn": "Done · Undo", "Đã hoàn thành · Bỏ đánh dấu": "Completed · Unmark",
    "Xem trước ảnh sẽ đăng": "Preview of the photo to post",
    "Đang tải lên: 0%": "Uploading: 0%",
    "Chưa đăng ảnh lên được": "Couldn't upload the photo",
    "Bạn cần là thành viên lớp mới có thể đăng bài.": "You need to be a class member to post.",
    "Đã xóa bài chia sẻ.": "Shared post deleted.", "Đã chia sẻ với lớp.": "Shared with the class.",
    "Đã tạo lớp học. Chia sẻ mã mời để mọi người tham gia.": "Class created. Share the invite code so others can join.",
    "Bạn đã tham gia lớp học.": "You joined the class.",
    "Mã mời cần gồm đúng 12 ký tự hợp lệ.": "The invite code must be exactly 12 valid characters.",
    "Không tìm thấy lớp học với mã mời này.": "No class found for this invite code.",
    "Bạn đã là thành viên của lớp này.": "You're already a member of this class.",
    "Nhập tên bài trước khi giao.": "Enter a title before assigning.",
    "Đã giao bài cho cả lớp.": "Assigned to the whole class.",
    "Đã sao chép mã mời.": "Invite code copied.",
    "Không thể tự sao chép. Mã đã được chọn, hãy nhấn Ctrl+C.": "Couldn't copy automatically. The code is selected — press Ctrl+C.",
    "Hãy chọn thành viên sẽ nhận quyền chủ lớp.": "Pick the member who will become owner.",
    "Đã chuyển quyền chủ lớp.": "Ownership transferred.", "Bạn đã rời lớp học.": "You left the class.",
    "Hãy nhường quyền chủ lớp cho thành viên khác trước khi rời lớp.": "Transfer ownership to another member before leaving.",
    "Xóa thông báo này khỏi lớp?": "Delete this announcement from the class?",
    "Xóa câu hỏi này khỏi lớp?": "Delete this question from the class?",
    "Xóa bài chia sẻ này khỏi lớp?": "Delete this shared post from the class?",
    "Ảnh cần nhỏ hơn hoặc bằng 10 MB.": "Photos must be 10 MB or smaller.",
    "Video cần nhỏ hơn hoặc bằng 50 MB.": "Videos must be 50 MB or smaller.",
    "Chọn ảnh JPG, PNG, WebP, GIF hoặc video MP4, WebM, MOV.": "Choose a JPG, PNG, WebP or GIF photo, or an MP4, WebM or MOV video.",
    "Gói miễn phí cho phép tạo tối đa 5 lớp. Nâng cấp Pro hoặc Business để tạo lớp không giới hạn.": "The free plan allows up to 5 classes. Upgrade to Pro or Business for unlimited classes.",
    // friends & chat
    "Hãy nhập ID của một tài khoản khác.": "Enter the ID of another account.",
    "Không tìm thấy tài khoản với ID này.": "No account found with this ID.",
    "Hai bạn đã là bạn bè.": "You're already friends.",
    "Bạn đã gửi lời mời cho tài khoản này.": "You've already sent this account an invite.",
    "Tài khoản này đã gửi lời mời cho bạn. Hãy chấp nhận trong danh sách lời mời.": "This account already invited you. Accept it in your invites list.",
    "Không tìm thấy hồ sơ tài khoản của bạn.": "Couldn't find your account profile.",
    "Đã hủy kết bạn.": "Friend removed.", "Đã xóa lời mời kết bạn.": "Friend invite removed.", "Đã gửi lời mời kết bạn.": "Friend invite sent.",
    "Đã sao chép ID tài khoản.": "Account ID copied.",
    "Không thể tự sao chép ID. Hãy chọn và sao chép ID trong hồ sơ.": "Couldn't copy the ID automatically. Select and copy it in your profile.",
    "Tin nhắn tối đa 1000 ký tự.": "Messages can be up to 1000 characters.",
    "Không gửi được tin nhắn. Kiểm tra đồng hồ thiết bị và Firestore Rules.": "Couldn't send the message. Check your device clock and Firestore Rules.",
    "Không thể gửi tin nhắn. Thử lại sau.": "Couldn't send the message. Try again later.",
    "Không thể tải tin nhắn. Kiểm tra kết nối rồi thử lại.": "Couldn't load messages. Check your connection and try again.",
    "Firestore từ chối tin nhắn. Hãy publish Firestore Rules mới theo hướng dẫn trong README.": "Firestore rejected the message. Publish the latest Firestore Rules as described in the README.",
    // sync / errors
    "Dữ liệu đồng bộ vượt giới hạn an toàn của Firestore. Hãy giảm dung lượng dữ liệu hoặc ảnh đại diện.": "Sync data exceeds Firestore's safe limit. Reduce your data or profile picture size.",
    "Firestore từ chối truy cập. Hãy kiểm tra Firestore Rules theo hướng dẫn trong README.": "Firestore denied access. Check your Firestore Rules as described in the README.",
    "Firestore Database chưa sẵn sàng. Hãy tạo database và publish Firestore Rules theo hướng dẫn trong README.": "Firestore Database isn't ready. Create the database and publish Firestore Rules as described in the README.",
    "Không có kết nối tới Firestore. Dữ liệu vẫn được lưu trên thiết bị và sẽ thử đồng bộ lại.": "No connection to Firestore. Data is still saved on your device and will sync again later.",
    "Dữ liệu đồng bộ vượt giới hạn Firestore. Hãy giảm dung lượng dữ liệu hoặc ảnh đại diện.": "Sync data exceeds the Firestore limit. Reduce your data or profile picture size.",
    "Không thể đồng bộ Firestore. Kiểm tra cấu hình và quyền truy cập rồi thử lại.": "Couldn't sync with Firestore. Check configuration and permissions, then try again.",
    "Firestore từ chối thao tác. Hãy publish Firestore Rules mới theo hướng dẫn trong README.": "Firestore rejected the action. Publish the latest Firestore Rules as described in the README.",
    "Firestore từ chối đổi gói. Hãy publish Firestore Rules mới theo hướng dẫn trong README.": "Firestore rejected the plan change. Publish the latest Firestore Rules as described in the README.",
    "Không kết nối được Firestore. Gói chưa được thay đổi; hãy thử lại.": "Couldn't reach Firestore. The plan wasn't changed; please retry.",
    "Không thể cập nhật gói tài khoản. Hãy thử lại.": "Couldn't update the account plan. Please retry.",
    "Không thể tải bảng xếp hạng. Kiểm tra kết nối và Firestore Rules.": "Couldn't load the leaderboard. Check your connection and Firestore Rules.",
    "Không thể tải dữ liệu tài khoản. Kiểm tra kết nối rồi tải lại trang.": "Couldn't load account data. Check your connection and reload the page.",
    "Không thể kiểm tra gói đã lưu khi ngoại tuyến; đang hiển thị lựa chọn gần nhất.": "Can't verify the saved plan while offline; showing the latest choice.",
    "Firestore từ chối đọc gói tài khoản. Hãy publish Firestore Rules mới; tạm thời dùng gói Miễn phí.": "Firestore refused to read the account plan. Publish the latest Rules; using the Free plan for now.",
    "Không đọc được gói đã lưu; tạm thời dùng gói Miễn phí.": "Couldn't read the saved plan; using the Free plan for now.",
    "Không thể đăng xuất. Thử lại nhé.": "Couldn't sign out. Please try again.",
    "Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.": "Too many attempts. Wait a moment and try again.",
    "Không kết nối được Firebase. Kiểm tra mạng rồi thử lại.": "Couldn't reach Firebase. Check your connection and try again.",
    "Phương thức đăng nhập này chưa được bật trong Firebase Authentication.": "This sign-in method isn't enabled in Firebase Authentication.",
    "Email này đã được dùng với phương thức đăng nhập khác. Hãy kiểm tra nhà cung cấp đăng nhập trong Firebase.": "This email is already used with another sign-in method. Check the providers in Firebase.",
    "Trình duyệt đã chặn cửa sổ Google. Hãy cho phép cửa sổ bật lên rồi thử lại.": "Your browser blocked the Google window. Allow pop-ups and try again.",
    "Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.": "You closed the Google sign-in window before finishing.",
    "Yêu cầu đăng nhập Google đã bị hủy. Thử lại nhé.": "The Google sign-in request was cancelled. Please try again.",
    "Firebase Authentication chưa được khởi tạo cho dự án. Kiểm tra Firebase Console → Authentication.": "Firebase Authentication isn't set up for this project. Check Firebase Console → Authentication.",
    "Tên miền hiện tại chưa được thêm vào Firebase Authentication → Authorized domains.": "This domain isn't added to Firebase Authentication → Authorized domains.",
    "Firebase apiKey chưa hợp lệ. Kiểm tra cấu hình trong firebase-config.js.": "The Firebase apiKey is invalid. Check firebase-config.js.",
    "Không thể xác thực lúc này. Kiểm tra cấu hình Firebase và thử lại.": "Couldn't authenticate right now. Check your Firebase configuration and try again.",
    // data / profile / tasks toasts (app.js)
    "Không thể lưu dữ liệu trên thiết bị này. Kiểm tra dung lượng trình duyệt nhé.": "Couldn't save data on this device. Check your browser storage.",
    "Đã xuất dữ liệu học tập.": "Study data exported.",
    "File dữ liệu quá lớn (tối đa 10 MB).": "The data file is too large (10 MB max).",
    "Định dạng file dữ liệu không hợp lệ.": "Invalid data file format.",
    "Nhập dữ liệu sẽ thay thế dữ liệu hiện tại trên thiết bị này. Bạn muốn tiếp tục không?": "Importing will replace the current data on this device. Continue?",
    "Đã nhập dữ liệu thành công.": "Data imported successfully.",
    "File dữ liệu không hợp lệ hoặc không thể đọc được.": "The data file is invalid or unreadable.",
    "Không thể đọc file dữ liệu.": "Couldn't read the data file.",
    "Dữ liệu trên thiết bị đã được gắn với tài khoản bạn vừa đăng nhập.": "Data on this device is now linked to the account you just signed in with.",
    "Không tìm thấy hồ sơ cũ khớp email này; dữ liệu cũ được giữ nguyên để tránh trộn tài khoản.": "No old profile matches this email; old data was left untouched to avoid mixing accounts.",
    "Không thể lưu phiên tập trung. Thử lại sau nhé.": "Couldn't save the focus session. Try again later.",
    "Học Tốt · Hoàn thành phiên tập trung": "Học Tốt · Focus session complete",
    "Phiên tập trung đã kết thúc nhưng không thể phát âm báo.": "The focus session ended but the sound couldn't play.",
    "Đã chuyển bài tập về danh sách cần làm.": "Assignment moved back to your to-do list.",
    "Đã xóa bài tập.": "Assignment deleted.",
    "Trình duyệt này chưa hỗ trợ thông báo.": "This browser doesn't support notifications.",
    "Thông báo cần HTTPS hoặc localhost để hoạt động.": "Notifications need HTTPS or localhost to work.",
    "Đã tắt nhắc bài trên thiết bị này.": "Reminders turned off on this device.",
    "Bạn đã chặn thông báo. Hãy bật lại trong cài đặt trình duyệt.": "You blocked notifications. Turn them back on in your browser settings.",
    "Học Tốt · Đã bật thông báo": "Học Tốt · Notifications on",
    "Bạn sẽ nhận nhắc bài khi Học Tốt đang mở.": "You'll get reminders while Học Tốt is open.",
    "Không thể gửi thông báo hệ thống trên trình duyệt này.": "Couldn't send system notifications in this browser.",
    "Đã bật nhắc bài khi bạn mở Học Tốt.": "Reminders are on while Học Tốt is open.",
    "Bạn chưa cấp quyền thông báo.": "You haven't granted notification permission.",
    "Không thể bật thông báo trên trình duyệt này.": "Couldn't enable notifications in this browser.",
    "Học Tốt · Bài tập đến hạn hôm nay": "Học Tốt · Assignments due today",
    "Học Tốt · Bài tập sắp đến hạn": "Học Tốt · Assignments due soon",
    "Không thể gửi thông báo. Hãy kiểm tra quyền thông báo của trình duyệt.": "Couldn't send the notification. Check your browser's notification permission.",
    "Không thể xử lý ảnh đại diện.": "Couldn't process the profile picture.",
    "Ảnh đại diện đã được thu nhỏ và lưu trên thiết bị.": "Profile picture resized and saved on this device.",
    "Không thể đọc ảnh đại diện.": "Couldn't read the profile picture.",
    "Ảnh cần ở định dạng JPG, PNG, WebP hoặc GIF.": "The picture must be JPG, PNG, WebP or GIF.",
    "Ảnh đại diện cần nhỏ hơn 1 MB.": "The profile picture must be under 1 MB.",
    "Đã cập nhật bài tập.": "Assignment updated.",
    "Đã thêm bài tập vào kế hoạch của bạn.": "Assignment added to your plan.",
    "Không thể lưu bài tập. Thử lại nhé.": "Couldn't save the assignment. Please retry.",
    "Thanh toán gói Pro chưa khả dụng trong ứng dụng.": "Pro plan payment isn't available in the app yet.",
    "Thanh toán gói Business chưa khả dụng trong ứng dụng.": "Business plan payment isn't available in the app yet.",
    "Đã xóa tiết học.": "Class period deleted.",
    "Giờ kết thúc phải sau giờ bắt đầu.": "The end time must be after the start time.",
    "Đã cập nhật tiết học.": "Class period updated.",
    "Đã thêm tiết học vào thời khóa biểu.": "Class period added to your timetable.",
    "Đã hết lượt đăng": "Post limit reached",
    "Bạn đã dùng hết lượt đăng ảnh của gói Business trong tháng này.": "You've used all photo posts of the Business plan this month.",
    "Bạn đã dùng hết lượt đăng video của gói Business trong tháng này.": "You've used all video posts of the Business plan this month."
  });
  Object.assign(EN, {
    "Xóa lớp": "Delete class",
    "Không thể tạo mã giới thiệu.": "Couldn't create a referral code.",
    "Thứ Hai": "Monday", "Thứ Ba": "Tuesday", "Thứ Tư": "Wednesday", "Thứ Năm": "Thursday", "Thứ Sáu": "Friday", "Thứ Bảy": "Saturday"
  });
  Object.assign(EN, {
    // nav + pages
    "Sổ tay": "Notebook", "Đề kiểm tra": "Exams", "Thú cưng": "Pets", "Báo cáo tuần": "Weekly report", "Mới": "New",
    "Sổ tay học tập": "Study notebook", "Thú cưng học tập": "Study pets",
    "GHI CHÚ THEO MÔN": "NOTES BY SUBJECT", "LUYỆN TẬP VÀ TỰ KIỂM TRA": "PRACTICE AND SELF-TESTING",
    "HỌC MỖI NGÀY, THÚ CƯNG LỚN LÊN": "STUDY DAILY, YOUR PET GROWS", "MỖI CHỦ NHẬT": "EVERY SUNDAY",
    "Ghi chú, công thức và hình ảnh cho từng môn, gắn với bài tập của bạn.": "Notes, formulas and images for each subject, linked to your assignments.",
    "Tự tạo đề trắc nghiệm và tự luận, làm bài có đồng hồ đếm ngược và xem thống kê điểm.": "Build multiple-choice and essay exams, take them with a countdown timer and review score stats.",
    "Dùng XP để mở khóa thú cưng, trang trí phòng riêng và chăm bằng cách học mỗi ngày.": "Spend XP to unlock pets, decorate your own room and care for them by studying every day.",
    "Báo cáo học tập tuần": "Weekly study report",
    "Nhìn lại một tuần học và nhận gợi ý cải thiện cho tuần sau.": "Look back on your week and get tips for next week.",
    "＋ Ghi chú mới": "＋ New note", "＋ Tạo đề mới": "＋ New exam",
    // notebook
    "Tìm trong ghi chú...": "Search notes...", "Tìm trong ghi chú": "Search notes", "Lọc theo môn": "Filter by subject",
    "Tất cả môn": "All subjects", "Không tìm thấy ghi chú": "No notes found", "Chưa có ghi chú": "No notes yet",
    "Tạo ghi chú đầu tiên cho môn học của bạn.": "Create your first note for a subject.",
    "Chọn hoặc tạo ghi chú": "Pick or create a note",
    "Hỗ trợ công thức ($x^2$), hình ảnh và gắn với bài tập.": "Supports formulas ($x^2$), images and linking to assignments.",
    "Bài tập đã xóa": "Deleted assignment", "Sửa": "Edit", "Ghi chú trống.": "Empty note.",
    "Tiêu đề ghi chú": "Note title", "Gắn với bài tập": "Link to assignment", "Không gắn bài tập": "No linked assignment",
    "Định dạng": "Formatting", "In đậm": "Bold", "In nghiêng": "Italic", "Tiêu đề": "Heading", "Danh sách": "List", "• Danh sách": "• List",
    "Công thức trong dòng": "Inline formula", "Công thức riêng dòng": "Block formula", "Công thức mẫu": "Sample formulas", "Σ Công thức mẫu": "Σ Sample formulas",
    "Phân số": "Fraction", "Căn bậc hai": "Square root", "Lũy thừa": "Power", "Chỉ số dưới": "Subscript", "Tổng": "Sum", "Tích phân": "Integral",
    "Giới hạn": "Limit", "Phương trình bậc hai": "Quadratic formula", "Pi, ≤, ≥, ≠": "Pi, ≤, ≥, ≠", "Vectơ": "Vector",
    "Chèn hình ảnh": "Insert image", "🖼 Chèn ảnh": "🖼 Insert image",
    "Nội dung ghi chú": "Note content", "Viết ghi chú... Dùng $x^2$ cho công thức, # cho tiêu đề, - cho danh sách.": "Write a note... Use $x^2$ for formulas, # for headings, - for lists.",
    "Xem trước": "Preview", "Lưu ghi chú": "Save note", "Hủy": "Cancel", "Bỏ lọc": "Clear filter", "Ghi chú của bài tập": "Notes for this assignment", "Ghi chú": "Notes",
    "Không có tiêu đề": "Untitled",
    "Hãy nhập tiêu đề hoặc nội dung ghi chú.": "Enter a title or some content for the note.",
    "Đã lưu ghi chú.": "Note saved.", "Đã xóa ghi chú.": "Note deleted.",
    "Chưa đăng ảnh lên được": "Couldn't upload the image",
    // exams
    "Đề của bạn": "Your exams", "Tạo đề, làm bài trong thời gian giới hạn và xem lại kết quả.": "Create exams, take them against the clock and review your results.",
    "Chưa có đề kiểm tra": "No exams yet", "Nhấn “Tạo đề mới” để soạn câu hỏi trắc nghiệm và tự luận.": "Press “New exam” to write multiple-choice and essay questions.",
    "Làm bài": "Take exam", "(chưa chấm tự luận)": "(essays not graded)",
    "Thống kê điểm": "Score statistics", "Lần làm bài": "Attempts", "Điểm trung bình": "Average score", "Điểm cao nhất": "Highest score", "Lần gần nhất": "Latest attempt",
    "Biểu đồ điểm các lần làm bài gần nhất": "Chart of recent exam scores",
    "Lịch sử làm bài": "Exam history", "Các lần làm bài gần nhất.": "Your most recent attempts.",
    "Chưa có lần làm bài nào": "No attempts yet", "Điểm và thống kê sẽ xuất hiện sau khi bạn nộp bài.": "Scores and stats will appear after you submit an exam.",
    "Thời gian làm": "Time taken", "Xem": "View", "Về danh sách đề": "Back to exams", "Làm lại": "Retake",
    "Tạo đề kiểm tra": "Create an exam", "Sửa đề kiểm tra": "Edit exam",
    "Câu trắc nghiệm được chấm tự động; câu tự luận bạn tự chấm sau khi nộp.": "Multiple-choice questions are graded automatically; you grade essays yourself after submitting.",
    "Tên đề": "Exam name", "Ví dụ: Kiểm tra 15 phút - Hàm số": "e.g. 15-minute quiz – Functions", "Thời gian (phút)": "Time (minutes)",
    "Trắc nghiệm": "Multiple choice", "Tự luận": "Essay", "Nội dung câu hỏi (hỗ trợ công thức $x^2$)": "Question text (formulas like $x^2$ supported)",
    "Đáp án đúng": "Correct answer", "Đáp án đúng:": "Correct answer:", "Xóa đáp án": "Remove option", "＋ Thêm đáp án": "＋ Add option",
    "Giải thích đáp án (không bắt buộc)": "Explain the answer (optional)", "Đáp án mẫu / thang điểm để đối chiếu khi tự chấm": "Model answer / rubric to compare against when self-grading",
    "Điểm": "Points", "Xóa câu": "Remove question", "＋ Câu trắc nghiệm": "＋ Multiple-choice question", "＋ Câu tự luận": "＋ Essay question", "Lưu đề": "Save exam",
    "Hãy nhập tên đề.": "Enter an exam name.", "Đề cần ít nhất 1 câu hỏi.": "An exam needs at least 1 question.", "Mỗi đề tối đa 100 câu hỏi.": "Each exam can have up to 100 questions.",
    "Đã lưu đề kiểm tra.": "Exam saved.", "Hủy làm bài": "Abandon exam", "Nộp bài": "Submit",
    "Viết câu trả lời của bạn...": "Write your answer...",
    "Bạn đang có một bài làm dở. Bắt đầu đề mới sẽ hủy bài đó. Tiếp tục?": "You have an unfinished exam. Starting a new one will discard it. Continue?",
    "Hết giờ! Bài làm đã được nộp tự động.": "Time's up! Your exam was submitted automatically.", "Đã nộp bài.": "Exam submitted.",
    "Chưa trả lời": "Not answered", "Bài làm của bạn:": "Your answer:", "Đáp án mẫu:": "Model answer:", "Tự chấm": "Self-grade", "Tự chấm điểm": "Self-grading",
    "Chưa đạt": "Not met", "Một phần": "Partial", "Đạt": "Met", "Trắc nghiệm đúng": "Multiple choice correct",
    "Điểm đang tạm tính: câu tự luận chưa được chấm. Hãy tự chấm bên dưới.": "Score is provisional: essay questions aren't graded yet. Grade them below.",
    "Đề này đã bị xóa nên không xem lại chi tiết được.": "This exam was deleted, so details can't be reviewed.",
    "Xóa lần làm bài này khỏi lịch sử?": "Delete this attempt from your history?", "Hủy bài làm này? Câu trả lời sẽ không được lưu.": "Abandon this exam? Your answers won't be saved.",
    "Đáp án": "Answer",
    // pets
    "Phổ thông": "Common", "Hiếm": "Rare", "Sử thi": "Epic", "Huyền thoại": "Legendary",
    "Gà con": "Chick", "Mèo": "Cat", "Cún": "Dog", "Thỏ": "Rabbit", "Cáo": "Fox", "Gấu trúc": "Panda", "Cánh cụt": "Penguin", "Cú thông thái": "Wise owl",
    "Rồng con": "Baby dragon", "Kỳ lân": "Unicorn", "Rồng vàng": "Golden dragon", "Phượng hoàng": "Phoenix",
    "Chậu cây": "Potted plant", "Giá sách": "Bookshelf", "Tranh treo tường": "Wall picture", "Đèn học": "Desk lamp", "Đồng hồ": "Clock", "Cửa sổ": "Window",
    "Giường thú cưng": "Pet bed", "Gấu bông": "Teddy bear", "Cuộn len": "Yarn ball",
    "Kem sữa": "Cream", "Hoa anh đào": "Cherry blossom", "Bầu trời": "Sky", "Rừng xanh": "Green forest", "Đêm sao": "Starry night",
    "Mới đến": "Newcomer", "Nhỏ": "Little", "Lớn lên": "Growing", "Trưởng thành": "Grown-up", "Thần thú": "Mythic",
    "Phòng của bạn": "Your room", "Học mỗi ngày để thú cưng lớn lên. XP đã dùng không làm giảm thứ hạng thi đua.": "Study every day so your pet grows. Spent XP doesn't lower your leaderboard rank.",
    "Bộ sưu tập thú cưng": "Pet collection", "Trang trí phòng": "Decorate your room", "Mua đồ nội thất và hình nền bằng XP.": "Buy furniture and wallpapers with XP.",
    "Mở khóa thú cưng đầu tiên bên dưới 🐣": "Unlock your first pet below 🐣", "Tên thú cưng": "Pet name",
    "Đang nuôi": "Current pet", "Chọn nuôi": "Adopt", "Đang dùng": "In use", "Dùng": "Use", "Cất đi": "Put away", "Đặt vào phòng": "Place in room",
    "Thú cưng đã đạt cấp tối đa!": "Your pet has reached the maximum stage!",
    "😊 Hôm nay bạn đã học, thú cưng rất vui!": "😊 You studied today, your pet is happy!", "😴 Thú cưng đang chờ bạn học hôm nay.": "😴 Your pet is waiting for you to study today.",
    "Chưa đủ XP. Hoàn thành bài tập và phiên tập trung để kiếm thêm nhé!": "Not enough XP. Finish assignments and focus sessions to earn more!",
    // report
    "Báo cáo tuần này": "This week's report", "Báo cáo tuần vừa qua": "Last week's report", "Báo cáo cũ": "Past report",
    "Tuần trước": "Previous week", "Tuần sau": "Next week",
    "⏱ Tổng thời gian học": "⏱ Total study time", "✅ Số bài đã hoàn thành": "✅ Assignments completed", "📈 Môn học tiến bộ nhất": "📈 Most improved subject",
    "🌟 Ngày học hiệu quả nhất": "🌟 Most productive day", "Phút tập trung mỗi ngày": "Focus minutes per day",
    "Gợi ý cải thiện tuần sau": "Tips for next week", "Dựa trên dữ liệu học tập của bạn.": "Based on your study data.",
    "Bằng tuần trước": "Same as last week", "Chưa có bài hoàn thành trong tuần này": "No assignments completed this week", "Chưa có hoạt động học tập": "No study activity yet",
    "📊 Báo cáo học tập tuần này đã sẵn sàng!": "📊 This week's study report is ready!", "📊 Báo cáo học tập tuần vừa qua đã sẵn sàng!": "📊 Last week's study report is ready!",
    "Học Tốt · Báo cáo tuần": "Học Tốt · Weekly report", "Xem lại một tuần học và nhận gợi ý cho tuần sau.": "Review your week and get tips for next week.",
    "Tuần này bạn chưa dùng Pomodoro. Thử một phiên 25 phút mỗi ngày để lấy lại nhịp.": "You haven't used Pomodoro this week. Try one 25-minute session a day to get back on rhythm.",
    "Tuần học rất ổn! Hãy giữ nhịp này và thử thêm một mục tiêu mới.": "A great week! Keep this pace and try a new goal.",
    "Ngày học": "Study day"
  });
  Object.assign(EN, {
    "Chỉ hỗ trợ ảnh JPEG, PNG, WEBP hoặc GIF.": "Only JPEG, PNG, WEBP or GIF images are supported.",
    "Dung lượng ảnh không được vượt quá 10 MB.": "Images can't be larger than 10 MB.",
    "Không thể kết nối Cloudinary. Kiểm tra mạng rồi thử lại.": "Couldn't reach Cloudinary. Check your connection and try again.",
    "Cloudinary trả về phản hồi không hợp lệ.": "Cloudinary returned an invalid response.",
    "Cloudinary không trả về tệp hợp lệ.": "Cloudinary didn't return a valid file.",
    "Tải tệp lên Cloudinary thất bại.": "The Cloudinary upload failed."
  });
  const POS = { "Trắc nghiệm": "Multiple choice", "Tự luận": "Essay" };
  Object.assign(EN, {
    "Thư viện tài liệu": "Document library", "CHIA SẺ KIẾN THỨC": "SHARE KNOWLEDGE",
    "Tìm, xem và chia sẻ tài liệu học tập với cộng đồng Good Learning.": "Find, view and share study materials with the Good Learning community.",
    "Làm mới": "Refresh", "Đăng tài liệu mới": "Upload a document", "Tài liệu sẽ được công khai ngay sau khi tải lên thành công.": "The document becomes public as soon as the upload succeeds.",
    "Tên tài liệu": "Document title", "Mô tả": "Description", "Chọn môn học": "Choose a subject", "Khối lớp": "Grade", "Chọn khối lớp": "Choose a grade",
    "Lớp 6": "Grade 6", "Lớp 7": "Grade 7", "Lớp 8": "Grade 8", "Lớp 9": "Grade 9", "Lớp 10": "Grade 10", "Lớp 11": "Grade 11", "Lớp 12": "Grade 12",
    "File tài liệu (PDF, tối đa 10 MB)": "Document file (PDF, up to 10 MB)",
    "Chỉ tải lên tài liệu do bạn tạo hoặc có quyền chia sẻ. Không đăng thông tin cá nhân hay tài liệu vi phạm bản quyền.": "Only upload documents you created or have the right to share. Don't post personal information or copyrighted material.",
    "Đăng công khai": "Publish publicly", "Sẵn sàng đăng tài liệu.": "Ready to upload.",
    "Ví dụ: Đề cương ôn tập Toán học kỳ I": "e.g. Maths semester 1 revision outline", "Nội dung chính của tài liệu...": "Main content of the document...",
    "Chưa có mô tả.": "No description.", "Vừa đăng": "Just posted", "Xem tài liệu": "View document", "Tải xuống": "Download",
    "File hiện không khả dụng.": "The file isn't available right now.", "Không tìm thấy tài liệu phù hợp.": "No matching documents found.",
    "Chưa có tài liệu nào. Hãy đăng tài liệu đầu tiên nhé!": "No documents yet. Be the first to upload one!", "Đang tải thư viện...": "Loading library...",
    "Firestore từ chối truy cập. Hãy triển khai Firestore Rules mới.": "Firestore denied access. Deploy the latest Firestore Rules.",
    "Không tải được thư viện. Kiểm tra kết nối hoặc cấu hình Firebase.": "Couldn't load the library. Check your connection or Firebase configuration.",
    "Bạn cần đăng nhập để đăng tài liệu.": "You need to sign in to upload documents.", "Hãy nhập đủ thông tin và chọn file PDF.": "Fill in all fields and choose a PDF file.",
    "Hiện tại chỉ hỗ trợ file PDF.": "Only PDF files are supported for now.", "File phải lớn hơn 0 và không vượt quá 10 MB.": "The file must be larger than 0 and no more than 10 MB.",
    "Đang tải file lên Cloudinary...": "Uploading the file to Cloudinary...",
    "Đăng tài liệu thành công! Tài liệu đã công khai trong thư viện.": "Document uploaded! It's now public in the library.",
    "Firebase từ chối ghi dữ liệu. Kiểm tra Firestore Rules.": "Firebase rejected the write. Check your Firestore Rules.",
    "Đăng tài liệu thất bại. Kiểm tra kết nối và cấu hình Cloudinary rồi thử lại.": "Upload failed. Check your connection and Cloudinary setup, then try again.",
    "Bạn không có quyền xóa tài liệu này.": "You don't have permission to delete this document.", "Đã xóa tài liệu.": "Document deleted.",
    "Không thể xóa tài liệu. Kiểm tra quyền truy cập.": "Couldn't delete the document. Check your permissions."
  });
  Object.assign(EN, {
    "Bước 1/2: đang tải file lên Cloudinary...": "Step 1/2: uploading the file to Cloudinary...",
    "Bước 2/2: đang lưu thông tin tài liệu...": "Step 2/2: saving the document info...",
    "Cloudinary đã nhận file nhưng Firestore từ chối lưu thông tin (permission-denied). Hãy publish firestore.rules mới bằng: firebase deploy --only firestore:rules": "Cloudinary received the file but Firestore refused to save its info (permission-denied). Publish the new firestore.rules with: firebase deploy --only firestore:rules"
  });
  const ACTIONS = {
    "cập nhật lời mời kết bạn": "update the friend invite", "gửi lời mời kết bạn": "send the friend invite",
    "tải thông tin lớp học": "load class info", "tải danh sách thành viên": "load the member list", "tải danh sách lớp": "load the class list",
    "xóa thông báo lớp": "delete the class notice", "tải thông báo lớp": "load class notices", "tải tiến độ bài tập": "load assignment progress",
    "tải trạng thái bài tập": "load assignment status", "tải bài tập của lớp": "load class assignments", "tải bài chia sẻ": "load shared posts",
    "tải bảng thông báo": "load the announcement board", "tải hỏi đáp": "load Q&A", "đăng ảnh hoặc video": "post the photo or video",
    "tạo lớp học": "create the class", "tham gia lớp học": "join the class", "giao bài cho lớp": "assign the work",
    "cập nhật lớp học": "update the class", "trả lời câu hỏi": "answer the question", "đăng thông báo": "post the announcement",
    "gửi câu hỏi": "send the question", "tải thông tin giới thiệu": "load referral info", "tải lời mời đã dùng": "load used invites",
    "tạo mã giới thiệu": "create a referral code", "nhập mã giới thiệu": "enter the referral code",
    "lưu dữ liệu học tập": "save study data", "nhập dữ liệu": "import data"
  };
  const tr = value => translate(value) || value;
  const MEDIA = { "ảnh": "photo", "video": "video" };

  const PATTERNS = [
    [/^(.+) · Lớp (.+) · (.+) · (.+)$/, m => `${m[1]} · Grade ${tr(m[2]) === m[2] ? m[2] : m[2]} · ${m[3]} · ${m[4]}`],
    [/^Lớp (\d+)$/, m => `Grade ${m[1]}`],
    [/^Đã tải (\d+) tài liệu\.$/, m => `Loaded ${m[1]} document${m[1] === "1" ? "" : "s"}.`],
    [/^Xóa tài liệu “(.+)”\?$/, m => `Delete the document “${m[1]}”?`],
    [/^Bài tập: (.+)$/, m => `Assignment: ${m[1]}`],
    [/^Cập nhật (.+)$/, m => `Updated ${m[1]}`],
    [/^Xóa ghi chú “(.+)”\?$/, m => `Delete the note “${m[1]}”?`],
    [/^Bước 1\/2: đang tải file lên Cloudinary: (\d+)%$/, m => `Step 1/2: uploading the file to Cloudinary: ${m[1]}%`],
    [/^Không tải được PDF lên Cloudinary: (.+)$/, m => `Couldn't upload the PDF to Cloudinary: ${m[1]}`],
    [/^Không lưu được thông tin tài liệu: (.+)$/, m => `Couldn't save the document info: ${m[1]}`],
    [/^Dựa trên (\d+) lần làm bài đã lưu\.$/, m => `Based on ${m[1]} saved attempt${m[1] === "1" ? "" : "s"}.`],
    [/^(\d+) câu \((\d+) trắc nghiệm · (\d+) tự luận\)$/, m => `${m[1]} questions (${m[2]} multiple choice · ${m[3]} essay)`],
    [/^(\d+) lần làm · Cao nhất (.+)$/, m => `${m[1]} attempt${m[1] === "1" ? "" : "s"} · Best ${m[2]}`],
    [/^([\d.]+)% · (\d+) lần$/, m => `${m[1]}% · ${m[2]} attempt${m[2] === "1" ? "" : "s"}`],
    [/^(.+) · (\d+) câu$/, m => `${tr(m[1])} · ${m[2]} questions`],
    [/^Câu (\d+) · (Trắc nghiệm|Tự luận)$/, m => `Question ${m[1]} · ${POS[m[2]]}`],
    [/^Câu (\d+) · (Đúng|Sai|Chưa trả lời)$/, m => `Question ${m[1]} · ${{ "Đúng": "Correct", "Sai": "Wrong", "Chưa trả lời": "Not answered" }[m[2]]}`],
    [/^Câu (\d+) · Tự luận \((\d+) điểm\)$/, m => `Question ${m[1]} · Essay (${m[2]} points)`],
    [/^Câu (\d+)$/, m => `Question ${m[1]}`],
    [/^\((\d+) điểm\)$/, m => `(${m[1]} point${m[1] === "1" ? "" : "s"})`],
    [/^Bạn chọn: (.+)$/, m => `You chose: ${m[1]}`],
    [/^Đáp án (\d+|[A-F])$/, m => `Option ${m[1]}`],
    [/^Câu (\d+) chưa có nội dung\.$/, m => `Question ${m[1]} has no text.`],
    [/^Câu (\d+): hãy điền hết các đáp án \(hoặc xóa đáp án thừa\)\.$/, m => `Question ${m[1]}: fill in every option (or remove extra ones).`],
    [/^Câu (\d+): các đáp án không được trùng nhau\.$/, m => `Question ${m[1]}: options must be different.`],
    [/^Bạn còn (\d+) câu chưa trả lời\. Vẫn nộp bài\?$/, m => `You still have ${m[1]} unanswered question${m[1] === "1" ? "" : "s"}. Submit anyway?`],
    [/^Xóa đề “(.+)”\? Lịch sử điểm vẫn được giữ lại\.$/, m => `Delete the exam “${m[1]}”? Your score history is kept.`],
    [/^(\d+) XP khả dụng$/, m => `${m[1]} XP available`],
    [/^([\d.,]+) XP khả dụng$/, m => `${m[1]} XP available`],
    [/^đã học (\d+) ngày kể từ khi nhận nuôi$/, m => `studied ${m[1]} day${m[1] === "1" ? "" : "s"} since adoption`],
    [/^Học thêm (\d+) ngày nữa để lên “(.+)”$/, m => `Study ${m[1]} more day${m[1] === "1" ? "" : "s"} to reach “${tr(m[2])}”`],
    [/^(\d+)\/(\d+) đã mở khóa\. Thú cưng hiếm cần nhiều XP hơn\.$/, m => `${m[1]}/${m[2]} unlocked. Rarer pets cost more XP.`],
    [/^Mở khóa · (\d+) XP$/, m => `Unlock · ${m[1]} XP`],
    [/^Mua · (\d+) XP$/, m => `Buy · ${m[1]} XP`],
    [/^Bạn đã mở khóa (.+?) (\p{Extended_Pictographic}+)!$/u, m => `You unlocked ${tr(m[1])} ${m[2]}!`],
    [/^Đã mua (.+)\.$/, m => `Bought ${tr(m[1])}.`],
    [/^(\d+) (phút|bài) so với tuần trước$/, m => `${m[1]} ${m[2] === "phút" ? "min" : "task" + (m[1] === "1" ? "" : "s")} vs last week`],
    [/^Hoàn thành thêm (\d+) bài so với tuần trước$/, m => `${m[1]} more task${m[1] === "1" ? "" : "s"} completed than last week`],
    [/^Học (\d+)\/7 ngày trong tuần$/, m => `Studied ${m[1]}/7 days this week`],
    [/^Làm nhiều nhất: (\d+) bài$/, m => `Most done: ${m[1]} task${m[1] === "1" ? "" : "s"}`],
    [/^(\d+) bài hoàn thành · (\d+) phút tập trung$/, m => `${m[1]} task${m[1] === "1" ? "" : "s"} done · ${m[2]} min of focus`],
    [/^Còn (\d+) bài tập quá hạn\. Hãy xử lý chúng trước vào đầu tuần sau\.$/, m => `${m[1]} assignment${m[1] === "1" ? " is" : "s are"} overdue. Handle ${m[1] === "1" ? "it" : "them"} first early next week.`],
    [/^Thời gian tập trung giảm (\d+) phút so với tuần trước\. Hãy đặt lịch học cố định mỗi ngày\.$/, m => `Focus time dropped by ${m[1]} minutes vs last week. Set a fixed study time each day.`],
    [/^Bạn tập trung (\d+) phút trong tuần\. Đặt mục tiêu 150 phút \(khoảng 25 phút mỗi ngày\) cho tuần sau\.$/, m => `You focused for ${m[1]} minutes this week. Aim for 150 minutes (about 25 a day) next week.`],
    [/^Bạn chỉ học (\d+)\/7 ngày\. Thử học ít nhất 5 ngày để giữ chuỗi và giúp thú cưng lớn nhanh hơn\.$/, m => `You studied only ${m[1]}/7 days. Try at least 5 days to keep your streak and help your pet grow faster.`],
    [/^(.+) là ngày bạn học hiệu quả nhất\. Hãy xếp những việc khó vào ngày này\.$/, m => `${m[1]} is your most productive day. Schedule the hard work for it.`],
    [/^Tuần sau có (\d+) bài đến hạn\. Chia nhỏ ra từng ngày để không bị dồn\.$/, m => `${m[1]} assignment${m[1] === "1" ? " is" : "s are"} due next week. Spread them across the days so they don't pile up.`],
    [/^Môn (.+) còn bài chưa xong nhưng tuần này chưa được làm\. Dành một buổi cho môn này\.$/, m => `${m[1].split(", ").map(tr).join(", ")} still ha${m[1].includes(",") ? "ve" : "s"} unfinished work that wasn't touched this week. Set aside a session for it.`],
    [/^Chào buổi sáng, (.+)$/, m => `Good morning, ${m[1]}`],
    [/^Chào buổi chiều, (.+)$/, m => `Good afternoon, ${m[1]}`],
    [/^Chào buổi tối, (.+)$/, m => `Good evening, ${m[1]}`],
    [/^(\d+) ngày$/, m => `${m[1]} day${m[1] === "1" ? "" : "s"}`],
    [/^(\d+) bài$/, m => `${m[1]} task${m[1] === "1" ? "" : "s"}`],
    [/^(\d+) phút$/, m => `${m[1]} min`],
    [/^(\d+) môn$/, m => `${m[1]} subjects`],
    [/^(\d+) phiên$/, m => `${m[1]} session${m[1] === "1" ? "" : "s"}`],
    [/^(\d+) thành viên$/, m => `${m[1]} member${m[1] === "1" ? "" : "s"}`],
    [/^(\d+) bạn đã tham gia$/, m => `${m[1]} friend${m[1] === "1" ? "" : "s"} joined`],
    [/^(\d+)\/(\d+) đã xong$/, m => `${m[1]}/${m[2]} done`],
    [/^(\d+)\/(\d+) bài$/, m => `${m[1]}/${m[2]} tasks`],
    [/^(\d+)\/(\d+) đã hoàn thành$/, m => `${m[1]}/${m[2]} completed`],
    [/^Hạng (\d+)\/(\d+)$/, m => `Rank ${m[1]}/${m[2]}`],
    [/^Cấp (\d+)(?: · (.+))?$/, m => `Level ${m[1]}${m[2] ? ` · ${translate(m[2]) || m[2]}` : ""}`],
    [/^Còn (\d+) XP để lên Cấp (\d+)$/, m => `${m[1]} XP to reach Level ${m[2]}`],
    [/^Còn (\d+) XP để cây lớn hơn$/, m => `${m[1]} XP until your plant grows`],
    [/^(Bạn|Thành viên) · (.+)$/, m => `${translate(m[1]) || m[1]} · ${translate(m[2]) || m[2]}`],
    [/^Hạn: (.+)$/, m => `Due: ${m[1]}`],
    [/^(\d+)\/(\d+) đã hoàn thành$/, m => `${m[1]}/${m[2]} completed`],
    [/^Hoàn thành (\d+) bài tập hôm nay$/, m => `Complete ${m[1]} assignments today`],
    [/^Tập trung đủ (\d+) phút hôm nay$/, m => `Focus for ${m[1]} minutes today`],
    [/^Hoàn thành (\d+) phiên Pomodoro hôm nay$/, m => `Finish ${m[1]} Pomodoro sessions today`],
    [/^Làm bài ở (\d+) môn khác nhau hôm nay$/, m => `Work on ${m[1]} different subjects today`],
    [/^Thêm 1 bài tập mới hôm nay$/, () => "Add 1 new assignment today"],
    [/^Hoàn thành (\d+) bài tập trong tuần$/, m => `Complete ${m[1]} assignments this week`],
    [/^Tập trung (\d+) phút trong tuần$/, m => `Focus for ${m[1]} minutes this week`],
    [/^Hoàn thành (\d+) phiên Pomodoro trong tuần$/, m => `Finish ${m[1]} Pomodoro sessions this week`],
    [/^Làm bài ở (\d+) môn khác nhau trong tuần$/, m => `Work on ${m[1]} different subjects this week`],
    [/^Học đủ (\d+) ngày trong tuần$/, m => `Study ${m[1]} days this week`],
    [/^Hoàn thành bài tập đầu tiên$/, () => "Complete your first assignment"],
    [/^Hoàn thành (\d+) bài tập$/, m => `Complete ${m[1]} assignments`],
    [/^Hoàn thành (\d+) phiên Pomodoro$/, m => `Finish ${m[1]} Pomodoro sessions`],
    [/^Tập trung tổng cộng 10 giờ$/, () => "Focus for 10 hours in total"],
    [/^Giữ chuỗi học (\d+) ngày$/, m => `Keep a ${m[1]}-day study streak`],
    [/^Chúc mừng! Bạn đã lên Cấp (\d+)$/, m => `Congratulations! You reached Level ${m[1]}`],
    [/^Nhập mã giới thiệu thành công · \+(\d+) XP$/, m => `Referral code accepted · +${m[1]} XP`],
    [/^Bạn bè vừa nhập mã của bạn · \+(\d+) XP$/, m => `A friend used your code · +${m[1]} XP`],
    [/^Mã giới thiệu của bạn: (.+)$/, m => `Your referral code: ${m[1]}`],
    [/^Xong nhiệm vụ "(.+)" · \+(\d+) XP cho cây$/, m => `Quest "${translate(m[1]) || m[1]}" done · +${m[2]} XP for your plant`],
    [/^(.+) — chưa nộp: (.+?)(?: và (\d+) người khác)?$/, m => `${m[1]} — not submitted: ${m[2]}${m[3] ? ` and ${m[3]} others` : ""}`],
    [/^(.+) \(quá hạn\)$/, m => `${m[1]} (overdue)`],
    [/^Cần hỗ trợ · (\d+) bài quá hạn$/, m => `Needs support · ${m[1]} overdue`],
    [/^Không thể (.+)\. Vui lòng thử lại\.$/, m => `Couldn't ${ACTIONS[m[1]] || m[1]}. Please try again.`],
    [/^Không thể (.+)\. Vui lòng kiểm tra ID và thử lại\.$/, m => `Couldn't ${ACTIONS[m[1]] || m[1]}. Please check the ID and try again.`],
    [/^Không thể (.+): ?$/, m => `Couldn't ${ACTIONS[m[1]] || m[1]}:`],
    [/^(\d+) giây$/, m => `${m[1]} sec`],
    [/^(\d+) giờ(?: (\d+) phút)?$/, m => `${m[1]} h${m[2] ? ` ${m[2]} min` : ""}`],
    [/^([\d.,]+) giờ$/, m => `${m[1]} h`],
    [/^(.+) · (?:Tặng riêng|TẶNG RIÊNG)$/i, m => `${tr(m[1])} · Gifted`],
    [/^Tài khoản này đang dùng (.+) và được chuyển miễn phí giữa ba gói\.$/, m => `This account is on ${tr(m[1])} and can switch between all three plans for free.`],
    [/^Bạn đang dùng gói (.+)\.$/, m => `You're on the ${tr(m[1])} plan.`],
    [/^Đang dùng (.+)$/, m => `Using ${tr(m[1])}`],
    [/^Chuyển sang (.+)$/, m => `Switch to ${tr(m[1])}`],
    [/^Đã chuyển sang gói (.+) miễn phí\.$/, m => `Switched to the ${tr(m[1])} plan for free.`],
    [/^Đã nhận \+(\d+) XP$/, m => `Claimed +${m[1]} XP`],
    [/^Xóa tiết học “(.+)” khỏi thời khóa biểu\?$/, m => `Delete the “${tr(m[1])}” class period from the timetable?`],
    [/^Bạn có chắc muốn xóa bài tập “(.+)” không\?$/, m => `Are you sure you want to delete “${m[1]}”?`],
    [/^Đã thêm bài tập “(.+)”$/, m => `Added assignment “${m[1]}”`],
    [/^Đã hoàn thành “(.+)”$/, m => `Completed “${m[1]}”`],
    [/^Hoàn thành phiên tập trung (\d+) phút$/, m => `Finished a ${m[1]}-minute focus session`],
    [/^Quá hạn · (.+)$/, m => `Overdue · ${m[1]}`],
    [/^Hạn (?!hôm nay)(.+)$/, m => `Due ${m[1]}`],
    [/^Tuyệt vời! Bài tập đã hoàn thành ✨ \+(\d+) XP cho cây$/, m => `Great! Assignment done ✨ +${m[1]} XP for your plant`],
    [/^Học Tốt · (\d+) bài tập quá hạn$/, m => `Học Tốt · ${m[1]} overdue assignment${m[1] === "1" ? "" : "s"}`],
    [/^Bạn đã tập trung (\d+) phút\. Nghỉ ngơi một chút nhé!$/, m => `You focused for ${m[1]} minutes. Take a short break!`],
    [/^Hoàn thành (\d+) phút tập trung!$/, m => `${m[1]} minutes of focus complete!`],
    [/^Chưa có bài tập đến hạn ngày (.+)\.$/, m => `No assignments due on ${m[1]}.`],
    [/^Trạng thái đồng bộ: (.+)$/, m => `Sync status: ${tr(m[1])}`],
    [/^Bạn đã dùng hết lượt đăng (ảnh|video) của gói (.+) trong tháng này\.(?: Nâng cấp lên (.+) để có hạn mức cao hơn\.)?$/, m => `You've used all ${MEDIA[m[1]]} posts of the ${tr(m[2])} plan this month.${m[3] ? ` Upgrade to ${tr(m[3])} for a higher limit.` : ""}`],
    [/^Xem gói (.+)$/, m => `View ${tr(m[1])} plan`],
    [/^Gói (.+) đã hết hạn$/, m => `${tr(m[1])} plan expired`],
    [/^Gói (.+) đã hết hạn sau 30 ngày và tài khoản đã chuyển về Miễn phí\. Bạn có muốn mua lại không\?$/, m => `Your ${tr(m[1])} plan expired after 30 days and the account moved back to Free. Would you like to buy it again?`],
    [/^(.+): (\d+) bài$/, m => `${m[1]}: ${m[2]} task${m[2] === "1" ? "" : "s"}`],
    [/^(.+) · (\d+) bài(?: · (\d+)%)?$/, m => `${tr(m[1])} · ${m[2]} task${m[2] === "1" ? "" : "s"}${m[3] ? ` · ${m[3]}%` : ""}`],
    [/^(\d+) bài · (\d+) đã xong$/, m => `${m[1]} task${m[1] === "1" ? "" : "s"} · ${m[2]} done`],
    [/^(.+) · (Đã hoàn thành|Đang thực hiện)$/, m => `${tr(m[1])} · ${tr(m[2])}`],
    [/^(.+), có bài tập đến hạn$/, m => `${m[1]}, assignment due`],
    [/^(.+), (đã đạt|chưa đạt)$/, m => `${tr(m[1])}, ${m[2] === "đã đạt" ? "earned" : "not earned yet"}`],
    [/^Và (\d+) bài khác\.$/, m => `And ${m[1]} more.`],
    [/^Biểu đồ quạt: (.+)$/, m => `Pie chart: ${m[1]}`],
    [/^Lớp "(.+)" đã bị xóa\.$/, m => `Class "${m[1]}" was deleted.`],
    [/^Bạn và (.+) đã kết bạn\.$/, m => `You and ${tr(m[1])} are now friends.`],
    [/^(Ảnh|Video) được chia sẻ: (.+)$/, m => `${m[1] === "Ảnh" ? "Photo" : "Video"} shared: ${m[2]}`],
    [/^Mỗi tài khoản mỗi tháng: tối đa (\d+) ảnh và (\d+) video\. Ảnh tối đa 10 MB, video tối đa 50 MB\. Định dạng: JPG, PNG, WebP, GIF, MP4, WebM hoặc MOV\.$/, m => `Per account per month: up to ${m[1]} photos and ${m[2]} videos. Photos up to 10 MB, videos up to 50 MB. Formats: JPG, PNG, WebP, GIF, MP4, WebM or MOV.`],
    [/^Gói hiện tại cho phép tạo (?:tối đa (\d+) lớp|lớp không giới hạn)\.$/, m => m[1] ? `Your plan allows up to ${m[1]} classes.` : "Your plan allows unlimited classes."],
    [/^Nhường quyền chủ lớp “(.+)” cho (.+)\?$/, m => `Transfer ownership of “${m[1]}” to ${m[2]}?`],
    [/^Xóa lớp “(.+)” và danh sách thành viên\? Thao tác này không thể hoàn tác\.$/, m => `Delete the class “${m[1]}” and its member list? This can't be undone.`],
    [/^Xóa lớp “(.+)” và toàn bộ bài tập\? Thao tác này không thể hoàn tác\.$/, m => `Delete the class “${m[1]}” and all its assignments? This can't be undone.`],
    [/^Rời lớp “(.+)”\?$/, m => `Leave the class “${m[1]}”?`],
    [/^Xóa (.+) khỏi lớp “(.+)”\?$/, m => `Remove ${tr(m[1])} from the class “${m[2]}”?`],
    [/^Xóa bài “(.+)” và tiến độ của các thành viên\?$/, m => `Delete “${m[1]}” and the members' progress?`],
    [/^(.+) đã bị xóa khỏi lớp\.$/, m => `${tr(m[1])} was removed from the class.`],
    [/^Mỗi tài khoản chỉ được đăng tối đa (\d+) (ảnh|video) mỗi tháng\.$/, m => `Each account can post up to ${m[1]} ${MEDIA[m[2]]}${m[1] === "1" ? "" : "s"} per month.`],
    [/^Đang tải lên: (\d+)%$/, m => `Uploading: ${m[1]}%`],
    [/^UID (.+) \(chưa có trong danh sách\)$/, m => `UID ${m[1]} (not in the list)`],
    [/^Đã tải (\d+) tài khoản, (\d+) lớp học, (\d+) lượt đăng nhập gần nhất\.$/, m => `Loaded ${m[1]} account${m[1] === "1" ? "" : "s"}, ${m[2]} class${m[2] === "1" ? "" : "es"}, ${m[3]} recent sign-in${m[3] === "1" ? "" : "s"}.`]
  ];

  const textState = new WeakMap();
  const attributeState = new WeakMap();
  let language = "vi";

  function translate(raw) {
    const text = String(raw).replace(/\s+/g, " ").trim();
    if (!text) return null;
    if (Object.prototype.hasOwnProperty.call(EN, text)) return EN[text];
    for (const [pattern, replacement] of PATTERNS) {
      const match = text.match(pattern);
      if (match) return replacement(match);
    }
    const prefixed = text.match(/^([^\p{L}\p{N}]+)\s+(.+)$/u);
    if (prefixed) {
      const rest = translate(prefixed[2]);
      if (rest !== null) return `${prefixed[1]} ${rest}`;
    }
    return null;
  }

  function withWhitespace(original, translated) {
    const lead = original.match(/^\s*/)[0];
    const trail = original.match(/\s*$/)[0];
    return `${lead}${translated}${trail}`;
  }

  function applyTextNode(node) {
    const parent = node.parentElement;
    if (!parent || SKIPPED_TAGS.has(parent.tagName)) return;
    const state = textState.get(node);
    if (state && node.nodeValue === state.shown) {
      if (language === "vi") {
        node.nodeValue = state.original;
        textState.delete(node);
      }
      return;
    }
    textState.delete(node);
    if (language !== "en") return;
    const translated = translate(node.nodeValue);
    if (translated === null) return;
    const shown = withWhitespace(node.nodeValue, translated);
    textState.set(node, { original: node.nodeValue, shown });
    node.nodeValue = shown;
  }

  function applyAttributes(element) {
    let states = attributeState.get(element);
    ATTRIBUTES.forEach(name => {
      if (!element.hasAttribute(name)) return;
      const value = element.getAttribute(name);
      const state = states && states[name];
      if (state && value === state.shown) {
        if (language === "vi") {
          element.setAttribute(name, state.original);
          delete states[name];
        }
        return;
      }
      if (states) delete states[name];
      if (language !== "en") return;
      const translated = translate(value);
      if (translated === null) return;
      if (!states) {
        states = {};
        attributeState.set(element, states);
      }
      states[name] = { original: value, shown: translated };
      element.setAttribute(name, translated);
    });
  }

  function applyTree(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      applyTextNode(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) applyAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) applyTextNode(node);
      else applyAttributes(node);
      node = walker.nextNode();
    }
  }

  function applyDocumentTitle() {
    if (language === "en") {
      document.title = "Học Tốt — Never miss an assignment";
    } else {
      document.title = "Học Tốt — Không bỏ lỡ bài tập";
    }
  }

  function updateToggles() {
    document.querySelectorAll("[data-language-label]").forEach(label => {
      label.textContent = language === "en" ? "VI" : "EN";
    });
  }

  function setLanguage(next, persist = true) {
    language = next === "en" ? "en" : "vi";
    document.documentElement.lang = language;
    if (persist) {
      try { window.localStorage.setItem(STORAGE_KEY, language); } catch { /* storage unavailable */ }
    }
    applyTree(document.body);
    applyDocumentTitle();
    updateToggles();
    window.dispatchEvent(new CustomEvent("hoctot:language-changed", { detail: { language } }));
  }

  function start() {
    try {
      language = window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "vi";
    } catch {
      language = "vi";
    }
    document.addEventListener("click", event => {
      if (event.target.closest("[data-language-toggle]")) setLanguage(language === "en" ? "vi" : "en");
    });
    new MutationObserver(records => {
      records.forEach(record => {
        if (record.type === "characterData") applyTextNode(record.target);
        else if (record.type === "attributes") applyAttributes(record.target);
        else record.addedNodes.forEach(applyTree);
      });
    }).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTES
    });
    setLanguage(language, false);
  }

  ["confirm", "alert"].forEach(name => {
    const original = window[name];
    if (typeof original !== "function") return;
    window[name] = message => original.call(window, language === "en" ? tr(message) : message);
  });

  window.HocTotI18n = { translate, setLanguage, getLanguage: () => language };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();