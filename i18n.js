// Học Tốt — Vietnamese / English interface switcher.
// Vietnamese is the source language. When English is selected, text nodes and common
// attributes are translated in place (including content rendered later by app.js/auth.js)
// and the original text is restored when switching back. Strings without an entry stay Vietnamese.
(() => {
  const STORAGE_KEY = "hoctot-language";
  const ATTRIBUTES = ["placeholder", "title", "aria-label"];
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

  const PATTERNS = [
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
    [/^(.+) — chưa nộp: (.+)$/, m => `${m[1]} — not submitted: ${m[2]}`],
    [/^(.+) \(quá hạn\)$/, m => `${m[1]} (overdue)`],
    [/^Cần hỗ trợ · (\d+) bài quá hạn$/, m => `Needs support · ${m[1]} overdue`],
    [/^Không thể (.+)\. Vui lòng thử lại\.$/, m => `Couldn't ${m[1]}. Please try again.`]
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

  window.HocTotI18n = { translate, setLanguage, getLanguage: () => language };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();