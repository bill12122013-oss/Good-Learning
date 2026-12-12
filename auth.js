import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { uploadPostMedia } from "./cloudinary.js";
import firebaseConfig from "./firebase-config.js";

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const firestore = getFirestore(firebaseApp);
const authView = document.querySelector("#authView");
const appView = document.querySelector("#appView");
const authFormPanel = document.querySelector("#authFormPanel");
const authLoading = document.querySelector("#authLoading");
const authError = document.querySelector("#authError");
const googleSignInButton = document.querySelector("#googleSignInButton");
const logoutButton = document.querySelector("#logoutButton");
let latestUser = null;
let appReady = Boolean(window.HocTotApp);
let cloudUnsubscribe = null;
let cloudSyncUid = null;
let cloudSyncGeneration = 0;
let cloudSyncTimer = null;
let cloudSyncQueue = Promise.resolve();
let lastCloudError = "";
let classroomMembershipUnsubscribe = null;
let classroomNotificationsUnsubscribe = null;
let classroomSyncUid = null;
let classroomSyncGeneration = 0;
const classroomSubscriptions = new Map();
const classroomData = new Map();
const classroomNotificationSeen = new Set();
let selectedClassroomId = null;
let classroomDetailGeneration = 0;
let classroomAssignmentsUnsubscribe = null;
const classroomAssignmentSubscriptions = new Map();
const classroomAssignments = new Map();
const classroomSubmissionData = new Map();
const classroomPosts = new Map();
let classroomPostsUnsubscribe = null;
let classroomPostPreviewUrl = "";

