const uiLocale = () => (document.documentElement.lang === "en" ? "en-GB" : "vi-VN");
(() => {
  "use strict";

  const LOCAL_DATA_KEY = "hoctot.local.v1";
  const LEGACY_USERS_KEY = "hoctot.users.v1";
  const POMODORO_MINUTES = 25;
  const POMODORO_SECONDS = POMODORO_MINUTES * 60;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const THREE_DAYS_MS = 3 * DAY_MS;
  const FREE_PRO_EMAILS = new Set(["bill12122013@gmail.com"]);
  const FREE_PLAN_LIMITS = Object.freeze({ images: 5, videos: 1, classrooms: 5 });
  const PRO_PLAN_LIMITS = Object.freeze({ images: 30, videos: 5, classrooms: Infinity });
  const BUSINESS_PLAN_LIMITS = Object.freeze({ images: Infinity, videos: 15, classrooms: Infinity });

  // Nhiệm vụ: scope "daily" (theo ngày), "weekly" (theo tuần, từ thứ Hai), "once" (chỉ nhận một lần).
  // Hoàn thành sẽ tự cộng XP (tăng cho cây và cấp độ). Mỗi nhiệm vụ chỉ nhận một lần cho mỗi kỳ.
  const QUEST_DEFINITIONS = Object.freeze([
    { id: "daily-tasks-2", scope: "daily", icon: "✅", title: "Hoàn thành 2 bài tập hôm nay", target: 2, xp: 15, unit: "bài", progress: ctx => ctx.tasksDoneToday },
    { id: "daily-tasks-4", scope: "daily", icon: "🏅", title: "Hoàn thành 4 bài tập hôm nay", target: 4, xp: 25, unit: "bài", progress: ctx => ctx.tasksDoneToday },
    { id: "daily-focus-25", scope: "daily", icon: "⏱️", title: "Tập trung đủ 25 phút hôm nay", target: 25, xp: 15, unit: "phút", progress: ctx => ctx.focusMinutesToday },
    { id: "daily-focus-50", scope: "daily", icon: "🔔", title: "Tập trung đủ 50 phút hôm nay", target: 50, xp: 25, unit: "phút", progress: ctx => ctx.focusMinutesToday },
    { id: "daily-sessions-2", scope: "daily", icon: "🍅", title: "Hoàn thành 2 phiên Pomodoro hôm nay", target: 2, xp: 15, unit: "phiên", progress: ctx => ctx.focusSessionsToday },
    { id: "daily-subjects-2", scope: "daily", icon: "📚", title: "Làm bài ở 2 môn khác nhau hôm nay", target: 2, xp: 15, unit: "môn", progress: ctx => ctx.subjectsDoneToday },
    { id: "daily-plan-1", scope: "daily", icon: "📝", title: "Thêm 1 bài tập mới hôm nay", target: 1, xp: 5, unit: "bài", progress: ctx => ctx.tasksCreatedToday },
    { id: "weekly-tasks-7", scope: "weekly", icon: "🎯", title: "Hoàn thành 7 bài tập trong tuần", target: 7, xp: 40, unit: "bài", progress: ctx => ctx.tasksDoneWeek },
    { id: "weekly-tasks-15", scope: "weekly", icon: "🚀", title: "Hoàn thành 15 bài tập trong tuần", target: 15, xp: 90, unit: "bài", progress: ctx => ctx.tasksDoneWeek },
    { id: "weekly-focus-120", scope: "weekly", icon: "🧠", title: "Tập trung 120 phút trong tuần", target: 120, xp: 50, unit: "phút", progress: ctx => ctx.focusMinutesWeek },
    { id: "weekly-focus-300", scope: "weekly", icon: "💪", title: "Tập trung 300 phút trong tuần", target: 300, xp: 110, unit: "phút", progress: ctx => ctx.focusMinutesWeek },
    { id: "weekly-sessions-10", scope: "weekly", icon: "🍅", title: "Hoàn thành 10 phiên Pomodoro trong tuần", target: 10, xp: 60, unit: "phiên", progress: ctx => ctx.focusSessionsWeek },
    { id: "weekly-subjects-4", scope: "weekly", icon: "🎓", title: "Làm bài ở 4 môn khác nhau trong tuần", target: 4, xp: 45, unit: "môn", progress: ctx => ctx.subjectsDoneWeek },
    { id: "weekly-days-5", scope: "weekly", icon: "📅", title: "Học đủ 5 ngày trong tuần", target: 5, xp: 60, unit: "ngày", progress: ctx => ctx.studyDaysWeek },
    { id: "weekly-days-7", scope: "weekly", icon: "🌈", title: "Học đủ 7 ngày trong tuần", target: 7, xp: 120, unit: "ngày", progress: ctx => ctx.studyDaysWeek },
    { id: "once-first-task", scope: "once", icon: "🌟", title: "Hoàn thành bài tập đầu tiên", target: 1, xp: 10, unit: "bài", progress: ctx => ctx.tasksDoneTotal },
    { id: "once-tasks-10", scope: "once", icon: "📘", title: "Hoàn thành 10 bài tập", target: 10, xp: 40, unit: "bài", progress: ctx => ctx.tasksDoneTotal },
    { id: "once-tasks-50", scope: "once", icon: "📗", title: "Hoàn thành 50 bài tập", target: 50, xp: 150, unit: "bài", progress: ctx => ctx.tasksDoneTotal },
    { id: "once-tasks-100", scope: "once", icon: "🏆", title: "Hoàn thành 100 bài tập", target: 100, xp: 300, unit: "bài", progress: ctx => ctx.tasksDoneTotal },
    { id: "once-sessions-20", scope: "once", icon: "⏳", title: "Hoàn thành 20 phiên Pomodoro", target: 20, xp: 80, unit: "phiên", progress: ctx => ctx.focusSessionsTotal },
    { id: "once-focus-600", scope: "once", icon: "🧘", title: "Tập trung tổng cộng 10 giờ", target: 600, xp: 120, unit: "phút", progress: ctx => ctx.focusMinutesTotal },
    { id: "once-streak-3", scope: "once", icon: "✨", title: "Giữ chuỗi học 3 ngày", target: 3, xp: 30, unit: "ngày", progress: ctx => ctx.streak },
    { id: "once-streak-7", scope: "once", icon: "🔥", title: "Giữ chuỗi học 7 ngày", target: 7, xp: 100, unit: "ngày", progress: ctx => ctx.streak },
    { id: "once-streak-30", scope: "once", icon: "👑", title: "Giữ chuỗi học 30 ngày", target: 30, xp: 400, unit: "ngày", progress: ctx => ctx.streak }
  ]);
  const BACKUP_FORMAT = "hoctot-backup";
  const BACKUP_VERSION = 1;
  const subjectGroups = [
    { title: "Môn tự nhiên", subjects: ["Toán", "Vật lý", "Hóa học", "Sinh học", "Khoa học"] },
    { title: "Ngôn ngữ và xã hội", subjects: ["Ngữ văn", "Tiếng Anh", "Lịch sử", "Địa lý", "GDCD"] },
    { title: "Công nghệ và môn khác", subjects: ["Tin học", "Công nghệ", "Khác"] }
  ];
  const subjectNames = subjectGroups.flatMap(group => group.subjects);
  const timetableDays = [
    { value: 1, label: "Thứ 2" },
    { value: 2, label: "Thứ 3" },
    { value: 3, label: "Thứ 4" },
    { value: 4, label: "Thứ 5" },
    { value: 5, label: "Thứ 6" },
    { value: 6, label: "Thứ 7" },
    { value: 0, label: "Chủ nhật" }
  ];
  const chartColors = ["#7664dc", "#42a47c", "#e7a176", "#66a2c6", "#d1788b", "#a38bd6", "#d0b24f", "#5eaaa5"];
  const subjects = {
    "Tiếng Anh": "subject-english",
    "Toán": "subject-math",
    "Ngữ văn": "subject-literature",
    "Khoa học": "subject-science",
    "Vật lý": "subject-science",
    "Hóa học": "subject-science",
    "Sinh học": "subject-science",
    "Lịch sử": "subject-literature",
    "Địa lý": "subject-science",
    "Công nghệ": "subject-science",
    "GDCD": "subject-literature"
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const appView = $("#appView");
  let currentUser = null;
  let knownLevel = null;
  let currentAccountPlan = "free";
  let currentLocalDataKey = LOCAL_DATA_KEY;
  let currentFilter = "all";
  let taskSearch = "";
  let calendarDate = new Date();
  let focusTimerRemaining = POMODORO_SECONDS;
  let focusTimerDeadline = 0;
  let focusTimerInterval = null;
  let focusTimerPausedByVisibility = false;
  let focusAudioContext = null;
  let loginTrackingInterval = null;
  let loginTrackingStartedAt = 0;
  let modalReturnFocus = null;
  let leaderboardData = [];
  let leaderboardError = "";
  let leaderboardLoading = false;

  function createEmptyLocalUser() {
    return {
      id: "local-user",
      email: "",
      name: "Bạn học",
      avatar: "",
      createdAt: localDateString(new Date()),
      profileUpdatedAt: 0,
      tasks: [],
      deletedTasks: [],
      timetable: [],
      focusSessions: [],
      questClaims: [],
      dailyLoginMs: {},
      notifications: false
    };
  }

  function getAccountPlan(account) {
    if (account && ["free", "pro", "business"].includes(account.plan)) return account.plan;
    if (account && typeof account.email === "string"
      && FREE_PRO_EMAILS.has(account.email.trim().toLowerCase())) {
      return "pro";
    }
    return "free";
  }

  function hasProAccess(account) {
    return getAccountPlan(account) !== "free";
  }

  function getPlanLimits(account) {
    const plan = getAccountPlan(account);
    if (plan === "business") return BUSINESS_PLAN_LIMITS;
    return plan === "pro" ? PRO_PLAN_LIMITS : FREE_PLAN_LIMITS;
  }

  function setAccountPlan(plan) {
    if (!["free", "pro", "business"].includes(plan)) return;
    currentAccountPlan = plan;
    renderApp();
  }

  function normalizeLocalTask(task, idPrefix, index) {
    if (!task || typeof task !== "object" || Array.isArray(task)) return null;
    const parsedCreatedAt = task.created_at ? Date.parse(task.created_at) : NaN;
    const parsedDoneAt = task.completed_at ? Date.parse(task.completed_at) : NaN;
    return {
      id: idPrefix === "local" && typeof task.id === "string" && task.id
        ? task.id
        : `${idPrefix}-${String(task.id || index)}`,
      title: typeof task.title === "string" ? task.title : "",
      subject: typeof task.subject === "string" ? task.subject : "Khác",
      dueDate: typeof task.dueDate === "string" ? task.dueDate : (task.due_date || ""),
      note: typeof task.note === "string" ? task.note : "",
      done: task.done === true || task.is_done === true,
      doneAt: Number.isFinite(task.doneAt) ? task.doneAt : Number.isFinite(parsedDoneAt) ? parsedDoneAt : null,
      createdAt: Number.isFinite(task.createdAt) ? task.createdAt : Number.isFinite(parsedCreatedAt) ? parsedCreatedAt : Date.now(),
      updatedAt: Number.isFinite(task.updatedAt) ? task.updatedAt : Number.isFinite(task.createdAt) ? task.createdAt : Number.isFinite(parsedCreatedAt) ? parsedCreatedAt : Date.now()
    };
  }

  function normalizeTimetableEntry(entry, index) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const deletedAt = Number.isFinite(entry.deletedAt) ? entry.deletedAt : null;
    const weekday = Number.isInteger(entry.weekday) ? entry.weekday : -1;
    const startTime = typeof entry.startTime === "string" ? entry.startTime : "";
    const endTime = typeof entry.endTime === "string" ? entry.endTime : "";
    if (deletedAt === null
      && (weekday < 0 || weekday > 6
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)
        || startTime >= endTime)) return null;
    return {
      id: typeof entry.id === "string" && entry.id ? entry.id : `timetable-${index}`,
      subject: typeof entry.subject === "string" ? entry.subject : "",
      weekday,
      startTime,
      endTime,
      location: typeof entry.location === "string" ? entry.location : "",
      note: typeof entry.note === "string" ? entry.note : "",
      updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : Date.now(),
      ...(deletedAt === null ? {} : { deletedAt })
    };
  }

  function newLocalId() {
    return window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }

  function normalizeLocalUser(user) {
    const normalized = createEmptyLocalUser();
    normalized.name = typeof user.name === "string" && user.name.trim() ? user.name.trim() : normalized.name;
    normalized.email = typeof user.email === "string" ? user.email : "";
    normalized.avatar = typeof user.avatar === "string" ? user.avatar : "";
    normalized.createdAt = typeof user.createdAt === "string" ? user.createdAt : normalized.createdAt;
    normalized.profileUpdatedAt = Number.isFinite(user.profileUpdatedAt) ? user.profileUpdatedAt : 0;
    normalized.tasks = Array.isArray(user.tasks)
      ? user.tasks.map((task, index) => normalizeLocalTask(task, "local", index)).filter(Boolean)
      : [];
    normalized.deletedTasks = Array.isArray(user.deletedTasks)
      ? user.deletedTasks.filter(item => item && typeof item.id === "string" && Number.isFinite(item.deletedAt))
        .map(item => ({ id: item.id, deletedAt: item.deletedAt }))
      : [];
    normalized.timetable = Array.isArray(user.timetable)
      ? user.timetable.map(normalizeTimetableEntry).filter(Boolean)
      : [];
    normalized.focusSessions = Array.isArray(user.focusSessions)
      ? user.focusSessions.filter(session => session && Number.isFinite(session.minutes) && Number.isFinite(session.completedAt))
        .map(session => ({
          id: typeof session.id === "string" && session.id ? session.id : `${session.completedAt}-${session.minutes}`,
          minutes: session.minutes,
          completedAt: session.completedAt
        }))
      : [];
    const claimsById = new Map();
    (Array.isArray(user.questClaims) ? user.questClaims : []).forEach(claim => {
      if (!claim || typeof claim.id !== "string" || !claim.id || claim.id.length > 80
        || !Number.isFinite(claim.at) || !Number.isInteger(claim.xp) || claim.xp < 0) return;
      const definition = QUEST_DEFINITIONS.find(quest => quest.id === claim.id.split(":")[0]);
      const entry = { id: claim.id, xp: definition ? definition.xp : Math.min(claim.xp, 200), at: claim.at };
      const current = claimsById.get(entry.id);
      if (!current || entry.at < current.at) claimsById.set(entry.id, entry);
    });
    normalized.questClaims = Array.from(claimsById.values()).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    normalized.dailyLoginMs = user.dailyLoginMs && typeof user.dailyLoginMs === "object" && !Array.isArray(user.dailyLoginMs)
      ? Object.fromEntries(Object.entries(user.dailyLoginMs).filter(([, duration]) => Number.isFinite(duration) && duration >= 0))
      : {};
    normalized.notifications = Boolean(user.notifications && "Notification" in window && Notification.permission === "granted");
    return normalized;
  }

  function cloudDataFor(user) {
    if (!user) return null;
    return {
      schemaVersion: 1,
      name: user.name,
      avatar: user.avatar,
      createdAt: user.createdAt,
      profileUpdatedAt: user.profileUpdatedAt,
      tasks: user.tasks,
      deletedTasks: user.deletedTasks,
      timetable: user.timetable,
      focusSessions: user.focusSessions,
      questClaims: user.questClaims
    };
  }

  function mergeCloudData(localData, remoteData) {
    const local = normalizeLocalUser(localData || createEmptyLocalUser());
    const remote = normalizeLocalUser(remoteData || createEmptyLocalUser());
    const deletedById = new Map();
    [...local.deletedTasks, ...remote.deletedTasks].forEach(deletion => {
      const current = deletedById.get(deletion.id);
      if (!current || deletion.deletedAt > current.deletedAt) deletedById.set(deletion.id, deletion);
    });

    const tasksById = new Map();
    [...local.tasks, ...remote.tasks].forEach(task => {
      const current = tasksById.get(task.id);
      if (!current || task.updatedAt > current.updatedAt
        || (task.updatedAt === current.updatedAt && JSON.stringify(task) > JSON.stringify(current))) {
        tasksById.set(task.id, task);
      }
    });
    const tasks = Array.from(tasksById.values())
      .filter(task => {
        const deletion = deletedById.get(task.id);
        return !deletion || deletion.deletedAt < task.updatedAt;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));

    const timetableById = new Map();
    [...local.timetable, ...remote.timetable].forEach(entry => {
      const current = timetableById.get(entry.id);
      if (!current || entry.updatedAt > current.updatedAt
        || (entry.updatedAt === current.updatedAt && JSON.stringify(entry) > JSON.stringify(current))) {
        timetableById.set(entry.id, entry);
      }
    });
    const timetable = Array.from(timetableById.values())
      .sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime));

    const sessionsById = new Map();
    [...local.focusSessions, ...remote.focusSessions].forEach(session => {
      const current = sessionsById.get(session.id);
      if (!current || session.completedAt > current.completedAt) sessionsById.set(session.id, session);
    });
    const focusSessions = Array.from(sessionsById.values()).sort((a, b) => b.completedAt - a.completedAt);
    const claimsById = new Map();
    [...local.questClaims, ...remote.questClaims].forEach(claim => {
      const current = claimsById.get(claim.id);
      if (!current || claim.at < current.at) claimsById.set(claim.id, claim);
    });
    const questClaims = Array.from(claimsById.values()).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    const localProfile = JSON.stringify({ name: local.name, avatar: local.avatar });
    const remoteProfile = JSON.stringify({ name: remote.name, avatar: remote.avatar });
    const useRemoteProfile = remote.profileUpdatedAt > local.profileUpdatedAt
      || (remote.profileUpdatedAt === local.profileUpdatedAt && remoteProfile > localProfile);
    const dailyLoginMs = { ...local.dailyLoginMs };
    Object.entries(remote.dailyLoginMs).forEach(([day, duration]) => {
      dailyLoginMs[day] = Math.max(dailyLoginMs[day] || 0, duration);
    });
    const localCreatedAt = Date.parse(local.createdAt);
    const remoteCreatedAt = Date.parse(remote.createdAt);

    return {
      ...local,
      name: useRemoteProfile ? remote.name : local.name,
      avatar: useRemoteProfile ? remote.avatar : local.avatar,
      profileUpdatedAt: Math.max(local.profileUpdatedAt, remote.profileUpdatedAt),
      createdAt: Number.isFinite(localCreatedAt) && Number.isFinite(remoteCreatedAt)
        ? (localCreatedAt <= remoteCreatedAt ? local.createdAt : remote.createdAt)
        : local.createdAt,
      tasks,
      deletedTasks: Array.from(deletedById.values()),
      timetable,
      focusSessions,
      questClaims,
      dailyLoginMs,
      notifications: local.notifications
    };
  }

  function saveLocalData(user = currentUser, syncToCloud = true) {
    if (!user) return false;
    try {
      localStorage.setItem(currentLocalDataKey, JSON.stringify({
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        createdAt: user.createdAt,
        profileUpdatedAt: user.profileUpdatedAt,
        tasks: user.tasks,
        deletedTasks: user.deletedTasks,
        timetable: user.timetable,
        focusSessions: user.focusSessions,
        questClaims: user.questClaims,
        dailyLoginMs: user.dailyLoginMs,
        notifications: user.notifications
      }));
      if (syncToCloud) {
        window.dispatchEvent(new CustomEvent("hoctot:data-changed", { detail: cloudDataFor(user) }));
      }
      return true;
    } catch (error) {
      console.error("Không thể lưu dữ liệu học tập:", error);
      showToast("Không thể lưu dữ liệu trên thiết bị này. Kiểm tra dung lượng trình duyệt nhé.", "error");
      return false;
    }
  }

  function exportLocalData() {
    const backup = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        name: currentUser.name,
        avatar: currentUser.avatar,
        createdAt: currentUser.createdAt,
        profileUpdatedAt: currentUser.profileUpdatedAt,
        tasks: currentUser.tasks,
        deletedTasks: currentUser.deletedTasks,
        timetable: currentUser.timetable,
        focusSessions: currentUser.focusSessions,
        questClaims: currentUser.questClaims,
        dailyLoginMs: currentUser.dailyLoginMs,
        notifications: currentUser.notifications
      }
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hoc-tot-sao-luu-${localDateString(new Date())}.json`;
    link.style.position = "fixed";
    link.style.left = "-9999px";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Đã xuất dữ liệu học tập.");
  }

  function importLocalData(file) {
    if (file.size > 10 * 1024 * 1024) {
      showToast("File dữ liệu quá lớn (tối đa 10 MB).", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(reader.result);
        if (!backup || backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION
          || !backup.data || typeof backup.data !== "object" || Array.isArray(backup.data)) {
          throw new Error("Định dạng file dữ liệu không hợp lệ.");
        }
        if (!window.confirm("Nhập dữ liệu sẽ thay thế dữ liệu hiện tại trên thiết bị này. Bạn muốn tiếp tục không?")) return;
        const importedUser = normalizeLocalUser(backup.data);
        importedUser.email = currentUser.email;
        const importedAt = Date.now();
        importedUser.profileUpdatedAt = importedAt;
        importedUser.tasks = importedUser.tasks.map(task => ({ ...task, updatedAt: importedAt }));
        const importedTaskIds = new Set(importedUser.tasks.map(task => task.id));
        importedUser.deletedTasks = [
          ...currentUser.deletedTasks,
          ...currentUser.tasks.filter(task => !importedTaskIds.has(task.id))
            .map(task => ({ id: task.id, deletedAt: importedAt }))
        ];
        if (!saveLocalData(importedUser)) return;
        currentUser = importedUser;
        renderApp();
        showToast("Đã nhập dữ liệu thành công.");
      } catch (error) {
        console.error("Không thể nhập dữ liệu:", error);
        showToast("File dữ liệu không hợp lệ hoặc không thể đọc được.", "error");
      } finally {
        $("#importDataInput").value = "";
      }
    };
    reader.onerror = () => {
      console.error("Không thể đọc file dữ liệu:", reader.error);
      showToast("Không thể đọc file dữ liệu.", "error");
      $("#importDataInput").value = "";
    };
    reader.readAsText(file);
  }

  function removeLegacyCredentials() {
    let activeEmail = "";
    try {
      activeEmail = (sessionStorage.getItem("hoctot.session.v1") || "").trim().toLowerCase();
    } catch (error) {
      console.warn("Không thể đọc phiên demo cũ:", error);
    }
    try {
      const legacyUsers = JSON.parse(localStorage.getItem(LEGACY_USERS_KEY) || "null");
      if (legacyUsers && typeof legacyUsers === "object" && !Array.isArray(legacyUsers)) {
        Object.values(legacyUsers).forEach(user => {
          if (user && typeof user === "object") delete user.password;
        });
        localStorage.setItem(LEGACY_USERS_KEY, JSON.stringify(legacyUsers));
      }
    } catch (error) {
      console.error("Không thể dọn thông tin đăng nhập demo cũ:", error);
    }
    try {
      sessionStorage.removeItem("hoctot.session.v1");
    } catch (error) {
      console.warn("Không thể xóa phiên demo cũ:", error);
    }
    return activeEmail;
  }

  function readLocalUser(firebaseAccount) {
    removeLegacyCredentials();
    currentLocalDataKey = `${LOCAL_DATA_KEY}.${firebaseAccount.uid}`;
    const activeEmail = (firebaseAccount.email || "").trim().toLowerCase();
    try {
      const saved = JSON.parse(localStorage.getItem(currentLocalDataKey) || "null");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        const user = normalizeLocalUser(saved);
        user.email = firebaseAccount.email || user.email;
        if (!user.name || user.name === "Bạn học") {
          user.name = firebaseAccount.displayName || activeEmail.split("@")[0] || "Bạn học";
        }
        return user;
      }
    } catch (error) {
      console.error("Không thể đọc dữ liệu học tập đã lưu:", error);
    }

    const localUser = createEmptyLocalUser();
    localUser.email = firebaseAccount.email || "";
    localUser.name = firebaseAccount.displayName || activeEmail.split("@")[0] || localUser.name;
    try {
      const unassignedData = JSON.parse(localStorage.getItem(LOCAL_DATA_KEY) || "null");
      if (unassignedData && typeof unassignedData === "object" && !Array.isArray(unassignedData)) {
        const migratedUser = normalizeLocalUser(unassignedData);
        migratedUser.email = localUser.email;
        if (!migratedUser.name || migratedUser.name === "Bạn học") migratedUser.name = localUser.name;
        if (saveLocalData(migratedUser, false)) {
          localStorage.removeItem(LOCAL_DATA_KEY);
          showToast("Dữ liệu trên thiết bị đã được gắn với tài khoản bạn vừa đăng nhập.");
        }
        return migratedUser;
      }
    } catch (error) {
      console.error("Không thể chuyển dữ liệu học tập cũ:", error);
    }

    try {
      const legacyUsers = JSON.parse(localStorage.getItem(LEGACY_USERS_KEY) || "null");
      if (legacyUsers && typeof legacyUsers === "object" && !Array.isArray(legacyUsers)) {
        const accounts = Object.entries(legacyUsers)
          .filter(([, user]) => user && typeof user === "object" && !Array.isArray(user))
          .map(([key, user]) => ({ key, user }));
        const selectedAccount = accounts.find(({ key, user }) =>
          key.toLowerCase() === activeEmail || (typeof user.email === "string" && user.email.toLowerCase() === activeEmail)
        );
        const accountsToImport = selectedAccount ? [selectedAccount.user] : [];
        if (accountsToImport.length) {
          const account = accountsToImport[0];
          localUser.name = typeof account.name === "string" && account.name.trim()
            ? account.name.trim()
            : "Bạn học";
          localUser.avatar = typeof account.avatar === "string" ? account.avatar : "";
          if (typeof account.createdAt === "string") {
            localUser.createdAt = account.createdAt;
          }
          localUser.tasks = (Array.isArray(account.tasks) ? account.tasks : [])
            .map((task, index) => normalizeLocalTask(task, "legacy", index))
            .filter(Boolean);
          localUser.timetable = Array.isArray(account.timetable)
            ? account.timetable.map(normalizeTimetableEntry).filter(Boolean)
            : [];
          localUser.focusSessions = Array.isArray(account.focusSessions)
            ? account.focusSessions.filter(session => session && Number.isFinite(session.minutes) && Number.isFinite(session.completedAt))
              .map(session => ({ minutes: session.minutes, completedAt: session.completedAt }))
            : [];
          localUser.dailyLoginMs = account.dailyLoginMs && typeof account.dailyLoginMs === "object" && !Array.isArray(account.dailyLoginMs)
            ? Object.fromEntries(Object.entries(account.dailyLoginMs).filter(([, duration]) => Number.isFinite(duration) && duration >= 0))
            : {};
        } else if (accounts.length) {
          showToast("Không tìm thấy hồ sơ cũ khớp email này; dữ liệu cũ được giữ nguyên để tránh trộn tài khoản.", "error");
        }
      }
    } catch (error) {
      console.error("Không thể nhập dữ liệu học tập cũ:", error);
    }
    saveLocalData(localUser, false);
    return localUser;
  }

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    $("#toastRegion").append(toast);
    window.setTimeout(() => toast.remove(), 3400);
  }

  function formatDate(dateString, options = { day: "numeric", month: "short" }) {
    if (!dateString) return "";
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(uiLocale(), options).format(date);
  }

  function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  async function recordLoginTime() {
    if (!currentUser || !loginTrackingStartedAt) return;
    const now = Date.now();
    if (now <= loginTrackingStartedAt) return;
    let cursor = loginTrackingStartedAt;
    while (cursor < now) {
      const start = new Date(cursor);
      const dayEnd = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1).getTime();
      const end = Math.min(now, dayEnd);
      const day = localDateString(start);
      const duration = end - cursor;
      currentUser.dailyLoginMs[day] = (currentUser.dailyLoginMs[day] || 0) + duration;
      cursor = end;
    }
    loginTrackingStartedAt = document.hidden ? 0 : now;
    saveLocalData(currentUser, false);
    renderAnalyticsPage();
  }

  function stopLoginTracking() {
    recordLoginTime().catch(error => {
      console.error("Could not record login duration:", error);
    });
    loginTrackingStartedAt = 0;
  }

  function formatDuration(milliseconds) {
    const totalMinutes = Math.floor(milliseconds / 60000);
    if (totalMinutes < 1) return milliseconds > 0 ? `${Math.floor(milliseconds / 1000)} giây` : "0 phút";
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours ? `${hours} giờ${minutes ? ` ${minutes} phút` : ""}` : `${minutes} phút`;
  }

  function formatTimestamp(timestamp) {
    return new Intl.DateTimeFormat(uiLocale(), { day: "numeric", month: "short", year: "numeric" }).format(new Date(timestamp));
  }

  function initials(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase() : (parts[0] || "H").slice(0, 2).toUpperCase();
  }

  function setAvatar(element, user) {
    if (user.avatar) {
      element.textContent = "";
      element.style.backgroundImage = `url("${user.avatar}")`;
      element.style.backgroundSize = "cover";
      element.style.backgroundPosition = "center";
    } else {
      element.style.backgroundImage = "";
      element.textContent = initials(user.name);
    }
  }

  function renderApp() {
    if (!currentUser) return;
    const canSwitchPlans = currentUser.email.trim().toLowerCase() === "bill12122013@gmail.com";
    const currentPlanName = currentAccountPlan === "business" ? "Business" : currentAccountPlan === "pro" ? "Pro" : "Miễn phí";
    const tasks = currentUser.tasks;
    const done = tasks.filter(task => task.done).length;
    const active = tasks.filter(task => !task.done);
    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);
    const threeDaysFromToday = new Date(todayDate.getTime() + THREE_DAYS_MS);
    const todayKey = localDateString(todayDate);
    const threeDaysKey = localDateString(threeDaysFromToday);
    const upcoming = active.filter(task => task.dueDate && task.dueDate >= todayKey && task.dueDate <= threeDaysKey).length;
    const overdue = active.filter(task => task.dueDate && task.dueDate < todayKey).length;
    const greeting = new Date().getHours() < 12 ? "Chào buổi sáng" : new Date().getHours() < 18 ? "Chào buổi chiều" : "Chào buổi tối";

    $("#newUserWelcome").hidden = tasks.length > 0;
    $("#welcomeTitle").innerHTML = `${greeting}, ${escapeHtml(currentUser.name.split(/\s+/)[0])} <span>${new Date().getHours() < 18 ? "☀️" : "🌙"}</span>`;
    $("#todayLabel").textContent = new Intl.DateTimeFormat(uiLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()).toUpperCase();
    $("#totalStat").textContent = active.length;
    $("#upcomingStat").textContent = upcoming;
    $("#overdueStat").textContent = overdue;
    $("#doneStat").textContent = done;
    const focusedMinutes = currentUser.focusSessions.reduce((total, session) => total + session.minutes, 0);
    $("#focusHoursStat").textContent = focusedMinutes < 60
      ? `${focusedMinutes} phút`
      : `${(focusedMinutes / 60).toLocaleString(uiLocale(), { maximumFractionDigits: 1 })} giờ`;
    $("#navTaskCount").textContent = active.length;
    $("#sidebarName").textContent = currentUser.name;
    $("#sidebarPlan").textContent = canSwitchPlans ? `${currentPlanName} · Tặng riêng` : currentPlanName;
    $("#profileName").textContent = currentUser.name;
    $("#profileEmail").textContent = currentUser.email || "Tài khoản Firebase";
    $("#profileUserId").textContent = currentUser.id || "—";
    $("#infoEmail").textContent = "Đồng bộ riêng qua Firebase";
    $("#profileDone").textContent = `${done} bài`;
    $("#profilePlanBadge").textContent = canSwitchPlans
      ? `${currentPlanName.toUpperCase()} · TẶNG RIÊNG`
      : currentAccountPlan === "business"
        ? "HỌC TỐT BUSINESS"
        : currentAccountPlan === "pro"
          ? "HỌC TỐT PRO"
          : "GÓI HIỆN TẠI: MIỄN PHÍ";
    $("#infoPlan").textContent = currentAccountPlan === "business"
      ? "Học Tốt Business"
      : currentAccountPlan === "pro"
        ? (canSwitchPlans ? "Học Tốt Pro · Quyền truy cập miễn phí" : "Học Tốt Pro")
        : "Gói miễn phí";
    $("#profilePlanStatus").textContent = canSwitchPlans
      ? `Tài khoản này đang dùng ${currentPlanName} và được chuyển miễn phí giữa ba gói.`
      : `Bạn đang dùng gói ${currentPlanName}.`;
    $("#profilePlanNote").textContent = canSwitchPlans
      ? "Email bill12122013@gmail.com có thể chuyển đổi giữa các gói miễn phí; không phát sinh thanh toán."
      : "Giá và quyền lợi được hiển thị trước; thanh toán trực tuyến chưa khả dụng trong ứng dụng.";
    [["free", "#selectFreePlanButton"], ["pro", "#selectProPlanButton"], ["business", "#selectBusinessPlanButton"]]
      .forEach(([plan, selector]) => {
        const button = $(selector);
        button.hidden = !canSwitchPlans;
        button.disabled = currentAccountPlan === plan;
        button.textContent = currentAccountPlan === plan
          ? `Đang dùng ${plan === "free" ? "Miễn phí" : plan === "pro" ? "Pro" : "Business"}`
          : `Chuyển sang ${plan === "free" ? "Miễn phí" : plan === "pro" ? "Pro" : "Business"}`;
      });
    $("#buyProButton").hidden = canSwitchPlans;
    $("#buyProButton").textContent = currentAccountPlan === "pro" ? "Đang dùng Pro" : "Mua Pro · 49.000đ/tháng";
    $("#buyProButton").disabled = currentAccountPlan === "pro";
    $("#buyBusinessButton").hidden = canSwitchPlans;
    $("#buyBusinessButton").textContent = currentAccountPlan === "business" ? "Đang dùng Business" : "Mua Business · 79.000đ/tháng";
    $("#buyBusinessButton").disabled = currentAccountPlan === "business";
    $("#memberSince").textContent = formatDate(currentUser.createdAt, { month: "short", year: "numeric" });
    const notificationsEnabled = currentUser.notifications && "Notification" in window && Notification.permission === "granted";
    $("#notificationStatus").textContent = notificationsEnabled ? "Đang bật trên trình duyệt" : "Chưa bật thông báo";
    $("#notificationButton").classList.toggle("enabled", notificationsEnabled);
    const notificationLabel = notificationsEnabled ? "Tắt thông báo" : "Bật thông báo";
    $("#notificationButton").title = notificationLabel;
    $("#notificationButton").setAttribute("aria-label", notificationLabel);
    $("#notificationButtonText").textContent = notificationLabel;
    $("#notificationDot").hidden = Boolean(notificationsEnabled);
    setAvatar($("#sidebarAvatar"), currentUser);
    setAvatar($("#topAvatar"), currentUser);
    setAvatar($("#profileAvatar"), currentUser);
    renderStreak();
    awardCompletedQuests();
    renderGamification();
    updateFilterCounts();
    renderTasks($("#taskList"), true);
    renderTasks($("#fullTaskList"), false);
    renderCalendar();
    renderSubjectProgress();
    renderSubjectCatalog();
    renderTimetable();
    renderScheduledLessons();
    renderWeeklyAnalytics();
    renderRecentActivity();
    renderAnalyticsPage();
    renderProTools();
    scheduleDueNotifications();
  }

  function getStudyXpEntries() {
    const taskEntries = currentUser.tasks
      .filter(task => task.done && Number.isFinite(task.doneAt))
      .map(task => ({ at: task.doneAt, xp: 10 }));
    const focusEntries = currentUser.focusSessions.map(session => ({
      at: session.completedAt,
      xp: Math.floor(session.minutes / 5)
    }));
    const questEntries = currentUser.questClaims.map(claim => ({ at: claim.at, xp: claim.xp }));
    return [...taskEntries, ...focusEntries, ...questEntries];
  }

  function getLevelInfo(totalXp) {
    // Cấp N cần tổng 25 × N × (N − 1) XP: Cấp 2 = 50, Cấp 3 = 150, Cấp 4 = 300, Cấp 5 = 500...
    let level = 1;
    while (totalXp >= 25 * (level + 1) * level) level += 1;
    const floorXp = 25 * level * (level - 1);
    const nextXp = 25 * (level + 1) * level;
    return {
      level,
      floorXp,
      nextXp,
      progress: Math.min(100, ((totalXp - floorXp) / (nextXp - floorXp)) * 100)
    };
  }

  const LEVEL_TITLES = [[1, "Tân binh"], [3, "Chăm chỉ"], [5, "Siêu năng suất"], [8, "Học bá"], [12, "Bậc thầy"], [18, "Huyền thoại"]];
  const BADGE_DEFINITIONS = [
    { id: "start", icon: "🌱", name: "Bắt đầu hành trình", earned: stats => stats.totalXp > 0 },
    { id: "streak3", icon: "🔥", name: "Chuỗi 3 ngày", earned: stats => stats.streak >= 3 },
    { id: "streak7", icon: "🏅", name: "Chuỗi 7 ngày", earned: stats => stats.streak >= 7 },
    { id: "streak30", icon: "👑", name: "Chuỗi 30 ngày", earned: stats => stats.streak >= 30 },
    { id: "focus5h", icon: "⏱️", name: "Tập trung 5 giờ", earned: stats => stats.focusMinutes >= 300 },
    { id: "focus10h", icon: "🧘", name: "Tập trung 10 giờ", earned: stats => stats.focusMinutes >= 600 },
    { id: "tasks50", icon: "📗", name: "50 bài hoàn thành", earned: stats => stats.tasksDone >= 50 },
    { id: "tasks100", icon: "🏆", name: "100 bài hoàn thành", earned: stats => stats.tasksDone >= 100 }
  ];
  const BADGE_BY_ID = new Map(BADGE_DEFINITIONS.map(badge => [badge.id, badge]));

  function getLevelTitle(level) {
    return LEVEL_TITLES.filter(([minLevel]) => level >= minLevel).pop()[1];
  }

  function getBadgeState() {
    const stats = {
      totalXp: getGamificationSummary().totalXp,
      streak: getCurrentStreak(getStudyDays()).streak,
      focusMinutes: currentUser.focusSessions.reduce((total, session) => total + session.minutes, 0),
      tasksDone: currentUser.tasks.filter(task => task.done).length
    };
    return BADGE_DEFINITIONS.map(badge => ({ id: badge.id, icon: badge.icon, name: badge.name, earned: badge.earned(stats) }));
  }

  function getPublicBadgeInfo() {
    if (!currentUser) return { title: "", badges: [] };
    return {
      title: getLevelTitle(getLevelInfo(getGamificationSummary().totalXp).level),
      badges: getBadgeState().filter(badge => badge.earned).map(badge => badge.id)
    };
  }

  function grantBonusXp(claimId, xp, message) {
    if (!currentUser || typeof claimId !== "string" || !claimId || claimId.length > 80) return false;
    if (currentUser.questClaims.some(claim => claim.id === claimId)) return false;
    currentUser.questClaims = [...currentUser.questClaims, { id: claimId, xp: Math.min(Math.max(0, Math.floor(xp)), 200), at: Date.now() }];
    if (!saveLocalData()) return false;
    if (message) showToast(message);
    renderGamification();
    return true;
  }

  function getQuestContext() {
    const now = new Date();
    const todayKey = localDateString(now);
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weekKey = localDateString(monday);
    const dayOf = timestamp => Number.isFinite(timestamp) ? localDateString(new Date(timestamp)) : "";
    const doneTasks = currentUser.tasks.filter(task => task.done && Number.isFinite(task.doneAt));
    const studyDays = getStudyDays();
    return {
      todayKey,
      weekKey,
      tasksDoneToday: doneTasks.filter(task => dayOf(task.doneAt) === todayKey).length,
      tasksCreatedToday: currentUser.tasks.filter(task => dayOf(task.createdAt) === todayKey).length,
      tasksDoneWeek: doneTasks.filter(task => dayOf(task.doneAt) >= weekKey).length,
      tasksDoneTotal: doneTasks.length,
      subjectsDoneToday: new Set(doneTasks.filter(task => dayOf(task.doneAt) === todayKey).map(task => task.subject || "Khác")).size,
      subjectsDoneWeek: new Set(doneTasks.filter(task => dayOf(task.doneAt) >= weekKey).map(task => task.subject || "Khác")).size,
      focusSessionsToday: currentUser.focusSessions.filter(session => dayOf(session.completedAt) === todayKey).length,
      focusSessionsWeek: currentUser.focusSessions.filter(session => dayOf(session.completedAt) >= weekKey).length,
      focusSessionsTotal: currentUser.focusSessions.length,
      focusMinutesTotal: currentUser.focusSessions.reduce((total, session) => total + session.minutes, 0),
      focusMinutesToday: currentUser.focusSessions
        .filter(session => dayOf(session.completedAt) === todayKey)
        .reduce((total, session) => total + session.minutes, 0),
      focusMinutesWeek: currentUser.focusSessions
        .filter(session => dayOf(session.completedAt) >= weekKey)
        .reduce((total, session) => total + session.minutes, 0),
      studyDaysWeek: Array.from(studyDays).filter(day => day >= weekKey).length,
      streak: getCurrentStreak(studyDays).streak
    };
  }

  function questClaimId(quest, ctx) {
    const period = quest.scope === "daily" ? ctx.todayKey : quest.scope === "weekly" ? ctx.weekKey : "once";
    return `${quest.id}:${period}`;
  }

  function awardCompletedQuests() {
    if (!currentUser) return;
    const ctx = getQuestContext();
    const claimed = new Set(currentUser.questClaims.map(claim => claim.id));
    const now = Date.now();
    const earned = QUEST_DEFINITIONS
      .filter(quest => !claimed.has(questClaimId(quest, ctx)) && quest.progress(ctx) >= quest.target)
      .map(quest => ({ id: questClaimId(quest, ctx), xp: quest.xp, at: now, title: quest.title }));
    if (!earned.length) return;
    currentUser.questClaims = [...currentUser.questClaims, ...earned.map(({ id, xp, at }) => ({ id, xp, at }))];
    if (!saveLocalData()) return;
    earned.forEach(quest => showToast(`🎯 Xong nhiệm vụ "${quest.title}" · +${quest.xp} XP cho cây`));
  }

  function renderQuests() {
    const container = $("#questList");
    if (!container || !currentUser) return;
    const ctx = getQuestContext();
    const claimed = new Set(currentUser.questClaims.map(claim => claim.id));
    const groups = [["daily", "Hằng ngày"], ["weekly", "Hằng tuần"], ["once", "Thành tựu"]];
    let completedCount = 0;
    const sections = groups.map(([scope, label]) => {
      const section = document.createElement("section");
      section.className = "quest-group";
      const heading = document.createElement("h3");
      heading.textContent = label;
      const list = document.createElement("ul");
      list.className = "quest-list";
      QUEST_DEFINITIONS.filter(quest => quest.scope === scope).forEach(quest => {
        const isClaimed = claimed.has(questClaimId(quest, ctx));
        const value = isClaimed ? quest.target : Math.max(0, quest.progress(ctx));
        const complete = isClaimed || value >= quest.target;
        if (complete) completedCount += 1;
        const item = document.createElement("li");
        item.className = `quest-item${complete ? " complete" : ""}`;
        const icon = document.createElement("span");
        icon.className = "quest-icon";
        icon.textContent = complete ? "✓" : quest.icon;
        const copy = document.createElement("div");
        copy.className = "quest-copy";
        const title = document.createElement("strong");
        title.textContent = quest.title;
        const track = document.createElement("div");
        track.className = "quest-track";
        const bar = document.createElement("span");
        bar.style.width = `${Math.min(100, (value / quest.target) * 100)}%`;
        track.append(bar);
        const detail = document.createElement("small");
        detail.textContent = `${Math.min(value, quest.target)}/${quest.target} ${quest.unit}`;
        copy.append(title, track, detail);
        const reward = document.createElement("span");
        reward.className = "quest-reward";
        reward.textContent = complete ? `Đã nhận +${quest.xp} XP` : `+${quest.xp} XP`;
        item.append(icon, copy, reward);
        list.append(item);
      });
      section.append(heading, list);
      return section;
    });
    container.replaceChildren(...sections);
    $("#questSummary").textContent = `${completedCount}/${QUEST_DEFINITIONS.length} đã xong`;
  }

  function getGamificationSummary() {
    const entries = getStudyXpEntries();
    const now = new Date();
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weekKey = localDateString(monday);
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return {
      totalXp: entries.reduce((total, entry) => total + entry.xp, 0),
      weeklyXp: entries
        .filter(entry => localDateString(new Date(entry.at)) >= weekKey)
        .reduce((total, entry) => total + entry.xp, 0),
      monthlyXp: entries
        .filter(entry => {
          const date = new Date(entry.at);
          return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
        })
        .reduce((total, entry) => total + entry.xp, 0),
      weekKey,
      monthKey
    };
  }

  function getStudyDays() {
    const studyDays = new Set();
    currentUser.tasks.forEach(task => {
      if (task.doneAt) studyDays.add(localDateString(new Date(task.doneAt)));
    });
    currentUser.focusSessions.forEach(session => studyDays.add(localDateString(new Date(session.completedAt))));
    return studyDays;
  }

  function getCurrentStreak(studyDays) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = localDateString(today);
    const hasStudiedToday = studyDays.has(todayKey);
    const anchor = new Date(today);
    if (!hasStudiedToday) anchor.setDate(anchor.getDate() - 1);
    let streak = 0;
    while (studyDays.has(localDateString(anchor))) {
      streak += 1;
      anchor.setDate(anchor.getDate() - 1);
    }
    return { streak, hasStudiedToday };
  }

  function renderGamification() {
    const summary = getGamificationSummary();
    const stages = [
      { min: 0, max: 50, emoji: "🌱", name: "Hạt mầm" },
      { min: 50, max: 150, emoji: "🌿", name: "Cây non" },
      { min: 150, max: 350, emoji: "🪴", name: "Cây đang lớn" },
      { min: 350, max: 700, emoji: "🌳", name: "Cây trưởng thành" },
      { min: 700, max: Infinity, emoji: "🌸", name: "Cây nở hoa" }
    ];
    const stage = stages.slice().reverse().find(item => summary.totalXp >= item.min) || stages[0];
    const progress = Number.isFinite(stage.max)
      ? Math.min(100, ((summary.totalXp - stage.min) / (stage.max - stage.min)) * 100)
      : 100;
    $("#companionPlant").textContent = stage.emoji;
    $("#companionPlant").setAttribute("aria-label", stage.name);
    $("#companionStage").textContent = stage.name;
    $("#companionXp").textContent = `${summary.totalXp.toLocaleString(uiLocale())} XP`;
    $("#companionProgress").style.width = `${progress}%`;
    $("#companionProgress").parentElement.setAttribute("aria-valuenow", String(Math.round(progress)));
    $("#companionNextStage").textContent = Number.isFinite(stage.max)
      ? `Còn ${Math.max(0, stage.max - summary.totalXp)} XP để cây lớn hơn`
      : "Cây đã nở hoa rực rỡ!";
    const levelInfo = getLevelInfo(summary.totalXp);
    if (knownLevel !== null && levelInfo.level > knownLevel) {
      showToast(`🎉 Chúc mừng! Bạn đã lên Cấp ${levelInfo.level}`);
    }
    knownLevel = levelInfo.level;
    $("#companionLevel").textContent = `Cấp ${levelInfo.level} · ${getLevelTitle(levelInfo.level)}`;
    $("#companionLevelText").textContent = `Còn ${Math.max(0, levelInfo.nextXp - summary.totalXp)} XP để lên Cấp ${levelInfo.level + 1}`;
    $("#companionLevelProgress").style.width = `${levelInfo.progress}%`;

    const badges = getBadgeState();
    const badgeList = $("#studyBadges");
    badgeList.replaceChildren(...badges.map(badge => {
      const item = document.createElement("li");
      item.className = `study-badge${badge.earned ? " earned" : ""}`;
      item.textContent = `${badge.icon} ${badge.name}`;
      item.setAttribute("aria-label", `${badge.name}${badge.earned ? ", đã đạt" : ", chưa đạt"}`);
      return item;
    }));
    renderQuests();
    renderLeaderboard();
  }

  function renderStreak() {
    const { streak, hasStudiedToday } = getCurrentStreak(getStudyDays());
    $("#streakCount").textContent = `🔥 ${streak} ngày`;
    $("#streakNudge").hidden = hasStudiedToday;
    $("#streakNudge").textContent = streak
      ? "Học chút để giữ chuỗi hôm nay."
      : "Bắt đầu chuỗi hôm nay nhé.";
  }

  function renderLeaderboard() {
    const list = $("#leaderboardList");
    if (!list || !currentUser) return;
    const scope = $("#leaderboardScope").value;
    const period = $("#leaderboardPeriod").value;
    const summary = getGamificationSummary();
    const periodXp = period === "month" ? "monthlyXp" : "weeklyXp";
    const periodKey = period === "month" ? "monthKey" : "weekKey";
    const expectedKey = period === "month" ? summary.monthKey : summary.weekKey;
    const self = {
      uid: currentUser.id,
      name: currentUser.name,
      xp: summary[periodXp]
    };
    const rows = new Map(leaderboardData.map(person => [person.uid, {
      uid: person.uid,
      name: person.name || "Bạn học",
      title: person.title || "",
      badges: Array.isArray(person.badges) ? person.badges : [],
      xp: person[periodKey] === expectedKey ? person[periodXp] || 0 : 0
    }]));
    rows.set(self.uid, self);
    const ranked = Array.from(rows.values()).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name, "vi"));
    const myRank = ranked.findIndex(person => person.uid === self.uid) + 1;
    $("#leaderboardMyRank").textContent = `Hạng ${myRank}/${ranked.length}`;
    $("#leaderboardMyXp").textContent = `${self.xp.toLocaleString(uiLocale())} XP`;

    const message = $("#leaderboardMessage");
    message.textContent = leaderboardLoading
      ? "Đang tải bảng xếp hạng…"
      : leaderboardError
        ? leaderboardError
        : ranked.length <= 1
          ? (scope === "friends" ? "Kết bạn để cùng xem thứ hạng nhé." : "Chọn lớp có thành viên để xem thứ hạng.")
          : "";
    message.hidden = !message.textContent;
    list.replaceChildren(...ranked.map((person, index) => {
      const item = document.createElement("li");
      item.className = `leaderboard-row${person.uid === self.uid ? " current-user" : ""}`;
      const rank = document.createElement("span");
      rank.className = "leaderboard-rank";
      rank.textContent = String(index + 1);
      const identity = document.createElement("span");
      identity.className = "leaderboard-identity";
      const name = document.createElement("strong");
      name.textContent = person.name;
      const label = document.createElement("small");
      const info = person.uid === self.uid ? getPublicBadgeInfo() : person;
      label.textContent = `${person.uid === self.uid ? "Bạn" : "Thành viên"}${info.title ? ` · ${info.title}` : ""}`;
      identity.append(name, label);
      const earnedBadges = (Array.isArray(info.badges) ? info.badges : []).map(id => BADGE_BY_ID.get(id)).filter(Boolean);
      if (earnedBadges.length) {
        const badgeRow = document.createElement("span");
        badgeRow.className = "leaderboard-badges";
        badgeRow.textContent = earnedBadges.map(badge => badge.icon).join(" ");
        badgeRow.title = earnedBadges.map(badge => badge.name).join(", ");
        identity.append(badgeRow);
      }
      const xp = document.createElement("strong");
      xp.className = "leaderboard-xp";
      xp.textContent = `${person.xp.toLocaleString(uiLocale())} XP`;
      item.append(rank, identity, xp);
      return item;
    }));
  }

  function requestLeaderboard() {
    const scope = $("#leaderboardScope").value;
    const classId = $("#leaderboardClass").value;
    if (scope === "class" && !classId) {
      leaderboardData = [];
      leaderboardLoading = false;
      leaderboardError = "Bạn chưa có lớp học để xếp hạng.";
      renderLeaderboard();
      return;
    }
    leaderboardLoading = true;
    leaderboardError = "";
    renderLeaderboard();
    window.dispatchEvent(new CustomEvent("hoctot:leaderboard-request", {
      detail: { scope, classId, period: $("#leaderboardPeriod").value }
    }));
  }

  function updateLeaderboardClasses(classes) {
    const select = $("#leaderboardClass");
    const previous = select.value;
    const leaderboardClassrooms = Array.isArray(classes) ? classes : [];
    select.replaceChildren(...leaderboardClassrooms.map(classroom => {
      const option = document.createElement("option");
      option.value = classroom.id;
      option.textContent = classroom.name;
      return option;
    }));
    if (leaderboardClassrooms.some(classroom => classroom.id === previous)) {
      select.value = previous;
    }
    $("#leaderboardClassPicker").hidden = $("#leaderboardScope").value !== "class";
    if ($("#leaderboardScope").value === "class" && select.value) requestLeaderboard();
  }

  function celebrateCompletion() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1000";
    document.body.append(canvas);
    context.scale(ratio, ratio);
    const colors = ["#7664dc", "#42a47c", "#e7a176", "#66a2c6", "#d1788b", "#f0ca70"];
    const pieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * width,
      y: -Math.random() * height * 0.4,
      speed: 2 + Math.random() * 4,
      drift: (Math.random() - 0.5) * 2.4,
      size: 4 + Math.random() * 5,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.18,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    const startedAt = performance.now();
    const draw = now => {
      const progress = (now - startedAt) / 1800;
      context.clearRect(0, 0, width, height);
      pieces.forEach(piece => {
        piece.x += piece.drift;
        piece.y += piece.speed;
        piece.angle += piece.spin;
        context.save();
        context.translate(piece.x, piece.y);
        context.rotate(piece.angle);
        context.globalAlpha = Math.max(0, 1 - progress);
        context.fillStyle = piece.color;
        context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.65);
        context.restore();
      });
      if (progress < 1) window.requestAnimationFrame(draw);
      else canvas.remove();
    };
    window.requestAnimationFrame(draw);
  }

  function renderProTools() {
    $("#proAccessBadge").textContent = currentAccountPlan === "business"
      ? "HỌC TỐT BUSINESS"
      : currentAccountPlan === "pro"
        ? "HỌC TỐT PRO"
        : "TẤT CẢ CÔNG CỤ · MIỄN PHÍ";

    const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyTasks = currentUser.tasks.filter(task => task.doneAt && task.doneAt >= weekStart).length;
    const weeklyMinutes = currentUser.focusSessions
      .filter(session => session.completedAt >= weekStart)
      .reduce((total, session) => total + session.minutes, 0);
    $("#weeklyTasksDone").textContent = weeklyTasks;
    $("#weeklyFocusTime").textContent = weeklyMinutes < 60
      ? `${weeklyMinutes} phút`
      : `${Math.floor(weeklyMinutes / 60)} giờ ${weeklyMinutes % 60 ? `${weeklyMinutes % 60} phút` : ""}`.trim();
    $("#weeklyReportMessage").textContent = weeklyTasks || weeklyMinutes
      ? "Bạn đã duy trì nhịp học trong 7 ngày vừa qua. Tiếp tục nhé!"
      : "Hoàn thành bài tập và phiên Pomodoro để xem thống kê tuần.";
    const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      const key = localDateString(date);
      return {
        key,
        label: new Intl.DateTimeFormat(uiLocale(), { weekday: "short" }).format(date),
        count: currentUser.tasks.filter(task => task.doneAt && localDateString(new Date(task.doneAt)) === key).length
      };
    });
    const maxDaily = Math.max(1, ...lastSevenDays.map(day => day.count));
    $("#weeklyChart").innerHTML = lastSevenDays.map(day => {
      const height = day.count ? Math.max(12, Math.round(day.count / maxDaily * 100)) : 3;
      return `<div class="weekly-chart-day" title="${escapeHtml(day.label)}: ${day.count} bài"><span class="weekly-chart-bar" style="height:${height}%"></span><small>${escapeHtml(day.label)}</small></div>`;
    }).join("");
    renderFocusTimer();
  }

  function renderSubjectProgress() {
    const totals = new Map();
    currentUser.tasks.forEach(task => {
      const subject = task.subject || "Khác";
      const record = totals.get(subject) || { total: 0, done: 0 };
      record.total += 1;
      if (task.done) record.done += 1;
      totals.set(subject, record);
    });
    const entries = Array.from(totals.entries()).sort((a, b) => b[1].total - a[1].total).slice(0, 5);
    if (!entries.length) {
      $("#subjectProgressList").innerHTML = `<div class="dashboard-empty"><span>📚</span><strong>Chưa có tiến độ môn học</strong><small>Thêm bài tập và chọn môn để theo dõi tại đây.</small></div>`;
      return;
    }
    $("#subjectProgressList").innerHTML = entries.map(([subject, progress]) => {
      const percentage = Math.round(progress.done / progress.total * 100);
      return `<div class="subject-progress-row"><span class="subject-progress-icon">${escapeHtml(subject.slice(0, 1))}</span><strong>${escapeHtml(subject)}</strong><div class="subject-progress-track"><span style="width:${percentage}%"></span></div><span class="subject-progress-percent">${percentage}%</span><small>${progress.done}/${progress.total} bài</small></div>`;
    }).join("");
  }

  function renderSubjectCatalog() {
    const taskCounts = new Map();
    currentUser.tasks.forEach(task => {
      const subject = subjectNames.includes(task.subject) ? task.subject : "Khác";
      const count = taskCounts.get(subject) || { total: 0, done: 0 };
      count.total += 1;
      if (task.done) count.done += 1;
      taskCounts.set(subject, count);
    });
    $("#subjectGroups").innerHTML = subjectGroups.map(group => `
      <section class="subject-group">
        <div class="subject-group-heading"><h2>${escapeHtml(group.title)}</h2><span>${group.subjects.length} môn</span></div>
        <div class="subject-cards">${group.subjects.map(subject => {
          const count = taskCounts.get(subject) || { total: 0, done: 0 };
          return `<article class="panel subject-card"><span class="subject-card-icon">${escapeHtml(subject.slice(0, 1))}</span><div class="subject-card-copy"><h3>${escapeHtml(subject)}</h3><p>${count.total} bài · ${count.done} đã xong</p></div><button class="button button-soft" type="button" data-subject-add="${escapeHtml(subject)}">＋ Thêm bài</button></article>`;
        }).join("")}</div>
      </section>
    `).join("");
  }

  function renderScheduledLessons() {
    const scheduled = currentUser.tasks
      .filter(task => task.dueDate)
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    $("#scheduledLessonsList").innerHTML = scheduled.map(task => `
      <article class="scheduled-lesson ${task.done ? "is-done" : ""}">
        <div class="schedule-date"><strong>${escapeHtml(formatDate(task.dueDate, { day: "numeric" }))}</strong><span>${escapeHtml(formatDate(task.dueDate, { month: "short", year: "numeric" }))}</span></div>
        <div class="schedule-copy"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.subject || "Khác")} · ${task.done ? "Đã hoàn thành" : "Đang thực hiện"}</span></div>
        <button class="text-button" type="button" data-schedule-edit="${escapeHtml(task.id)}">Chỉnh sửa <span>→</span></button>
      </article>
    `).join("");
    $("#emptySchedule").hidden = scheduled.length > 0;
  }

  function renderTimetable() {
    const entries = currentUser.timetable.filter(entry => !Number.isFinite(entry.deletedAt));
    const dayOrder = new Map(timetableDays.map((day, index) => [day.value, index]));
    entries.sort((a, b) => dayOrder.get(a.weekday) - dayOrder.get(b.weekday)
      || a.startTime.localeCompare(b.startTime));
    $("#timetableGrid").innerHTML = timetableDays.map(day => {
      const lessons = entries.filter(entry => entry.weekday === day.value);
      return `
        <section class="timetable-day">
          <h3>${day.label}</h3>
          <div class="timetable-day-lessons">
            ${lessons.length ? lessons.map(entry => `
              <article class="timetable-entry">
                <time class="timetable-time">${escapeHtml(entry.startTime)}–${escapeHtml(entry.endTime)}</time>
                <div class="timetable-entry-copy">
                  <strong>${escapeHtml(entry.subject)}</strong>
                  ${entry.location || entry.note ? `<span>${escapeHtml([entry.location, entry.note].filter(Boolean).join(" · "))}</span>` : ""}
                </div>
                <div class="timetable-entry-actions">
                  <button class="text-button" type="button" data-timetable-edit="${escapeHtml(entry.id)}">Sửa</button>
                  <button class="text-button timetable-delete" type="button" data-timetable-delete="${escapeHtml(entry.id)}">Xóa</button>
                </div>
              </article>
            `).join("") : `<p class="timetable-day-empty">Chưa có tiết học</p>`}
          </div>
        </section>
      `;
    }).join("");
    $("#emptyTimetable").hidden = entries.length > 0;
  }

  function openTimetableEntry(entry = null) {
    $("#timetableForm").reset();
    $("#timetableId").value = entry ? entry.id : "";
    $("#timetableModalTitle").textContent = entry ? "Chỉnh sửa tiết học" : "Thêm tiết học";
    $("#saveTimetableButton").textContent = entry ? "Lưu thay đổi" : "Thêm vào thời khóa biểu";
    if (entry) {
      $("#timetableSubject").value = entry.subject;
      $("#timetableWeekday").value = String(entry.weekday);
      $("#timetableStartTime").value = entry.startTime;
      $("#timetableEndTime").value = entry.endTime;
      $("#timetableLocation").value = entry.location;
      $("#timetableNote").value = entry.note;
    }
    openModal("timetableModal");
    $("#timetableSubject").focus();
  }

  function renderWeeklyAnalytics() {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      const key = localDateString(date);
      return {
        key,
        label: new Intl.DateTimeFormat(uiLocale(), { weekday: "short" }).format(date),
        count: currentUser.tasks.filter(task => task.doneAt && localDateString(new Date(task.doneAt)) === key).length
      };
    });
    const completed = days.reduce((total, day) => total + day.count, 0);
    $("#analyticsDoneCount").textContent = `${completed} bài`;
    const maxCount = Math.max(1, ...days.map(day => day.count));
    const x = index => 40 + index * 75;
    const y = count => 130 - count / maxCount * 90;
    const points = days.map((day, index) => `${x(index)},${y(day.count)}`).join(" ");
    const grid = [40, 70, 100, 130].map(level => `<line x1="34" y1="${level}" x2="500" y2="${level}" class="chart-grid-line"></line>`).join("");
    const markers = days.map((day, index) => `<circle cx="${x(index)}" cy="${y(day.count)}" r="4" class="chart-marker"><title>${escapeHtml(day.label)}: ${day.count} bài</title></circle><text x="${x(index)}" y="157" text-anchor="middle" class="chart-day-label">${escapeHtml(day.label)}</text>`).join("");
    $("#weeklyAnalytics").innerHTML = `<svg viewBox="0 0 520 170" role="img" aria-label="Biểu đồ bài tập hoàn thành trong 7 ngày">${grid}<polyline points="${points}" class="chart-line"></polyline>${markers}</svg>`;
  }

  function renderAnalyticsPage() {
    const completedBySubject = new Map();
    const completedTasks = currentUser.tasks.filter(task => task.done);
    completedTasks.forEach(task => {
      const subject = subjectNames.includes(task.subject) ? task.subject : "Khác";
      completedBySubject.set(subject, (completedBySubject.get(subject) || 0) + 1);
    });
    const subjectStats = subjectNames
      .map(subject => ({ label: subject, value: completedBySubject.get(subject) || 0 }))
      .filter(subject => subject.value > 0)
      .sort((a, b) => b.value - a.value);
    const total = subjectStats.reduce((sum, subject) => sum + subject.value, 0);
    const today = localDateString(new Date());
    $("#analyticsCompletedTotal").textContent = completedTasks.length;
    $("#todayLoginDuration").textContent = formatDuration(currentUser.dailyLoginMs[today] || 0);
    $("#mostCompletedSubject").textContent = subjectStats.length
      ? `${subjectStats[0].label} · ${subjectStats[0].value} bài`
      : "Chưa có dữ liệu";

    if (total) {
      let start = 0;
      const segments = subjectStats.map((subject, index) => {
        const end = start + subject.value / total * 100;
        const segment = `${chartColors[index % chartColors.length]} ${start}% ${end}%`;
        start = end;
        return segment;
      });
      $("#subjectPieChart").style.background = `conic-gradient(${segments.join(", ")})`;
      $("#subjectPieChart").setAttribute("aria-label", `Biểu đồ quạt: ${subjectStats.map(subject => `${subject.label} ${Math.round(subject.value / total * 100)}%`).join(", ")}`);
      $("#subjectPieLegend").innerHTML = subjectStats.map((subject, index) => `
        <div class="pie-legend-row"><span style="background:${chartColors[index % chartColors.length]}"></span><strong>${escapeHtml(subject.label)}</strong><small>${subject.value} bài · ${Math.round(subject.value / total * 100)}%</small></div>
      `).join("");
    } else {
      $("#subjectPieChart").style.background = "#efedf5";
      $("#subjectPieChart").setAttribute("aria-label", "Chưa có bài tập hoàn thành để thống kê");
      $("#subjectPieLegend").innerHTML = `<div class="analytics-chart-empty">Hoàn thành bài tập để xem tỷ lệ theo môn.</div>`;
    }

    renderLineChart(
      $("#subjectCompletionChart"),
      subjectStats,
      "Số bài hoàn thành theo môn",
      value => `${value} bài`,
      "Chưa có bài tập hoàn thành."
    );
    const dailyLogin = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      const key = localDateString(date);
      return {
        label: new Intl.DateTimeFormat(uiLocale(), { weekday: "short" }).format(date),
        value: Math.round((currentUser.dailyLoginMs[key] || 0) / 60000),
        fullDate: formatDate(key, { day: "numeric", month: "short" })
      };
    });
    renderLineChart(
      $("#dailyLoginChart"),
      dailyLogin,
      "Thời gian mở ứng dụng mỗi ngày trong 7 ngày gần nhất",
      value => formatDuration(value * 60000),
      null
    );
  }

  function renderLineChart(container, entries, title, formatValue, emptyMessage) {
    if (!entries.length && emptyMessage) {
      container.innerHTML = `<div class="analytics-chart-empty">${escapeHtml(emptyMessage)}</div>`;
      return;
    }
    const width = 600;
    const height = 220;
    const left = 34;
    const right = 18;
    const maxValue = Math.max(1, ...entries.map(entry => entry.value));
    const x = index => entries.length < 2
      ? (width - left - right) / 2 + left
      : left + index * (width - left - right) / (entries.length - 1);
    const y = value => 158 - value / maxValue * 112;
    const points = entries.map((entry, index) => `${x(index)},${y(entry.value)}`).join(" ");
    const grid = [46, 83, 120, 158]
      .map(level => `<line x1="${left}" y1="${level}" x2="${width - right}" y2="${level}" class="chart-grid-line"></line>`)
      .join("");
    const markers = entries.map((entry, index) => {
      const tooltip = `${entry.label}${entry.fullDate ? ` · ${entry.fullDate}` : ""}: ${formatValue(entry.value)}`;
      const tooltipWidth = 174;
      const tooltipX = Math.max(4, Math.min(width - tooltipWidth - 4, x(index) - tooltipWidth / 2));
      const tooltipY = Math.max(4, y(entry.value) - 50);
      const tooltipLabel = entry.fullDate ? `${entry.label} · ${entry.fullDate}` : entry.label;
      return `<g class="chart-point" tabindex="0" role="img" aria-label="${escapeHtml(tooltip)}"><circle cx="${x(index)}" cy="${y(entry.value)}" r="12" class="chart-hit-area"></circle><circle cx="${x(index)}" cy="${y(entry.value)}" r="4" class="chart-marker"></circle><g class="chart-tooltip" aria-hidden="true"><rect x="${tooltipX}" y="${tooltipY}" width="${tooltipWidth}" height="42" rx="8"></rect><text x="${tooltipX + tooltipWidth / 2}" y="${tooltipY + 16}" text-anchor="middle" class="chart-tooltip-label">${escapeHtml(tooltipLabel)}</text><text x="${tooltipX + tooltipWidth / 2}" y="${tooltipY + 33}" text-anchor="middle" class="chart-tooltip-value">${escapeHtml(formatValue(entry.value))}</text></g></g><text x="${x(index)}" y="188" text-anchor="middle" class="chart-day-label">${escapeHtml(entry.label)}</text>`;
    }).join("");
    container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(title)}">${grid}<polyline points="${points}" class="chart-line"></polyline>${markers}</svg>`;
  }

  function renderRecentActivity() {
    const activities = [];
    currentUser.tasks.forEach(task => {
      if (task.createdAt) activities.push({ at: task.createdAt, icon: "＋", type: "created", text: `Đã thêm bài tập “${task.title}”` });
      if (task.doneAt) activities.push({ at: task.doneAt, icon: "✓", type: "done", text: `Đã hoàn thành “${task.title}”` });
    });
    currentUser.focusSessions.forEach(session => activities.push({ at: session.completedAt, icon: "◷", type: "focus", text: `Hoàn thành phiên tập trung ${session.minutes} phút` }));
    activities.sort((a, b) => b.at - a.at);
    const recent = activities.slice(0, 5);
    $("#activityList").innerHTML = recent.length
      ? recent.map(activity => `<div class="activity-row"><span class="activity-icon activity-${activity.type}">${activity.icon}</span><span class="activity-text">${escapeHtml(activity.text)}</span><time>${escapeHtml(formatTimestamp(activity.at))}</time></div>`).join("")
      : `<div class="dashboard-empty compact-empty"><span>✦</span><strong>Hành trình của bạn bắt đầu từ đây</strong><small>Hoạt động sẽ xuất hiện khi bạn thêm hoặc hoàn thành bài tập.</small></div>`;
  }

  function renderFocusTimer() {
    const remaining = focusTimerDeadline
      ? Math.max(0, Math.ceil((focusTimerDeadline - Date.now()) / 1000))
      : focusTimerRemaining;
    $("#focusTimerDisplay").textContent = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
    $("#focusStartButton").textContent = focusTimerDeadline ? "Tạm dừng" : "Bắt đầu phiên";
    $("#focusTimerMessage").textContent = focusTimerDeadline
      ? "Bạn đang tập trung. Cứ bình tĩnh làm từng bước."
      : focusTimerPausedByVisibility
        ? "Đồng hồ tạm dừng khi bạn rời khỏi tab."
      : "Một phiên tập trung ngắn, không xao nhãng.";
  }

  function pauseFocusTimer() {
    if (!focusTimerDeadline) return false;
    focusTimerRemaining = Math.max(0, Math.ceil((focusTimerDeadline - Date.now()) / 1000));
    focusTimerDeadline = 0;
    window.clearInterval(focusTimerInterval);
    focusTimerInterval = null;
    if (focusTimerRemaining <= 0) {
      completeFocusTimer();
      return false;
    }
    renderFocusTimer();
    return true;
  }

  function runFocusTimer() {
    if (!currentUser || document.hidden || focusTimerDeadline) return;
    if (focusTimerRemaining <= 0) focusTimerRemaining = POMODORO_SECONDS;
    prepareFocusAudio();
    focusTimerDeadline = Date.now() + focusTimerRemaining * 1000;
    focusTimerInterval = window.setInterval(() => {
      if (Date.now() < focusTimerDeadline) {
        renderFocusTimer();
        return;
      }
      completeFocusTimer();
    }, 1000);
    renderFocusTimer();
  }

  function completeFocusTimer() {
    if (focusTimerInterval) window.clearInterval(focusTimerInterval);
    focusTimerInterval = null;
    focusTimerDeadline = 0;
    focusTimerRemaining = POMODORO_SECONDS;
    focusTimerPausedByVisibility = false;
    renderFocusTimer();
    announceFocusCompletion();
    recordFocusSession().catch(error => {
      console.error("Could not save focus session:", error);
      showToast("Không thể lưu phiên tập trung. Thử lại sau nhé.", "error");
    });
  }

  function startFocusTimer() {
    if (!currentUser) return;
    if (focusTimerDeadline) {
      focusTimerPausedByVisibility = false;
      pauseFocusTimer();
      return;
    }
    if (document.hidden) return;
    focusTimerPausedByVisibility = false;
    runFocusTimer();
  }

  function prepareFocusAudio() {
    if (!window.AudioContext) return;
    try {
      if (!focusAudioContext || focusAudioContext.state === "closed") {
        focusAudioContext = new window.AudioContext();
      }
      if (focusAudioContext.state === "suspended") {
        focusAudioContext.resume().catch(error => console.error("Không thể bật âm thanh Pomodoro:", error));
      }
    } catch (error) {
      console.error("Không thể khởi tạo âm thanh Pomodoro:", error);
    }
  }

  function announceFocusCompletion() {
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("Học Tốt · Hoàn thành phiên tập trung", {
          body: `Bạn đã tập trung ${POMODORO_MINUTES} phút. Nghỉ ngơi một chút nhé!`
        });
        return;
      } catch (error) {
        console.error("Không thể gửi thông báo Pomodoro:", error);
      }
    }
    if (!focusAudioContext || focusAudioContext.state === "closed") return;
    try {
      const oscillator = focusAudioContext.createOscillator();
      const gain = focusAudioContext.createGain();
      const now = focusAudioContext.currentTime;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      oscillator.connect(gain);
      gain.connect(focusAudioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.56);
    } catch (error) {
      console.error("Không thể phát âm báo Pomodoro:", error);
      showToast("Phiên tập trung đã kết thúc nhưng không thể phát âm báo.", "error");
    }
  }

  async function recordFocusSession() {
    currentUser.focusSessions.unshift({
      id: newLocalId(),
      minutes: POMODORO_MINUTES,
      completedAt: Date.now()
    });
    if (!saveLocalData()) {
      currentUser.focusSessions.shift();
      return;
    }
    renderApp();
    showToast(`Hoàn thành ${POMODORO_MINUTES} phút tập trung!`);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function updateFilterCounts() {
    const tasks = currentUser ? currentUser.tasks : [];
    const counts = {
      all: tasks.length,
      active: tasks.filter(task => !task.done).length,
      done: tasks.filter(task => task.done).length
    };
    [["allFilterCount", "all"], ["activeFilterCount", "active"], ["doneFilterCount", "done"],
      ["allFilterCount2", "all"], ["activeFilterCount2", "active"], ["doneFilterCount2", "done"]]
      .forEach(([id, key]) => { const element = $(`#${id}`); if (element) element.textContent = counts[key]; });
  }

  function taskRow(task) {
    const row = document.createElement("article");
    row.className = `task-row${task.done ? " is-done" : ""}`;
    const due = task.dueDate ? new Date(`${task.dueDate}T00:00:00`) : null;
    const today = new Date(`${localDateString(new Date())}T00:00:00`);
    let dueClass = "";
    let dueText = "";
    if (due) {
      const diff = Math.round((due - today) / 86400000);
      if (!task.done && diff < 0) { dueClass = "overdue"; dueText = `Quá hạn · ${formatDate(task.dueDate)}`; }
      else if (!task.done && diff === 0) { dueClass = "today"; dueText = "Hạn hôm nay"; }
      else dueText = `Hạn ${formatDate(task.dueDate)}`;
    }
    const subjectClass = subjects[task.subject] || "";
    row.innerHTML = `<button class="task-check" type="button" aria-label="${task.done ? "Đánh dấu chưa hoàn thành" : "Đánh dấu hoàn thành"}" data-task-action="toggle" data-id="${escapeHtml(task.id)}">${task.done ? "✓" : ""}</button>
      <div class="task-copy"><strong class="task-name">${escapeHtml(task.title)}</strong><div class="task-meta"><span class="subject-tag ${subjectClass}">${escapeHtml(task.subject || "Khác")}</span>${dueText ? `<span class="task-due ${dueClass}">${escapeHtml(dueText)}</span>` : ""}${task.note ? `<span title="${escapeHtml(task.note)}">· Có ghi chú</span>` : ""}</div></div>
      <div class="task-actions"><button class="task-action" type="button" title="Chỉnh sửa" aria-label="Chỉnh sửa bài tập" data-task-action="edit" data-id="${escapeHtml(task.id)}">✎</button><button class="task-action delete" type="button" title="Xóa" aria-label="Xóa bài tập" data-task-action="delete" data-id="${escapeHtml(task.id)}">×</button></div>`;
    return row;
  }

  function renderTasks(container, limit) {
    if (!container) return;
    const query = taskSearch.trim().toLocaleLowerCase("vi");
    const tasks = currentUser.tasks.filter(task => {
      const matchesFilter = currentFilter === "all" || (currentFilter === "active" ? !task.done : task.done);
      const matchesSearch = !query || [task.title, task.subject, task.note].some(value => String(value || "").toLocaleLowerCase("vi").includes(query));
      return matchesFilter && matchesSearch;
    });
    const sorted = tasks.slice().sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (!a.dueDate) return b.dueDate ? 1 : a.createdAt - b.createdAt;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
    const shown = limit ? sorted.slice(0, 5) : sorted;
    container.replaceChildren(...shown.map(taskRow));
    const empty = limit ? $("#emptyTasks") : $("#emptyFullTasks");
    if (empty) empty.hidden = shown.length > 0;
  }

  function setFilter(filter) {
    currentFilter = filter;
    $$("[data-filter]").forEach(button => button.classList.toggle("selected", button.dataset.filter === filter));
    renderTasks($("#taskList"), true);
    renderTasks($("#fullTaskList"), false);
  }

  function renderCalendar() {
    const hasSchedule = currentUser.tasks.some(task => task.dueDate);
    $("#dashboardCalendarEmpty").hidden = hasSchedule;
    $("#calendarWeekdays").hidden = !hasSchedule;
    $("#calendarDays").hidden = !hasSchedule;
    $("#calendarLegend").hidden = !hasSchedule;
    $(".calendar-controls").hidden = !hasSchedule;
    if (!hasSchedule) {
      $("#monthLabel").textContent = "";
      $("#calendarDays").replaceChildren();
      return;
    }
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    $("#monthLabel").textContent = new Intl.DateTimeFormat(uiLocale(), { month: "long", year: "numeric" }).format(calendarDate);
    const first = new Date(year, month, 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - mondayOffset);
    const dueDates = new Set(currentUser.tasks.filter(task => task.dueDate).map(task => task.dueDate));
    const days = [];
    for (let index = 0; index < 42; index++) {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const key = localDateString(day);
      const classes = ["calendar-day"];
      if (day.getMonth() !== month) classes.push("outside");
      if (key === localDateString(new Date())) classes.push("today");
      if (dueDates.has(key)) classes.push("has-due");
      days.push(`<button type="button" class="${classes.join(" ")}" data-calendar-date="${key}" aria-label="${escapeHtml(formatDate(key, { day: "numeric", month: "long", year: "numeric" }))}${dueDates.has(key) ? ", có bài tập đến hạn" : ""}">${day.getDate()}</button>`);
    }
    $("#calendarDays").innerHTML = days.join("");
  }

  function openModal(id) {
    const modal = $(`#${id}`);
    modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.hidden = false;
    const firstInput = $("input:not([type=hidden]), button:not([data-close-modal])", modal);
    if (firstInput) firstInput.focus();
    document.body.classList.add("modal-open");
  }

  function closeModal(modal) {
    if (modal.hidden) return;
    modal.hidden = true;
    if (!$(".modal-backdrop:not([hidden])")) document.body.classList.remove("modal-open");
    if (modalReturnFocus && modalReturnFocus.isConnected) modalReturnFocus.focus();
    modalReturnFocus = null;
  }

  function openTask(task = null, subject = "Khác") {
    $("#taskForm").reset();
    $("#taskId").value = task ? task.id : "";
    $("#taskModalTitle").textContent = task ? "Chỉnh sửa bài tập" : "Bài tập mới";
    $("#saveTaskButton").innerHTML = task ? "Lưu thay đổi <span>→</span>" : "Lưu bài tập <span>→</span>";
    if (task) {
      $("#taskTitle").value = task.title;
      $("#taskSubject").value = task.subject || "Khác";
      $("#taskDueDate").value = task.dueDate || "";
      $("#taskNote").value = task.note || "";
    } else {
      $("#taskSubject").value = subjectNames.includes(subject) ? subject : "Khác";
      $("#taskDueDate").min = localDateString(new Date());
    }
    openModal("taskModal");
    $("#taskDueDate").min = localDateString(new Date());
  }

  async function handleTaskAction(event) {
    const button = event.target.closest("[data-task-action]");
    if (!button) return;
    const task = currentUser.tasks.find(item => item.id === button.dataset.id);
    if (!task) return;
    if (button.dataset.taskAction === "toggle") {
      const completed = !task.done;
      const dueToday = task.dueDate === localDateString(new Date())
        ? currentUser.tasks.filter(item => item.dueDate === task.dueDate)
        : [];
      const lastDueToday = completed && dueToday.length > 0
        && dueToday.every(item => item.id === task.id || item.done);
      const previousDone = task.done;
      const previousDoneAt = task.doneAt;
      const previousUpdatedAt = task.updatedAt;
      const changedAt = Date.now();
      const xpGained = completed ? 10 : 0;
      task.done = completed;
      task.doneAt = completed ? changedAt : null;
      task.updatedAt = changedAt;
      if (!saveLocalData()) {
        task.done = previousDone;
        task.doneAt = previousDoneAt;
        task.updatedAt = previousUpdatedAt;
        return;
      }
      renderApp();
      if (completed) {
        showToast(`Tuyệt vời! Bài tập đã hoàn thành ✨ +${xpGained} XP cho cây`);
        // Cập nhật ngay gamification để cây lớn và bảng xếp hạng refresh
        awardCompletedQuests();
        renderGamification();
        renderLeaderboard();
      } else {
        showToast("Đã chuyển bài tập về danh sách cần làm.");
      }
      if (lastDueToday) celebrateCompletion();
    } else if (button.dataset.taskAction === "edit") {
      openTask(task);
    } else if (button.dataset.taskAction === "delete") {
      if (!window.confirm(`Bạn có chắc muốn xóa bài tập “${task.title}” không?`)) return;
      const previousTasks = currentUser.tasks;
      const previousDeletedTasks = currentUser.deletedTasks;
      currentUser.tasks = currentUser.tasks.filter(item => item.id !== task.id);
      currentUser.deletedTasks = [...currentUser.deletedTasks, { id: task.id, deletedAt: Date.now() }];
      if (!saveLocalData()) {
        currentUser.tasks = previousTasks;
        currentUser.deletedTasks = previousDeletedTasks;
        return;
      }
      renderApp();
      showToast("Đã xóa bài tập.");
    }
  }

  function navigate(view) {
    const pages = {
      dashboard: "#dashboardPage",
      subjects: "#subjectsPage",
      assignments: "#assignmentsPage",
      calendar: "#calendarPage",
      materials: "#materialsPage",
      classrooms: "#classroomsPage",
      leaderboard: "#leaderboardPage",
      analytics: "#analyticsPage",
      notebook: "#notebookPage",
      exams: "#examsPage",
      pets: "#petsPage",
      report: "#reportPage",
      profile: "#profilePage",
      admin: "#adminPage"
    };
    if (view === "admin" && $("#adminNavButton").hidden) view = "dashboard";
    Object.entries(pages).forEach(([name, selector]) => { $(selector).hidden = name !== view; });
    $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    const labels = {
      dashboard: "Tổng quan",
      subjects: "Môn học",
      assignments: "Bài tập",
      calendar: "Lịch học",
      materials: "Thư viện tài liệu",
      classrooms: "Lớp học",
      leaderboard: "Bảng xếp hạng",
      analytics: "Thống kê",
      notebook: "Sổ tay học tập",
      exams: "Đề kiểm tra",
      pets: "Thú cưng học tập",
      report: "Báo cáo tuần",
      profile: "Hồ sơ cá nhân",
      admin: "Quản trị"
    };
    $("#breadcrumbCurrent").textContent = labels[view] || labels.dashboard;
    $(".search-box").hidden = view !== "dashboard" && view !== "assignments";
    if (view === "leaderboard") requestLeaderboard();
    window.dispatchEvent(new CustomEvent("hoctot:navigate", { detail: { view } }));
    setMobileMenuOpen(false);
    window.scrollTo(0, 0);
  }

  function setMobileMenuOpen(isOpen, restoreFocus = false) {
    const sidebar = $("#sidebar");
    const menuButton = $("#mobileMenu");
    sidebar.classList.toggle("mobile-open", isOpen);
    $("#sidebarBackdrop").hidden = !isOpen;
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Đóng menu" : "Mở menu");
    if (isOpen) {
      $(".nav-item", sidebar).focus();
    } else if (restoreFocus) {
      menuButton.focus();
    }
  }

  let lastLocalReminderDate = "";

  function sendBrowserNotification(title, options) {
    try {
      const notification = new Notification(title, options);
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      return true;
    } catch (error) {
      console.error("Không thể gửi thông báo hệ thống:", error);
      return false;
    }
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      showToast("Trình duyệt này chưa hỗ trợ thông báo.", "error");
      return;
    }
    if (!window.isSecureContext && location.hostname !== "localhost") {
      showToast("Thông báo cần HTTPS hoặc localhost để hoạt động.", "error");
      return;
    }
    if (currentUser.notifications && Notification.permission === "granted") {
      currentUser.notifications = false;
      if (!saveLocalData()) {
        currentUser.notifications = true;
        return;
      }
      renderApp();
      showToast("Đã tắt nhắc bài trên thiết bị này.");
      return;
    }
    if (Notification.permission === "denied") {
      showToast("Bạn đã chặn thông báo. Hãy bật lại trong cài đặt trình duyệt.", "error");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        currentUser.notifications = true;
        if (!saveLocalData()) {
          currentUser.notifications = false;
          return;
        }
        lastLocalReminderDate = "";
        renderApp();
        if (lastLocalReminderDate !== localDateString(new Date())
          && !sendBrowserNotification("Học Tốt · Đã bật thông báo", {
            body: "Bạn sẽ nhận nhắc bài khi Học Tốt đang mở."
          })) {
          currentUser.notifications = false;
          if (!saveLocalData()) currentUser.notifications = true;
          renderApp();
          showToast("Không thể gửi thông báo hệ thống trên trình duyệt này.", "error");
          return;
        }
        showToast("Đã bật nhắc bài khi bạn mở Học Tốt.");
      } else {
        showToast("Bạn chưa cấp quyền thông báo.", "error");
      }
    } catch (error) {
      console.error("Không thể bật nhắc bài:", error);
      showToast("Không thể bật thông báo trên trình duyệt này.", "error");
    }
  }

  function scheduleDueNotifications() {
    if (!currentUser || !currentUser.notifications || !("Notification" in window) || Notification.permission !== "granted") return;
    const today = localDateString(new Date());
    if (lastLocalReminderDate === today) return;
    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);
    const latestDueDate = new Date(todayDate.getTime() + THREE_DAYS_MS);
    const todayKey = localDateString(todayDate);
    const latestDueKey = localDateString(latestDueDate);
    const pending = currentUser.tasks.filter(task => !task.done && task.dueDate);
    const overdue = pending.filter(task => task.dueDate < todayKey);
    const dueSoon = pending.filter(task => task.dueDate >= todayKey && task.dueDate <= latestDueKey);
    const reminders = [...overdue, ...dueSoon];
    if (reminders.length) {
      lastLocalReminderDate = today;
      try {
        const dueToday = dueSoon.filter(task => task.dueDate === todayKey).length;
        const title = overdue.length
          ? `Học Tốt · ${overdue.length} bài tập quá hạn`
          : dueToday ? "Học Tốt · Bài tập đến hạn hôm nay" : "Học Tốt · Bài tập sắp đến hạn";
        const body = reminders.slice(0, 3).map(task => {
          const dateLabel = task.dueDate < todayKey ? "quá hạn" : task.dueDate === todayKey ? "hôm nay" : formatDate(task.dueDate);
          return `${task.title} · ${dateLabel}`;
        }).join("\n");
        const sent = sendBrowserNotification(title, {
          body: reminders.length > 3 ? `${body}\nVà ${reminders.length - 3} bài khác.` : body,
          icon: currentUser.avatar || undefined
        });
        if (!sent) showToast("Không thể gửi thông báo. Hãy kiểm tra quyền thông báo của trình duyệt.", "error");
      } catch (error) {
        console.error("Không thể gửi thông báo bài tập:", error);
        showToast("Không thể gửi thông báo. Hãy kiểm tra quyền thông báo của trình duyệt.", "error");
      }
    }
  }

  function processAvatarFile(file) {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDimension = 256;
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        showToast("Không thể xử lý ảnh đại diện.", "error");
        return;
      }
      const previousAvatar = currentUser.avatar;
      const previousProfileUpdatedAt = currentUser.profileUpdatedAt;
      try {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        currentUser.avatar = canvas.toDataURL("image/webp", 0.82);
        if (!currentUser.avatar.startsWith("data:image/webp")) {
          currentUser.avatar = canvas.toDataURL("image/jpeg", 0.82);
        }
        currentUser.profileUpdatedAt = Date.now();
      } catch (error) {
        currentUser.avatar = previousAvatar;
        currentUser.profileUpdatedAt = previousProfileUpdatedAt;
        console.error("Không thể xử lý ảnh đại diện:", error);
        showToast("Không thể xử lý ảnh đại diện.", "error");
        return;
      }
      if (!saveLocalData()) {
        currentUser.avatar = previousAvatar;
        currentUser.profileUpdatedAt = previousProfileUpdatedAt;
        return;
      }
      renderApp();
      showToast("Ảnh đại diện đã được thu nhỏ và lưu trên thiết bị.");
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      showToast("Không thể đọc ảnh đại diện.", "error");
    };
    image.src = objectUrl;
  }

  $("#taskForm").addEventListener("submit", async event => {
    event.preventDefault();
    const title = $("#taskTitle").value.trim();
    if (!title) { $("#taskTitle").focus(); return; }
    const id = $("#taskId").value;
    const previous = id ? currentUser.tasks.find(task => task.id === id) : null;
    const values = {
      title,
      subject: $("#taskSubject").value,
      dueDate: $("#taskDueDate").value,
      note: $("#taskNote").value.trim()
    };
    const saveButton = $("#saveTaskButton");
    saveButton.disabled = true;
    try {
      const previousTasks = currentUser.tasks;
      const savedAt = Date.now();
      const task = previous
        ? { ...previous, ...values, updatedAt: savedAt }
        : {
          id: newLocalId(),
          ...values,
          done: false,
          doneAt: null,
          createdAt: savedAt,
          updatedAt: savedAt
        };
      currentUser.tasks = previous
        ? currentUser.tasks.map(item => item.id === id ? task : item)
        : [task, ...currentUser.tasks];
      if (!saveLocalData()) {
        currentUser.tasks = previousTasks;
        return;
      }
      closeModal($("#taskModal"));
      renderApp();
      showToast(previous ? "Đã cập nhật bài tập." : "Đã thêm bài tập vào kế hoạch của bạn.");
    } catch (error) {
      console.error("Could not save task:", error);
      showToast("Không thể lưu bài tập. Thử lại nhé.", "error");
    } finally {
      saveButton.disabled = false;
    }
  });

  $$(".task-list").forEach(list => list.addEventListener("click", handleTaskAction));
  $("#notificationButton").addEventListener("click", enableNotifications);
  $("#exportDataButton").addEventListener("click", exportLocalData);
  $("#importDataButton").addEventListener("click", () => $("#importDataInput").click());
  $("#buyProButton").addEventListener("click", () => {
    showToast("Thanh toán gói Pro chưa khả dụng trong ứng dụng.", "error");
  });
  $("#buyBusinessButton").addEventListener("click", () => {
    showToast("Thanh toán gói Business chưa khả dụng trong ứng dụng.", "error");
  });
  $("#copyUserIdButton").addEventListener("click", async () => {
    const userId = currentUser && currentUser.id;
    if (!userId) return;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard API is unavailable.");
      await navigator.clipboard.writeText(userId);
      showToast("Đã sao chép ID tài khoản.");
    } catch (error) {
      console.error("Could not copy account ID:", error);
      showToast("Không thể tự sao chép ID. Hãy chọn và sao chép ID trong hồ sơ.", "error");
    }
  });
  $("#importDataInput").addEventListener("change", event => {
    const file = event.currentTarget.files && event.currentTarget.files[0];
    if (file) importLocalData(file);
  });
  $("#mobileMenu").addEventListener("click", () => {
    setMobileMenuOpen(!$("#sidebar").classList.contains("mobile-open"));
  });
  $("#sidebarBackdrop").addEventListener("click", () => setMobileMenuOpen(false, true));
  $("#taskSearch").addEventListener("input", event => {
    taskSearch = event.currentTarget.value;
    renderTasks($("#taskList"), true);
    renderTasks($("#fullTaskList"), false);
  });
  $("#subjectGroups").addEventListener("click", event => {
    const button = event.target.closest("[data-subject-add]");
    if (button) openTask(null, button.dataset.subjectAdd);
  });
  $("#scheduledLessonsList").addEventListener("click", event => {
    const button = event.target.closest("[data-schedule-edit]");
    if (!button) return;
    const task = currentUser.tasks.find(item => item.id === button.dataset.scheduleEdit);
    if (task) openTask(task);
  });
  $("#timetableGrid").addEventListener("click", event => {
    const button = event.target.closest("[data-timetable-edit], [data-timetable-delete]");
    if (!button) return;
    const entryId = button.dataset.timetableEdit || button.dataset.timetableDelete;
    const entry = currentUser.timetable.find(item => item.id === entryId && !Number.isFinite(item.deletedAt));
    if (!entry) return;
    if (button.dataset.timetableEdit) {
      openTimetableEntry(entry);
      return;
    }
    if (!window.confirm(`Xóa tiết học “${entry.subject}” khỏi thời khóa biểu?`)) return;
    const previousTimetable = currentUser.timetable;
    const deletedAt = Date.now();
    currentUser.timetable = currentUser.timetable.map(item => item.id === entryId
      ? { ...item, deletedAt, updatedAt: deletedAt }
      : item);
    if (!saveLocalData()) {
      currentUser.timetable = previousTimetable;
      return;
    }
    renderApp();
    showToast("Đã xóa tiết học.");
  });
  $("#timetableForm").addEventListener("submit", event => {
    event.preventDefault();
    const subject = $("#timetableSubject").value.trim();
    const startTime = $("#timetableStartTime").value;
    const endTime = $("#timetableEndTime").value;
    if (!subject) {
      $("#timetableSubject").focus();
      return;
    }
    if (!startTime || !endTime || startTime >= endTime) {
      showToast("Giờ kết thúc phải sau giờ bắt đầu.", "error");
      return;
    }

    const id = $("#timetableId").value;
    const updatedAt = Date.now();
    const entry = {
      id: id || newLocalId(),
      subject,
      weekday: Number($("#timetableWeekday").value),
      startTime,
      endTime,
      location: $("#timetableLocation").value.trim(),
      note: $("#timetableNote").value.trim(),
      updatedAt
    };
    const previousTimetable = currentUser.timetable;
    currentUser.timetable = id
      ? currentUser.timetable.map(item => item.id === id ? entry : item)
      : [...currentUser.timetable, entry];
    if (!saveLocalData()) {
      currentUser.timetable = previousTimetable;
      return;
    }
    closeModal($("#timetableModal"));
    renderApp();
    showToast(id ? "Đã cập nhật tiết học." : "Đã thêm tiết học vào thời khóa biểu.");
  });

  $("#avatarInput").addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      showToast("Ảnh cần ở định dạng JPG, PNG, WebP hoặc GIF.", "error");
      event.target.value = "";
      return;
    }
    if (file.size > 1024 * 1024) { showToast("Ảnh đại diện cần nhỏ hơn 1 MB.", "error"); event.target.value = ""; return; }
    processAvatarFile(file);
    event.target.value = "";
  });
  $("#focusStartButton").addEventListener("click", startFocusTimer);
  $("#focusResetButton").addEventListener("click", () => {
    if (focusTimerInterval) window.clearInterval(focusTimerInterval);
    focusTimerInterval = null;
    focusTimerDeadline = 0;
    focusTimerRemaining = POMODORO_SECONDS;
    focusTimerPausedByVisibility = false;
    renderFocusTimer();
  });
  $("#leaderboardScope").addEventListener("change", () => {
    $("#leaderboardClassPicker").hidden = $("#leaderboardScope").value !== "class";
    requestLeaderboard();
  });
  $("#leaderboardClass").addEventListener("change", requestLeaderboard);
  $("#leaderboardPeriod").addEventListener("change", requestLeaderboard);
  window.addEventListener("hoctot:leaderboard-classes", event => updateLeaderboardClasses(event.detail));
  window.addEventListener("hoctot:leaderboard-data", event => {
    leaderboardData = Array.isArray(event.detail) ? event.detail : [];
    leaderboardLoading = false;
    leaderboardError = "";
    renderLeaderboard();
  });
  window.addEventListener("hoctot:leaderboard-error", event => {
    leaderboardLoading = false;
    leaderboardError = event.detail || "Không thể tải bảng xếp hạng.";
    renderLeaderboard();
  });
  window.addEventListener("hoctot:friendships-updated", () => {
    if (!$("#leaderboardPage").hidden && $("#leaderboardScope").value === "friends") requestLeaderboard();
  });

  $("#prevMonth").addEventListener("click", () => { calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1); renderCalendar(); });
  $("#nextMonth").addEventListener("click", () => { calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1); renderCalendar(); });
  $("#calendarDays").addEventListener("click", event => {
    const button = event.target.closest("[data-calendar-date]");
    if (!button) return;
    const date = button.dataset.calendarDate;
    const tasks = currentUser.tasks.filter(task => task.dueDate === date);
    $$(".calendar-day", $("#calendarDays")).forEach(day => day.classList.toggle("selected-day", day === button));
    if (tasks.length) {
      const names = tasks.slice(0, 3).map(task => task.title).join(", ");
      showToast(`${formatDate(date, { day: "numeric", month: "long" })}: ${names}${tasks.length > 3 ? ` và ${tasks.length - 3} bài khác` : ""}`);
    } else {
      showToast(`Chưa có bài tập đến hạn ngày ${formatDate(date, { day: "numeric", month: "long" })}.`);
    }
  });
  document.body.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button) {
      if (button.matches("[data-open-task]")) {
        openTask();
      } else if (button.matches("[data-open-timetable]")) {
        openTimetableEntry();
      } else if (button.matches("[data-filter]")) {
        setFilter(button.dataset.filter);
      } else if (button.matches(".nav-item")) {
        navigate(button.dataset.view);
      } else if (button.id === "seeAllTasks") {
        navigate("assignments");
      } else if (button.id === "seeAllSubjects") {
        navigate("subjects");
      } else if (button.id === "sidebarProfile" || button.id === "topAvatar") {
        navigate("profile");
      } else if (button.id === "startFocusFromWelcome") {
        $("#focusTimerDisplay").scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "center"
        });
        $("#focusStartButton").click();
      } else if (button.id === "profileAvatar") {
        $("#avatarInput").click();
      } else if (button.matches("[data-close-modal]")) {
        const modal = button.closest(".modal-backdrop");
        if (modal) closeModal(modal);
      }
    } else if (event.target.classList.contains("modal-backdrop")) {
      closeModal(event.target);
    }
  });
  document.addEventListener("keydown", event => {
    const modal = $(".modal-backdrop:not([hidden])");
    if (!modal && event.key === "Escape" && $("#sidebar").classList.contains("mobile-open")) {
      event.preventDefault();
      setMobileMenuOpen(false, true);
      return;
    }
    if (!modal) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal(modal);
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = $$('button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
      .filter(element => !element.hidden && element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoginTracking();
      if (focusTimerDeadline) {
        focusTimerPausedByVisibility = true;
        pauseFocusTimer();
      }
    } else {
      loginTrackingStartedAt = currentUser ? Date.now() : 0;
      scheduleDueNotifications();
      if (currentUser) renderApp();
      if (focusTimerPausedByVisibility) {
        focusTimerPausedByVisibility = false;
        runFocusTimer();
      }
    }
  });
  window.addEventListener("pagehide", () => {
    stopLoginTracking();
    if (focusTimerDeadline) {
      focusTimerPausedByVisibility = true;
      pauseFocusTimer();
    }
  });
  window.addEventListener("pageshow", () => {
    if (!document.hidden) {
      loginTrackingStartedAt = currentUser ? Date.now() : 0;
      scheduleDueNotifications();
      if (focusTimerPausedByVisibility) {
        focusTimerPausedByVisibility = false;
        runFocusTimer();
      }
    }
  });

  function initializeLocalApp(firebaseAccount) {
    if (currentUser) stopLoginTracking();
    if (loginTrackingInterval) window.clearInterval(loginTrackingInterval);
    if (notificationInterval) window.clearInterval(notificationInterval);
    currentAccountPlan = getAccountPlan(firebaseAccount);
    currentUser = readLocalUser(firebaseAccount);
    currentUser.id = firebaseAccount.uid;
    if (!currentUser.email) currentUser.email = firebaseAccount.email || "";
    loginTrackingStartedAt = document.hidden ? 0 : Date.now();
    loginTrackingInterval = window.setInterval(() => {
      recordLoginTime().catch(error => console.error("Không thể lưu thời gian mở ứng dụng:", error));
    }, 60000);
    renderApp();
    scheduleDueNotifications();
    notificationInterval = window.setInterval(scheduleDueNotifications, 60 * 1000);
  }

  function stopLocalApp() {
    stopLoginTracking();
    if (loginTrackingInterval) window.clearInterval(loginTrackingInterval);
    if (notificationInterval) window.clearInterval(notificationInterval);
    if (focusTimerInterval) window.clearInterval(focusTimerInterval);
    loginTrackingInterval = null;
    notificationInterval = null;
    focusTimerInterval = null;
    focusTimerDeadline = 0;
    focusTimerRemaining = POMODORO_SECONDS;
    focusTimerPausedByVisibility = false;
    currentUser = null;
    knownLevel = null;
    currentAccountPlan = "free";
    currentLocalDataKey = LOCAL_DATA_KEY;
    leaderboardData = [];
    leaderboardLoading = false;
    leaderboardError = "";
  }

  function applyCloudData(remoteData) {
    if (!currentUser) return;
    const merged = mergeCloudData(currentUser, remoteData);
    if (JSON.stringify(cloudDataFor(currentUser)) === JSON.stringify(cloudDataFor(merged))) return;
    currentUser = merged;
    if (saveLocalData(currentUser, false)) renderApp();
  }

  window.addEventListener("hoctot:sync-status", event => {
    const detail = event.detail;
    if (!detail || typeof detail.message !== "string") return;
    const status = $("#syncStatus");
    status.textContent = detail.message;
    status.dataset.state = detail.state || "idle";
    status.title = detail.message;
    status.setAttribute("aria-label", `Trạng thái đồng bộ: ${detail.message}`);
    $("#infoEmail").textContent = detail.state === "error" || detail.state === "offline"
      ? "Đang lưu trên thiết bị; chờ đồng bộ"
      : "Đồng bộ riêng qua Firebase";
  });

  let notificationInterval = null;
  window.addEventListener("hoctot:toast", event => {
    const detail = event.detail;
    if (detail && typeof detail.message === "string") {
      showToast(detail.message, detail.type === "error" ? "error" : "success");
    }
  });
  window.addEventListener("hoctot:post-limit", event => {
    const detail = event.detail;
    if (!detail || !["free", "pro", "business"].includes(detail.plan)
      || !["image", "video"].includes(detail.mediaType)) return;

    const mediaName = detail.mediaType === "image" ? "ảnh" : "video";
    const isBusiness = detail.plan === "business";
    const upgradePlan = detail.plan === "free" ? "Pro" : "Business";
    $("#postLimitModalTitle").textContent = isBusiness ? "Đã hết lượt đăng" : "Bạn muốn nâng cấp gói?";
    $("#postLimitModalMessage").textContent = isBusiness
      ? `Bạn đã dùng hết lượt đăng ${mediaName} của gói Business trong tháng này.`
      : `Bạn đã dùng hết lượt đăng ${mediaName} của gói ${detail.plan === "free" ? "Miễn phí" : "Pro"} trong tháng này. Nâng cấp lên ${upgradePlan} để có hạn mức cao hơn.`;
    $("#postLimitViewPlanButton").hidden = isBusiness;
    $("#postLimitViewPlanButton").textContent = `Xem gói ${upgradePlan}`;
    $("#postLimitViewPlanButton").dataset.plan = upgradePlan.toLowerCase();
    openModal("postLimitModal");
  });
  window.addEventListener("hoctot:plan-expired", event => {
    const detail = event.detail;
    if (!detail || !["pro", "business"].includes(detail.plan)) return;
    const planName = detail.plan === "pro" ? "Pro" : "Business";
    $("#postLimitModalTitle").textContent = `Gói ${planName} đã hết hạn`;
    $("#postLimitModalMessage").textContent =
      `Gói ${planName} đã hết hạn sau 30 ngày và tài khoản đã chuyển về Miễn phí. Bạn có muốn mua lại không?`;
    $("#postLimitViewPlanButton").hidden = false;
    $("#postLimitViewPlanButton").textContent = `Xem gói ${planName}`;
    $("#postLimitViewPlanButton").dataset.plan = detail.plan;
    openModal("postLimitModal");
  });
  $("#postLimitViewPlanButton").addEventListener("click", event => {
    const planButtonId = event.currentTarget.dataset.plan === "business" ? "buyBusinessButton" : "buyProButton";
    closeModal($("#postLimitModal"));
    navigate("profile");
    const planButton = $(`#${planButtonId}`);
    if (!planButton.hidden) planButton.focus();
  });
  window.addEventListener("hoctot:language-changed", () => {
    if (!currentUser) return;
    try { renderApp(); } catch (error) { console.error("Could not re-render after language change:", error); }
  });

  window.HocTotApp = {
    start: initializeLocalApp,
    stop: stopLocalApp,
    hasProAccess,
    getPlanLimits,
    setPlan: setAccountPlan,
    openModal,
    getDisplayName: () => currentUser ? currentUser.name : "Bạn học",
    getGamificationSummary,
    getPublicBadgeInfo,
    grantBonusXp,
    navigate,
    showToast,
    getHubContext: () => currentUser ? {
      name: currentUser.name,
      tasks: currentUser.tasks.map(task => ({ id: task.id, title: task.title, subject: task.subject, done: task.done, doneAt: task.doneAt, dueDate: task.dueDate })),
      focusSessions: currentUser.focusSessions.map(session => ({ minutes: session.minutes, completedAt: session.completedAt })),
      studyDays: Array.from(getStudyDays()),
      totalXp: getGamificationSummary().totalXp,
      subjects: subjectNames.slice()
    } : null,
    getCloudData: () => cloudDataFor(currentUser),
    mergeCloudData,
    toCloudData: cloudDataFor,
    applyCloudData
  };
  window.dispatchEvent(new Event("hoctot:app-ready"));
})();