function publishSyncStatus(state, message) {
  window.dispatchEvent(new CustomEvent("hoctot:sync-status", { detail: { state, message } }));
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function cloudErrorMessage(error) {
  if (error.code === "payload-too-large") {
    return "Dữ liệu đồng bộ vượt giới hạn an toàn của Firestore. Hãy giảm dung lượng dữ liệu hoặc ảnh đại diện.";
  }
  if (error.code === "permission-denied") {
    return "Firestore từ chối truy cập. Hãy kiểm tra Firestore Rules theo hướng dẫn trong README.";
  }
  if (error.code === "failed-precondition" || error.code === "not-found") {
    return "Firestore Database chưa sẵn sàng. Hãy tạo database và publish Firestore Rules theo hướng dẫn trong README.";
  }
  if (error.code === "unavailable" || error.code === "network-request-failed") {
    return "Không có kết nối tới Firestore. Dữ liệu vẫn được lưu trên thiết bị và sẽ thử đồng bộ lại.";
  }
  if (error.code === "resource-exhausted") {
    return "Dữ liệu đồng bộ vượt giới hạn Firestore. Hãy giảm dung lượng dữ liệu hoặc ảnh đại diện.";
  }
  return "Không thể đồng bộ Firestore. Kiểm tra cấu hình và quyền truy cập rồi thử lại.";
}

function reportCloudError(error, generation) {
  if (generation !== cloudSyncGeneration) return;
  console.error("Firestore synchronization failed:", error);
  const message = cloudErrorMessage(error);
  publishSyncStatus("error", "Lỗi đồng bộ");
  const errorKey = `${error.code || "unknown"}:${message}`;
  if (lastCloudError !== errorKey) {
    window.dispatchEvent(new CustomEvent("hoctot:toast", {
      detail: { message, type: "error" }
    }));
    lastCloudError = errorKey;
  }
}

function stopCloudSync() {
  cloudSyncGeneration += 1;
  cloudSyncUid = null;
  if (cloudUnsubscribe) cloudUnsubscribe();
  cloudUnsubscribe = null;
  if (cloudSyncTimer) window.clearTimeout(cloudSyncTimer);
  cloudSyncTimer = null;
  publishSyncStatus("idle", "Chưa kết nối");
}

function publishToast(message, type = "success") {
  window.dispatchEvent(new CustomEvent("hoctot:toast", { detail: { message, type } }));
}

function reportClassroomError(error, action) {
  console.error(`Classroom ${action} failed:`, error);
  if (error.code === "permission-denied") {
    publishToast("Firestore từ chối thao tác. Hãy kiểm tra Firestore Rules theo hướng dẫn trong README.", "error");
  } else if (error.code === "unavailable" || error.code === "network-request-failed") {
    publishToast("Không kết nối được Firestore. Kiểm tra mạng rồi thử lại.", "error");
  } else if (error.code === "cloudinary/upload-failed") {
    publishToast("Chưa đăng ảnh lên được", "error");
  } else if (error.code === "post-limit-reached") {
    publishToast(error.message, "error");
  } else if (error.code === "class-limit-reached") {
    publishToast(error.message, "error");
  } else {
    publishToast(`Không thể ${action}. Vui lòng thử lại.`, "error");
  }
}

function classroomRef(classId) {
  return doc(firestore, "classes", classId);
}

function classroomMemberRef(classId, uid) {
  return doc(firestore, "classes", classId, "members", uid);
}

function classroomPointerRef(uid, classId) {
  return doc(firestore, "users", uid, "classMemberships", classId);
}

function stopClassroomSync() {
  classroomSyncGeneration += 1;
  classroomSyncUid = null;
  if (classroomMembershipUnsubscribe) classroomMembershipUnsubscribe();
  classroomMembershipUnsubscribe = null;
  if (classroomNotificationsUnsubscribe) classroomNotificationsUnsubscribe();
  classroomNotificationsUnsubscribe = null;
  classroomSubscriptions.forEach(unsubscribers => unsubscribers.forEach(unsubscribe => unsubscribe()));
  classroomSubscriptions.clear();
  closeClassroomDetail();
  classroomData.clear();
  renderClassrooms();
}

function subscribeToClassroom(uid, classId, generation) {
  if (classroomSubscriptions.has(classId)) return;
  classroomData.set(classId, { id: classId, name: "Đang tải lớp học…", members: [], loading: true });
  const classUnsubscribe = onSnapshot(classroomRef(classId), snapshot => {
    if (generation !== classroomSyncGeneration || uid !== classroomSyncUid) return;
    const state = classroomData.get(classId);
    if (!state) return;
    if (!snapshot.exists()) {
      state.missing = true;
      state.loading = false;
    } else {
      const wasOwner = state.ownerUid === uid;
      Object.assign(state, snapshot.data(), { loading: false, missing: false });
      if (selectedClassroomId === classId && wasOwner !== (state.ownerUid === uid)) {
        openClassroomDetail(classId);
      }
    }
    renderClassrooms();
    renderClassroomDetail();
  }, error => reportClassroomError(error, "tải thông tin lớp học"));
  const membersUnsubscribe = onSnapshot(collection(firestore, "classes", classId, "members"), snapshot => {
    if (generation !== classroomSyncGeneration || uid !== classroomSyncUid) return;
    const state = classroomData.get(classId);
    if (!state) return;
    state.members = snapshot.docs.map(member => ({ uid: member.id, ...member.data() }));
    renderClassrooms();
    renderClassroomDetail();
  }, error => reportClassroomError(error, "tải danh sách thành viên"));
  classroomSubscriptions.set(classId, [classUnsubscribe, membersUnsubscribe]);
  renderClassrooms();
}

function startClassroomSync(uid) {
  stopClassroomSync();
  classroomSyncUid = uid;
  const generation = classroomSyncGeneration;
  classroomMembershipUnsubscribe = onSnapshot(collection(firestore, "users", uid, "classMemberships"), snapshot => {
    if (generation !== classroomSyncGeneration || uid !== classroomSyncUid) return;
    const classIds = new Set(snapshot.docs.map(item => item.id));
    classroomSubscriptions.forEach((unsubscribers, classId) => {
      if (!classIds.has(classId)) {
        unsubscribers.forEach(unsubscribe => unsubscribe());
        classroomSubscriptions.delete(classId);
        classroomData.delete(classId);
        if (selectedClassroomId === classId) closeClassroomDetail();
      }
    });
    snapshot.docs.forEach(item => subscribeToClassroom(uid, item.id, generation));
    renderClassrooms();
  }, error => reportClassroomError(error, "tải danh sách lớp"));
  classroomNotificationsUnsubscribe = onSnapshot(collection(firestore, "users", uid, "classNotifications"), snapshot => {
    snapshot.docs.forEach(notice => {
      const key = `${uid}:${notice.id}`;
      if (classroomNotificationSeen.has(key)) return;
      classroomNotificationSeen.add(key);
      const data = notice.data();
      if (data.type === "class-deleted" && typeof data.className === "string") {
        publishToast(`Lớp "${data.className}" đã bị xóa.`);
      }
      deleteDoc(notice.ref).catch(error => reportClassroomError(error, "xóa thông báo lớp"));
    });
  }, error => reportClassroomError(error, "tải thông báo lớp"));
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderClassrooms() {
  const container = document.querySelector("#classroomList");
  const empty = document.querySelector("#emptyClassrooms");
  if (!container || !empty) return;
  container.replaceChildren();
  const classes = Array.from(classroomData.values()).sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "vi"));
  empty.hidden = classes.length > 0;
  classes.forEach(classroom => {
    const card = makeElement("article", "panel classroom-card");
    card.dataset.classId = classroom.id;
    const heading = makeElement("div", "classroom-card-heading");
    heading.append(makeElement("h3", "", classroom.name || "Lớp học"));
    const isOwner = classroom.ownerUid === classroomSyncUid;
    heading.append(makeElement("span", `classroom-role${isOwner ? "" : " member"}`, isOwner ? "CHỦ LỚP" : "THÀNH VIÊN"));
    card.append(heading);

    if (classroom.loading) {
      card.append(makeElement("p", "classroom-meta", "Đang tải thông tin lớp…"));
      container.append(card);
      return;
    }
    if (classroom.missing) {
      card.append(makeElement("p", "classroom-status", "Lớp này không còn tồn tại."));
      const removeButton = makeElement("button", "button button-ghost", "Xóa khỏi danh sách");
      removeButton.type = "button";
      removeButton.dataset.classAction = "remove-pointer";
      card.append(removeButton);
      container.append(card);
      return;
    }
    if (classroom.status === "deleting") {
      card.append(makeElement("p", "classroom-status", "Lớp đang được xóa. Chủ lớp có thể tiếp tục thao tác xóa."));
    }

    const members = classroom.members || [];
    card.append(makeElement("p", "classroom-meta", `${members.length} thành viên`));
    if (isOwner && classroom.inviteCode) {
      const invite = makeElement("div", "classroom-invite");
      const codeInput = document.createElement("input");
      codeInput.className = "text-input";
      codeInput.type = "text";
      codeInput.readOnly = true;
      codeInput.value = classroom.inviteCode;
      codeInput.setAttribute("aria-label", "Mã mời tham gia lớp");
      const copyButton = makeElement("button", "button button-soft", "Sao chép mã");
      copyButton.type = "button";
      copyButton.dataset.classAction = "copy-code";
      invite.append(codeInput, copyButton);
      card.append(invite);
    }

    const roster = makeElement("ul", "classroom-members");
    members.forEach(member => {
      const row = makeElement("li");
      row.append(makeElement("span", "", member.name || "Thành viên"));
      const role = makeElement("span", "", member.role === "owner" ? "Chủ lớp" : "Thành viên");
      row.append(role);
      roster.append(row);
    });
    card.append(roster);

    const management = makeElement("div", "classroom-management");
    const openButton = makeElement("button", "button button-soft", "Mở lớp");
    openButton.type = "button";
    openButton.dataset.classAction = "open";
    management.append(openButton);
    if (isOwner) {
      const candidates = members.filter(member => member.uid !== classroom.ownerUid);
      if (candidates.length) {
        const select = document.createElement("select");
        select.className = "text-input";
        select.dataset.classTarget = "";
        select.setAttribute("aria-label", "Chọn thành viên nhận quyền chủ lớp");
        select.append(makeElement("option", "", "Chọn người nhận quyền chủ lớp"));
        candidates.forEach(member => {
          const option = makeElement("option", "", member.name || "Thành viên");
          option.value = member.uid;
          select.append(option);
        });
        const transferButton = makeElement("button", "button button-ghost", "Nhường chủ lớp");
        transferButton.type = "button";
        transferButton.dataset.classAction = "transfer";
        management.append(select, transferButton);
      }
      const deleteButton = makeElement("button", "button classroom-delete-button", "Xóa lớp");
      deleteButton.type = "button";
      deleteButton.dataset.classAction = "delete";
      management.append(deleteButton);
    } else {
      const leaveButton = makeElement("button", "button button-ghost", "Rời lớp");
      leaveButton.type = "button";
      leaveButton.dataset.classAction = "leave";
      management.append(leaveButton);
    }
    card.append(management);
    container.append(card);
  });
}

function stopClassroomDetailSync() {
  classroomDetailGeneration += 1;
  selectedClassroomId = null;
  if (classroomAssignmentsUnsubscribe) classroomAssignmentsUnsubscribe();
  classroomAssignmentsUnsubscribe = null;
  if (classroomPostsUnsubscribe) classroomPostsUnsubscribe();
  classroomPostsUnsubscribe = null;
  classroomAssignmentSubscriptions.forEach(unsubscribe => unsubscribe());
  classroomAssignmentSubscriptions.clear();
  classroomAssignments.clear();
  classroomSubmissionData.clear();
  classroomPosts.clear();
}

function closeClassroomDetail() {
  stopClassroomDetailSync();
  const overview = document.querySelector("#classroomOverview");
  const detail = document.querySelector("#classroomDetailView");
  if (overview) overview.hidden = false;
  if (detail) detail.hidden = true;
}

function openClassroomDetail(classId) {
  const classroom = classroomData.get(classId);
  if (!classroom || classroom.loading || classroom.missing) return;
  stopClassroomDetailSync();
  selectedClassroomId = classId;
  document.querySelector("#classroomOverview").hidden = true;
  document.querySelector("#classroomDetailView").hidden = false;
  renderClassroomDetail();

  const generation = classroomDetailGeneration;
  classroomAssignmentsUnsubscribe = onSnapshot(
    collection(firestore, "classes", classId, "assignments"),
    snapshot => {
      if (generation !== classroomDetailGeneration || selectedClassroomId !== classId) return;
      const assignments = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      const assignmentIds = new Set(assignments.map(item => item.id));
      classroomAssignmentSubscriptions.forEach((unsubscribe, assignmentId) => {
        if (!assignmentIds.has(assignmentId)) {
          unsubscribe();
          classroomAssignmentSubscriptions.delete(assignmentId);
          classroomSubmissionData.delete(assignmentId);
        }
      });
      classroomAssignments.clear();
      assignments.forEach(assignment => {
        classroomAssignments.set(assignment.id, assignment);
        if (!classroomAssignmentSubscriptions.has(assignment.id)) {
          const submissionsRef = collection(firestore, "classes", classId, "assignments", assignment.id, "submissions");
          const currentClass = classroomData.get(classId);
          const isOwner = currentClass && currentClass.ownerUid === classroomSyncUid;
          const subscription = isOwner
            ? onSnapshot(submissionsRef, submissions => {
              if (generation !== classroomDetailGeneration) return;
              classroomSubmissionData.set(assignment.id, new Map(
                submissions.docs.map(item => [item.id, item.data()])
              ));
              renderClassroomDetail();
            }, error => reportClassroomError(error, "tải tiến độ bài tập"))
            : onSnapshot(doc(submissionsRef, classroomSyncUid), submission => {
              if (generation !== classroomDetailGeneration) return;
              const progress = new Map();
              if (submission.exists()) progress.set(classroomSyncUid, submission.data());
              classroomSubmissionData.set(assignment.id, progress);
              renderClassroomDetail();
            }, error => reportClassroomError(error, "tải trạng thái bài tập"));
          classroomAssignmentSubscriptions.set(assignment.id, subscription);
        }
      });
      renderClassroomDetail();
    },
    error => reportClassroomError(error, "tải bài tập của lớp")
  );
  classroomPostsUnsubscribe = onSnapshot(
    collection(firestore, "classes", classId, "posts"),
    snapshot => {
      if (generation !== classroomDetailGeneration || selectedClassroomId !== classId) return;
      classroomPosts.clear();
      snapshot.docs.forEach(item => classroomPosts.set(item.id, { id: item.id, ...item.data() }));
      renderClassroomPosts();
    },
    error => reportClassroomError(error, "tải bài chia sẻ")
  );
}

function formatClassroomPostDate(timestamp) {
  if (!Number.isFinite(timestamp)) return "Vừa xong";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(timestamp));
}

function renderClassroomPosts() {
  const list = document.querySelector("#classroomPostsList");
  if (!list) return;
  const classroom = classroomData.get(selectedClassroomId);
  const isOwner = classroom && classroom.ownerUid === classroomSyncUid;
  const posts = Array.from(classroomPosts.values())
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  document.querySelector("#emptyClassroomPosts").hidden = posts.length > 0;
  list.replaceChildren();
  posts.forEach(post => {
    const card = makeElement("article", "classroom-post-card");
    const heading = makeElement("div", "classroom-post-heading");
    const author = makeElement("div", "classroom-post-author");
    author.append(makeElement("strong", "", post.authorName || "Thành viên"));
    author.append(makeElement("time", "", formatClassroomPostDate(post.createdAt)));
    heading.append(author);
    if (post.authorUid === classroomSyncUid || isOwner) {
      const deleteButton = makeElement("button", "button button-ghost classroom-post-delete", "Xóa bài");
      deleteButton.type = "button";
      deleteButton.dataset.classAction = "delete-post";
      deleteButton.dataset.postId = post.id;
      heading.append(deleteButton);
    }
    card.append(heading);
    if (post.caption) card.append(makeElement("p", "classroom-post-caption", post.caption));
    if (post.mediaUrl && post.mediaType === "image") {
      const image = makeElement("img", "classroom-post-media");
      image.src = post.mediaUrl;
      image.alt = post.caption ? `Ảnh được chia sẻ: ${post.caption}` : "Ảnh được chia sẻ với lớp";
      image.loading = "lazy";
      card.append(image);
    } else if (post.mediaUrl && post.mediaType === "video") {
      const video = makeElement("video", "classroom-post-media");
      video.src = post.mediaUrl;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", post.caption ? `Video được chia sẻ: ${post.caption}` : "Video được chia sẻ với lớp");
      card.append(video);
    }
    list.append(card);
  });
}

function renderClassroomDetail() {
  const classId = selectedClassroomId;
  if (!classId) return;
  const classroom = classroomData.get(classId);
  if (!classroom || classroom.loading) return;

  const isOwner = classroom.ownerUid === classroomSyncUid;
  document.querySelector("#classroomDetailName").textContent = classroom.name || "Lớp học";
  document.querySelector("#classroomDetailMeta").textContent = `${(classroom.members || []).length} thành viên`;
  const role = document.querySelector("#classroomDetailRole");
  role.textContent = isOwner ? "CHỦ LỚP" : "THÀNH VIÊN";
  role.classList.toggle("member", !isOwner);
  document.querySelector("#classroomOwnerTools").hidden = !isOwner;
  document.querySelector("#deleteClassroomFromDetailButton").hidden = !isOwner;
  document.querySelector("#classroomAssignmentsHint").textContent = isOwner
    ? "Theo dõi tiến độ hoàn thành của từng thành viên."
    : "Đánh dấu hoàn thành khi bạn đã làm xong bài.";
  renderClassroomPosts();

  if (isOwner) {
    const membersList = document.querySelector("#classroomDetailMembers");
    membersList.replaceChildren();
    (classroom.members || []).forEach(member => {
      const row = makeElement("li");
      row.append(makeElement("span", "", member.name || "Thành viên"));
      row.append(makeElement("span", "", member.role === "owner" ? "Chủ lớp" : "Thành viên"));
      if (member.uid !== classroom.ownerUid) {
        const kickButton = makeElement("button", "button button-ghost", "Xóa khỏi lớp");
        kickButton.type = "button";
        kickButton.dataset.classAction = "kick";
        kickButton.dataset.memberUid = member.uid;
        row.append(kickButton);
      }
      membersList.append(row);
    });
  }

  const assignmentsList = document.querySelector("#classroomAssignmentsList");
  const emptyAssignments = document.querySelector("#emptyClassroomAssignments");
  assignmentsList.replaceChildren();
  const assignments = Array.from(classroomAssignments.values())
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  emptyAssignments.hidden = assignments.length > 0;
  if (!assignments.length) {
    emptyAssignments.querySelector("small").textContent = isOwner
      ? "Giao bài đầu tiên cho các thành viên trong lớp."
      : "Chủ lớp chưa giao bài nào.";
  }

  assignments.forEach(assignment => {
    const card = makeElement("article", "classroom-assignment-card");
    const heading = makeElement("div", "classroom-assignment-heading");
    heading.append(makeElement("h3", "", assignment.title || "Bài tập"));
    if (isOwner) {
      const deleteButton = makeElement("button", "button button-ghost classroom-assignment-delete", "Xóa bài");
      deleteButton.type = "button";
      deleteButton.dataset.classAction = "delete-assignment";
      deleteButton.dataset.assignmentId = assignment.id;
      heading.append(deleteButton);
    }
    card.append(heading);
    if (assignment.dueDate) card.append(makeElement("p", "classroom-assignment-meta", `Hạn: ${assignment.dueDate}`));
    if (assignment.note) card.append(makeElement("p", "classroom-assignment-note", assignment.note));

    const progress = classroomSubmissionData.get(assignment.id) || new Map();
    if (isOwner) {
      const progressList = makeElement("ul", "classroom-assignment-progress");
      const completeCount = (classroom.members || []).filter(member => progress.get(member.uid)?.completed).length;
      card.append(makeElement("p", "classroom-assignment-meta", `${completeCount}/${(classroom.members || []).length} đã hoàn thành`));
      (classroom.members || []).forEach(member => {
        const row = makeElement("li");
        row.append(makeElement("span", "", member.name || "Thành viên"));
        if (member.uid === classroomSyncUid) {
          const toggleButton = makeElement("button", "button button-soft", progress.get(member.uid)?.completed ? "Đã xong · Bỏ chọn" : "Đánh dấu đã xong");
          toggleButton.type = "button";
          toggleButton.dataset.classAction = "toggle-completion";
          toggleButton.dataset.assignmentId = assignment.id;
          row.append(toggleButton);
        } else {
          row.append(makeElement("span", progress.get(member.uid)?.completed ? "status-done" : "", progress.get(member.uid)?.completed ? "Đã hoàn thành" : "Chưa hoàn thành"));
        }
        progressList.append(row);
      });
      card.append(progressList);
    } else {
      const isComplete = Boolean(progress.get(classroomSyncUid)?.completed);
      const actions = makeElement("div", "classroom-assignment-actions");
      const toggleButton = makeElement("button", isComplete ? "button button-soft" : "button button-primary", isComplete ? "Đã hoàn thành · Bỏ đánh dấu" : "Đánh dấu hoàn thành");
      toggleButton.type = "button";
      toggleButton.dataset.classAction = "toggle-completion";
      toggleButton.dataset.assignmentId = assignment.id;
      actions.append(toggleButton);
      card.append(actions);
    }
    assignmentsList.append(card);
  });
}

function randomHex(length) {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").slice(0, length);
}

function createInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const values = new Uint8Array(12);
  window.crypto.getRandomValues(values);
  return Array.from(values, value => alphabet[value % alphabet.length]).join("");
}

async function createClassroom(name) {
  const user = latestUser;
  if (!user) throw new Error("You must be signed in to create a classroom.");
  if (!name.trim()) return;
  const limits = window.HocTotApp.getPlanLimits(user);
  const ownedClassrooms = await getDocs(query(
    collection(firestore, "classes"),
    where("ownerUid", "==", user.uid),
    limit(limits.classrooms)
  ));
  if (ownedClassrooms.size >= limits.classrooms) {
    const error = new Error(limits.classrooms === 5
      ? "Gói miễn phí cho phép tạo tối đa 5 lớp. Gói Pro cho phép tạo tối đa 8 lớp."
      : "Gói Pro cho phép tạo tối đa 8 lớp.");
    error.code = "class-limit-reached";
    throw error;
  }
  const classId = typeof window.crypto.randomUUID === "function" ? window.crypto.randomUUID() : randomHex(32);
  const inviteCode = createInviteCode();
  const createdAt = Date.now();
  const batch = writeBatch(firestore);
  batch.set(classroomRef(classId), { name: name.trim(), ownerUid: user.uid, inviteCode, createdAt, status: "active" });
  batch.set(classroomMemberRef(classId, user.uid), {
    uid: user.uid,
    name: window.HocTotApp.getDisplayName(),
    role: "owner",
    joinedAt: createdAt
  });
  batch.set(classroomPointerRef(user.uid, classId), { classId, createdAt });
  batch.set(doc(firestore, "classInvites", inviteCode), { classId, createdAt });
  await batch.commit();
}

async function joinClassroom(code) {
  const user = latestUser;
  const inviteCode = code.trim().toUpperCase();
  if (!user) throw new Error("You must be signed in to join a classroom.");
  if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{12}$/.test(inviteCode)) {
    const error = new Error("Invalid classroom invite code.");
    error.code = "invalid-invite-code";
    throw error;
  }
  const inviteSnapshot = await getDoc(doc(firestore, "classInvites", inviteCode));
  if (!inviteSnapshot.exists()) {
    const error = new Error("Classroom invite not found.");
    error.code = "invite-not-found";
    throw error;
  }
  const classId = inviteSnapshot.data().classId;
  if (typeof classId !== "string" || !classId) {
    throw new Error("Class invite is missing its class ID.");
  }
  const classRef = classroomRef(classId);
  const memberRef = classroomMemberRef(classId, user.uid);
  const pointerRef = classroomPointerRef(user.uid, classId);
  await runTransaction(firestore, async transaction => {
    const [classSnapshot, memberSnapshot, pointerSnapshot] = await Promise.all([
      transaction.get(classRef),
      transaction.get(memberRef),
      transaction.get(pointerRef)
    ]);
    if (!classSnapshot.exists() || classSnapshot.data().status !== "active") throw new Error("Class no longer exists.");
    if (memberSnapshot.exists() || pointerSnapshot.exists()) throw new Error("Already a member of this class.");
    const joinedAt = Date.now();
    transaction.set(memberRef, {
      uid: user.uid,
      name: window.HocTotApp.getDisplayName(),
      role: "member",
      joinedAt
    });
    transaction.set(pointerRef, { classId, createdAt: joinedAt });
  });
}

async function transferClassroom(classId, newOwnerUid) {
  if (!latestUser) throw new Error("You must be signed in to transfer classroom ownership.");
  if (!newOwnerUid) throw new Error("A new classroom owner must be selected.");
  const classRef = classroomRef(classId);
  const oldOwnerRef = classroomMemberRef(classId, latestUser.uid);
  const newOwnerRef = classroomMemberRef(classId, newOwnerUid);
  await runTransaction(firestore, async transaction => {
    const [classSnapshot, oldOwnerSnapshot, newOwnerSnapshot] = await Promise.all([
      transaction.get(classRef),
      transaction.get(oldOwnerRef),
      transaction.get(newOwnerRef)
    ]);
    if (!classSnapshot.exists() || classSnapshot.data().ownerUid !== latestUser.uid
      || classSnapshot.data().status !== "active") {
      throw new Error("Only the current classroom owner can transfer ownership.");
    }
    if (!oldOwnerSnapshot.exists() || !newOwnerSnapshot.exists() || newOwnerSnapshot.data().role !== "member") {
      throw new Error("The selected user is not a classroom member.");
    }
    transaction.update(classRef, { ownerUid: newOwnerUid });
    transaction.update(oldOwnerRef, { role: "member" });
    transaction.update(newOwnerRef, { role: "owner" });
  });
}

async function leaveClassroom(classId) {
  const user = latestUser;
  const classroom = classroomData.get(classId);
  if (!user || !classroom) return;
  if (classroom.ownerUid === user.uid) {
    const error = new Error("The classroom owner cannot leave before transferring ownership.");
    error.code = "owner-cannot-leave";
    throw error;
  }
  const batch = writeBatch(firestore);
  batch.delete(classroomMemberRef(classId, user.uid));
  batch.delete(classroomPointerRef(user.uid, classId));
  await batch.commit();
}

async function deleteClassroom(classId) {
  const user = latestUser;
  const classroom = classroomData.get(classId);
  if (!user || !classroom || classroom.ownerUid !== user.uid) {
    throw new Error("Only the current classroom owner can delete this class.");
  }
  await runTransaction(firestore, async transaction => {
    const snapshot = await transaction.get(classroomRef(classId));
    if (!snapshot.exists() || snapshot.data().ownerUid !== user.uid) {
      throw new Error("Only the current classroom owner can delete this class.");
    }
    if (snapshot.data().status !== "deleting") {
      transaction.update(classroomRef(classId), { status: "deleting" });
    }
  });
  const members = await getDocs(collection(firestore, "classes", classId, "members"));
  const formerMembers = members.docs.filter(member => member.id !== user.uid);
  for (let index = 0; index < formerMembers.length; index += 400) {
    const batch = writeBatch(firestore);
    formerMembers.slice(index, index + 400).forEach(member => {
      batch.set(doc(firestore, "users", member.id, "classNotifications", classId), {
        type: "class-deleted",
        classId,
        className: classroom.name,
        createdAt: Date.now()
      });
    });
    await batch.commit();
  }

  const posts = await getDocs(collection(firestore, "classes", classId, "posts"));
  for (let index = 0; index < posts.docs.length; index += 400) {
    const batch = writeBatch(firestore);
    posts.docs.slice(index, index + 400).forEach(post => batch.delete(post.ref));
    await batch.commit();
  }

  const assignments = await getDocs(collection(firestore, "classes", classId, "assignments"));
  for (const assignment of assignments.docs) {
    const submissions = await getDocs(collection(firestore, "classes", classId, "assignments", assignment.id, "submissions"));
    const relatedDocuments = [...submissions.docs.map(submission => submission.ref), assignment.ref];
    for (let index = 0; index < relatedDocuments.length; index += 400) {
      const batch = writeBatch(firestore);
      relatedDocuments.slice(index, index + 400).forEach(reference => batch.delete(reference));
      await batch.commit();
    }
  }

  const deletions = [];
  members.docs.forEach(member => {
    deletions.push(classroomMemberRef(classId, member.id));
    deletions.push(classroomPointerRef(member.id, classId));
  });
  for (let index = 0; index < deletions.length; index += 400) {
    const batch = writeBatch(firestore);
    deletions.slice(index, index + 400).forEach(reference => batch.delete(reference));
    await batch.commit();
  }
  const finalBatch = writeBatch(firestore);
  finalBatch.delete(doc(firestore, "classInvites", classroom.inviteCode));
  finalBatch.delete(classroomRef(classId));
  await finalBatch.commit();
}

async function removeClassroomMember(classId, memberUid) {
  const user = latestUser;
  const classroom = classroomData.get(classId);
  if (!user || !classroom || classroom.ownerUid !== user.uid) {
    throw new Error("Only the classroom owner can remove members.");
  }
  if (!memberUid || memberUid === user.uid) throw new Error("The classroom owner cannot remove themselves.");
  const batch = writeBatch(firestore);
  batch.delete(classroomMemberRef(classId, memberUid));
  batch.delete(classroomPointerRef(memberUid, classId));
  await batch.commit();
}

async function createClassAssignment(classId, title, dueDate, note) {
  const user = latestUser;
  const classroom = classroomData.get(classId);
  if (!user || !classroom || classroom.ownerUid !== user.uid) {
    throw new Error("Only the classroom owner can assign class work.");
  }
  const assignmentRef = doc(collection(firestore, "classes", classId, "assignments"));
  await setDoc(assignmentRef, {
    title: title.trim(),
    dueDate,
    note: note.trim(),
    createdBy: user.uid,
    createdAt: Date.now()
  });
}

async function toggleClassAssignmentCompletion(classId, assignmentId) {
  const user = latestUser;
  if (!user || !classroomData.has(classId)) throw new Error("You must be a class member.");
  const current = classroomSubmissionData.get(assignmentId)?.get(user.uid);
  await setDoc(doc(firestore, "classes", classId, "assignments", assignmentId, "submissions", user.uid), {
    uid: user.uid,
    completed: !current?.completed,
    updatedAt: Date.now()
  });
}

async function deleteClassAssignment(classId, assignmentId) {
  const classroom = classroomData.get(classId);
  if (!latestUser || !classroom || classroom.ownerUid !== latestUser.uid) {
    throw new Error("Only the classroom owner can delete class work.");
  }
  const submissions = await getDocs(collection(firestore, "classes", classId, "assignments", assignmentId, "submissions"));
  for (let index = 0; index < submissions.docs.length; index += 400) {
    const batch = writeBatch(firestore);
    submissions.docs.slice(index, index + 400).forEach(submission => batch.delete(submission.ref));
    await batch.commit();
  }
  await deleteDoc(doc(firestore, "classes", classId, "assignments", assignmentId));
}

function validateClassroomMedia(file) {
  const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const videoTypes = ["video/mp4", "video/webm", "video/quicktime"];
  if (imageTypes.includes(file.type)) {
    if (file.size > 10 * 1024 * 1024) throw new Error("Ảnh cần nhỏ hơn hoặc bằng 10 MB.");
    return "image";
  }
  if (videoTypes.includes(file.type)) {
    if (file.size > 50 * 1024 * 1024) throw new Error("Video cần nhỏ hơn hoặc bằng 50 MB.");
    return "video";
  }
  throw new Error("Chọn ảnh JPG, PNG, WebP, GIF hoặc video MP4, WebM, MOV.");
}

function clearClassroomPostPreview() {
  if (classroomPostPreviewUrl) URL.revokeObjectURL(classroomPostPreviewUrl);
  classroomPostPreviewUrl = "";
  const preview = document.querySelector("#classroomPostPreview");
  preview.replaceChildren();
  preview.hidden = true;
}

function showClassroomPostPreview(file, mediaType) {
  clearClassroomPostPreview();
  classroomPostPreviewUrl = URL.createObjectURL(file);
  const preview = document.querySelector("#classroomPostPreview");
  const media = mediaType === "image" ? makeElement("img", "classroom-post-media") : makeElement("video", "classroom-post-media");
  media.src = classroomPostPreviewUrl;
  if (mediaType === "image") {
    media.alt = "Xem trước ảnh sẽ đăng";
  } else {
    media.controls = true;
    media.playsInline = true;
    media.preload = "metadata";
  }
  preview.append(media);
  preview.hidden = false;
}

function classroomPostLimitError(mediaType, limits) {
  const limit = mediaType === "image" ? limits.images : limits.videos;
  const error = new Error(`Mỗi tài khoản chỉ được đăng tối đa ${limit} ${mediaType === "image" ? "ảnh" : "video"} mỗi tháng.`);
  error.code = "post-limit-reached";
  return error;
}

function currentPostPeriod() {
  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

function isCurrentPostPeriod(usage, period) {
  return usage && usage.year === period.year && usage.month === period.month;
}

async function createClassroomPost(classId, caption, file, mediaType, onProgress) {
  const user = latestUser;
  const classroom = classroomData.get(classId);
  if (!user || !classroom) {
    throw new Error("Bạn cần là thành viên lớp mới có thể đăng bài.");
  }
  const limits = window.HocTotApp.getPlanLimits(user);
  const quotaRef = doc(firestore, "users", user.uid, "postUsage", "current");
  const period = currentPostPeriod();
  const existingUsage = await getDoc(quotaRef);
  const usage = existingUsage.exists() && isCurrentPostPeriod(existingUsage.data(), period)
    ? existingUsage.data()
    : { imageCount: 0, videoCount: 0 };
  if ((mediaType === "image" && usage.imageCount >= limits.images)
    || (mediaType === "video" && usage.videoCount >= limits.videos)) {
    throw classroomPostLimitError(mediaType, limits);
  }

  const member = (classroom.members || []).find(item => item.uid === user.uid);
  const postRef = doc(collection(firestore, "classes", classId, "posts"));
  const mediaData = await uploadPostMedia(file, {
    classId,
    postId: postRef.id,
    authorUid: user.uid,
    onProgress
  });
  const uploadedType = mediaData.resourceType;
  const authorName = member ? member.name : window.HocTotApp.getDisplayName();
  await runTransaction(firestore, async transaction => {
    const snapshot = await transaction.get(quotaRef);
    const currentPeriod = currentPostPeriod();
    const previousUsage = snapshot.exists() && isCurrentPostPeriod(snapshot.data(), currentPeriod)
      ? snapshot.data()
      : { imageCount: 0, videoCount: 0 };
    if ((uploadedType === "image" && previousUsage.imageCount >= limits.images)
      || (uploadedType === "video" && previousUsage.videoCount >= limits.videos)) {
      throw classroomPostLimitError(uploadedType, limits);
    }

    const nextUsage = {
      year: currentPeriod.year,
      month: currentPeriod.month,
      imageCount: previousUsage.imageCount + (uploadedType === "image" ? 1 : 0),
      videoCount: previousUsage.videoCount + (uploadedType === "video" ? 1 : 0),
      lastClassId: classId,
      lastPostId: postRef.id,
      lastMediaType: uploadedType
    };
    transaction.set(quotaRef, nextUsage);
    transaction.set(postRef, {
      authorUid: user.uid,
      authorName,
      caption: caption.trim(),
      mediaUrl: mediaData.url,
      mediaType: uploadedType,
      usageYear: currentPeriod.year,
      usageMonth: currentPeriod.month,
      createdAt: Date.now()
    });
  });
}

async function deleteClassroomPost(classId, postId) {
  const post = classroomPosts.get(postId);
  const classroom = classroomData.get(classId);
  if (!latestUser || !post || !classroom
    || (post.authorUid !== latestUser.uid && classroom.ownerUid !== latestUser.uid)) {
    throw new Error("Only the post author or classroom owner can delete this post.");
  }
  await deleteDoc(doc(firestore, "classes", classId, "posts", postId));
  publishToast("Đã xóa bài chia sẻ.");
}

function startClassroomHandlers() {
  document.querySelector("#classroomPostMedia").addEventListener("change", event => {
    const file = event.currentTarget.files && event.currentTarget.files[0];
    if (!file) {
      clearClassroomPostPreview();
      return;
    }
    try {
      const mediaType = validateClassroomMedia(file);
      showClassroomPostPreview(file, mediaType);
      document.querySelector("#classroomPostStatus").hidden = true;
    } catch (error) {
      event.currentTarget.value = "";
      clearClassroomPostPreview();
      publishToast(error.message, "error");
    }
  });

  document.querySelector("#classroomPostForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.querySelector("#classroomPostButton");
    const file = document.querySelector("#classroomPostMedia").files[0];
    if (!file || !selectedClassroomId) return;
    let mediaType;
    try {
      mediaType = validateClassroomMedia(file);
    } catch (error) {
      publishToast(error.message, "error");
      return;
    }
    button.disabled = true;
    const status = document.querySelector("#classroomPostStatus");
    status.hidden = false;
    status.textContent = "Đang tải lên: 0%";
    try {
      await createClassroomPost(
        selectedClassroomId,
        document.querySelector("#classroomPostCaption").value,
        file,
        mediaType,
        progress => { status.textContent = `Đang tải lên: ${progress}%`; }
      );
      form.reset();
      clearClassroomPostPreview();
      status.hidden = true;
      publishToast("Đã chia sẻ với lớp.");
    } catch (error) {
      reportClassroomError(error, "đăng ảnh hoặc video");
      status.textContent = error.code === "post-limit-reached"
        ? error.message
        : "Chưa đăng ảnh lên được";
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#createClassroomForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.querySelector("#createClassroomButton");
    const name = document.querySelector("#classroomName").value.trim();
    if (!name) return;
    button.disabled = true;
    try {
      await createClassroom(name);
      form.reset();
      publishToast("Đã tạo lớp học. Chia sẻ mã mời để mọi người tham gia.");
    } catch (error) {
      reportClassroomError(error, "tạo lớp học");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#joinClassroomForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.querySelector("#joinClassroomButton");
    button.disabled = true;
    try {
      await joinClassroom(document.querySelector("#classroomInviteCode").value);
      form.reset();
      publishToast("Bạn đã tham gia lớp học.");
    } catch (error) {
      if (error.code === "invalid-invite-code") {
        publishToast("Mã mời cần gồm đúng 12 ký tự hợp lệ.", "error");
      } else if (error.code === "invite-not-found") {
        publishToast("Không tìm thấy lớp học với mã mời này.", "error");
      } else if (error.message === "Already a member of this class.") {
        publishToast("Bạn đã là thành viên của lớp này.", "error");
      } else if (error.message === "Class no longer exists.") {
        publishToast("Lớp học này không còn tồn tại.", "error");
      } else {
        reportClassroomError(error, "tham gia lớp học");
      }
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#backToClassroomsButton").addEventListener("click", closeClassroomDetail);

  document.querySelector("#createClassAssignmentForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.querySelector("#createClassAssignmentButton");
    const title = document.querySelector("#classAssignmentTitle").value.trim();
    if (!title) {
      publishToast("Nhập tên bài trước khi giao.", "error");
      return;
    }
    button.disabled = true;
    try {
      await createClassAssignment(
        selectedClassroomId,
        title,
        document.querySelector("#classAssignmentDueDate").value,
        document.querySelector("#classAssignmentNote").value
      );
      form.reset();
      publishToast("Đã giao bài cho cả lớp.");
    } catch (error) {
      reportClassroomError(error, "giao bài cho lớp");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#classroomList").addEventListener("click", async event => {
    const button = event.target.closest("[data-class-action]");
    if (!button) return;
    const card = button.closest("[data-class-id]");
    if (!card) return;
    const classId = card.dataset.classId;
    const classroom = classroomData.get(classId);
    if (button.dataset.classAction === "open") {
      openClassroomDetail(classId);
      return;
    }
    if (button.dataset.classAction === "copy-code") {
      const input = card.querySelector(".classroom-invite input");
      if (!input) return;
      try {
        if (!navigator.clipboard) throw new Error("Clipboard API is unavailable.");
        await navigator.clipboard.writeText(input.value);
        publishToast("Đã sao chép mã mời.");
      } catch (error) {
        console.error("Could not copy classroom invite code:", error);
        input.focus();
        input.select();
        publishToast("Không thể tự sao chép. Mã đã được chọn, hãy nhấn Ctrl+C.", "error");
      }
      return;
    }

    button.disabled = true;
    try {
      if (button.dataset.classAction === "transfer") {
        const newOwnerUid = card.querySelector("[data-class-target]").value;
        if (!newOwnerUid) {
          publishToast("Hãy chọn thành viên sẽ nhận quyền chủ lớp.", "error");
          return;
        }
        const newOwner = classroom.members.find(member => member.uid === newOwnerUid);
        if (!window.confirm(`Nhường quyền chủ lớp “${classroom.name}” cho ${newOwner ? newOwner.name : "thành viên này"}?`)) return;
        await transferClassroom(classId, newOwnerUid);
        publishToast("Đã chuyển quyền chủ lớp.");
      } else if (button.dataset.classAction === "delete") {
        if (!window.confirm(`Xóa lớp “${classroom.name}” và danh sách thành viên? Thao tác này không thể hoàn tác.`)) return;
        await deleteClassroom(classId);
        publishToast(`Lớp "${classroom.name}" đã bị xóa.`);
      } else if (button.dataset.classAction === "leave") {
        if (!window.confirm(`Rời lớp “${classroom.name}”?`)) return;
        await leaveClassroom(classId);
        publishToast("Bạn đã rời lớp học.");
      } else if (button.dataset.classAction === "remove-pointer") {
        const batch = writeBatch(firestore);
        batch.delete(classroomPointerRef(latestUser.uid, classId));
        await batch.commit();
      }
    } catch (error) {
      if (error.code === "owner-cannot-leave") {
        publishToast("Hãy nhường quyền chủ lớp cho thành viên khác trước khi rời lớp.", "error");
      } else {
        reportClassroomError(error, "cập nhật lớp học");
      }
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#classroomDetailView").addEventListener("click", async event => {
    const button = event.target.closest("[data-class-action]");
    if (!button || !selectedClassroomId) return;
    const classId = selectedClassroomId;
    const classroom = classroomData.get(classId);
    if (!classroom) return;
    const action = button.dataset.classAction;
    const memberUid = button.dataset.memberUid;
    const member = (classroom.members || []).find(item => item.uid === memberUid);
    const assignmentId = button.dataset.assignmentId;
    const assignment = classroomAssignments.get(assignmentId);
    const postId = button.dataset.postId;
    if (action === "kick" && !window.confirm(`Xóa ${member ? member.name : "thành viên này"} khỏi lớp “${classroom.name}”?`)) return;
    if (action === "delete-assignment" && !window.confirm(`Xóa bài “${assignment ? assignment.title : "này"}” và tiến độ của các thành viên?`)) return;
    if (action === "delete-post" && !window.confirm("Xóa bài chia sẻ này khỏi lớp?")) return;
    if (action === "delete" && !window.confirm(`Xóa lớp “${classroom.name}” và toàn bộ bài tập? Thao tác này không thể hoàn tác.`)) return;

    button.disabled = true;
    try {
      if (action === "kick") {
        await removeClassroomMember(classId, memberUid);
        publishToast(`${member ? member.name : "Thành viên"} đã bị xóa khỏi lớp.`);
      } else if (action === "toggle-completion") {
        await toggleClassAssignmentCompletion(classId, assignmentId);
        publishToast("Đã cập nhật trạng thái bài tập.");
      } else if (action === "delete-assignment") {
        await deleteClassAssignment(classId, assignmentId);
        publishToast("Đã xóa bài tập của lớp.");
      } else if (action === "delete-post") {
        await deleteClassroomPost(classId, postId);
      } else if (action === "delete") {
        await deleteClassroom(classId);
        closeClassroomDetail();
        publishToast(`Lớp "${classroom.name}" đã bị xóa.`);
      }
    } catch (error) {
      reportClassroomError(error, "cập nhật lớp học");
    } finally {
      button.disabled = false;
    }
  });
}

function queueCloudSync() {
  const uid = cloudSyncUid;
  const generation = cloudSyncGeneration;
  if (!uid) return;
  cloudSyncQueue = cloudSyncQueue.catch(() => {}).then(async () => {
    if (generation !== cloudSyncGeneration || uid !== cloudSyncUid) return;
    if (!navigator.onLine) {
      publishSyncStatus("offline", "Ngoại tuyến");
      return;
    }

    publishSyncStatus("syncing", "Đang đồng bộ");
    const app = window.HocTotApp;
    const dataRef = doc(firestore, "users", uid, "appData", "main");
    const mergedCloudData = await runTransaction(firestore, async transaction => {
      const snapshot = await transaction.get(dataRef);
      const localData = app.getCloudData();
      const merged = app.mergeCloudData(localData, snapshot.exists() ? snapshot.data() : null);
      const payload = app.toCloudData(merged);
      const payloadSize = new Blob([JSON.stringify(payload)]).size;
      if (payloadSize > 900000) {
        const error = new Error("Firestore payload exceeds the safe document size limit.");
        error.code = "payload-too-large";
        throw error;
      }
      if (!snapshot.exists() || stableStringify(snapshot.data()) !== stableStringify(payload)) {
        transaction.set(dataRef, payload);
      }
      return payload;
    });

    if (generation !== cloudSyncGeneration || uid !== cloudSyncUid) return;
    app.applyCloudData(mergedCloudData);
    publishSyncStatus("synced", "Đã đồng bộ");
    lastCloudError = "";
  }).catch(error => reportCloudError(error, generation));
}

function scheduleCloudSync() {
  if (!cloudSyncUid) return;
  if (cloudSyncTimer) window.clearTimeout(cloudSyncTimer);
  cloudSyncTimer = window.setTimeout(() => {
    cloudSyncTimer = null;
    queueCloudSync();
  }, 400);
}

function startCloudSync(uid) {
  stopCloudSync();
  cloudSyncUid = uid;
  const generation = cloudSyncGeneration;
  const dataRef = doc(firestore, "users", uid, "appData", "main");
  publishSyncStatus(navigator.onLine ? "syncing" : "offline", navigator.onLine ? "Đang kết nối" : "Ngoại tuyến");
  cloudUnsubscribe = onSnapshot(dataRef, snapshot => {
    if (generation !== cloudSyncGeneration) return;
    if (snapshot.exists()) window.HocTotApp.applyCloudData(snapshot.data());
    if (!snapshot.metadata.fromCache) {
      queueCloudSync();
    } else if (!navigator.onLine) {
      publishSyncStatus("offline", "Ngoại tuyến");
    }
  }, error => reportCloudError(error, generation));
}

window.addEventListener("hoctot:data-changed", scheduleCloudSync);
window.addEventListener("online", () => {
  if (cloudSyncUid) queueCloudSync();
});
window.addEventListener("offline", () => {
  if (cloudSyncUid) publishSyncStatus("offline", "Ngoại tuyến");
});

function showAuthError(message) {
  authError.textContent = message;
  authError.hidden = false;
}

function errorMessage(error) {
  const messages = {
    "auth/too-many-requests": "Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.",
    "auth/network-request-failed": "Không kết nối được Firebase. Kiểm tra mạng rồi thử lại.",
    "auth/operation-not-allowed": "Phương thức đăng nhập này chưa được bật trong Firebase Authentication.",
    "auth/account-exists-with-different-credential": "Email này đã được dùng với phương thức đăng nhập khác. Hãy kiểm tra nhà cung cấp đăng nhập trong Firebase.",
    "auth/popup-blocked": "Trình duyệt đã chặn cửa sổ Google. Hãy cho phép cửa sổ bật lên rồi thử lại.",
    "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.",
    "auth/cancelled-popup-request": "Yêu cầu đăng nhập Google đã bị hủy. Thử lại nhé.",
    "auth/configuration-not-found": "Firebase Authentication chưa được khởi tạo cho dự án. Kiểm tra Firebase Console → Authentication.",
    "auth/unauthorized-domain": "Tên miền hiện tại chưa được thêm vào Firebase Authentication → Authorized domains.",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Firebase apiKey chưa hợp lệ. Kiểm tra cấu hình trong firebase-config.js."
  };
  return messages[error.code] || "Không thể xác thực lúc này. Kiểm tra cấu hình Firebase và thử lại.";
}

function applyAuthState(user) {
  if (!window.HocTotApp) {
    appReady = false;
    return;
  }
  if (user) {
    window.HocTotApp.start(user);
    const limits = window.HocTotApp.getPlanLimits(user);
    document.querySelector("#classroomPostLimitHint").textContent =
      `Mỗi tài khoản mỗi tháng: tối đa ${limits.images} ảnh và ${limits.videos} video. Ảnh tối đa 10 MB, video tối đa 50 MB. Định dạng: JPG, PNG, WebP, GIF, MP4, WebM hoặc MOV.`;
    document.querySelector("#classroomLimitHint").textContent =
      `Gói hiện tại cho phép tạo tối đa ${limits.classrooms} lớp.`;
    startCloudSync(user.uid);
    startClassroomSync(user.uid);
    authView.hidden = true;
    appView.hidden = false;
    return;
  }
  stopCloudSync();
  stopClassroomSync();
  window.HocTotApp.stop();
  appView.hidden = true;
  authView.hidden = false;
  authLoading.hidden = true;
  authFormPanel.hidden = false;
}

window.addEventListener("hoctot:app-ready", () => {
  appReady = true;
  applyAuthState(latestUser);
}, { once: true });

googleSignInButton.addEventListener("click", async () => {
  authError.hidden = true;
  googleSignInButton.disabled = true;
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    console.error("Firebase Google sign-in failed:", error);
    showAuthError(errorMessage(error));
  } finally {
    googleSignInButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Firebase sign-out failed:", error);
    window.dispatchEvent(new CustomEvent("hoctot:toast", {
      detail: { message: "Không thể đăng xuất. Thử lại nhé.", type: "error" }
    }));
  } finally {
    logoutButton.disabled = false;
  }
});

startClassroomHandlers();
authLoading.hidden = false;
authFormPanel.hidden = true;
setPersistence(auth, browserLocalPersistence)
  .then(() => onAuthStateChanged(auth, user => {
    latestUser = user;
    if (appReady) applyAuthState(user);
  }))
  .catch(error => {
    console.error("Firebase session initialization failed:", error);
    authLoading.hidden = true;
    authFormPanel.hidden = false;
    showAuthError(errorMessage(error));
  });
