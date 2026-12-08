import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  runTransaction,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import firebaseConfig from "./firebase-config.js";

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const firestore = getFirestore(firebaseApp);
const authView = document.querySelector("#authView");
const appView = document.querySelector("#appView");
const authFormPanel = document.querySelector("#authFormPanel");
const authLoading = document.querySelector("#authLoading");
const authForm = document.querySelector("#authForm");
const authEmail = document.querySelector("#authEmail");
const authPassword = document.querySelector("#authPassword");
const authPasswordConfirm = document.querySelector("#authPasswordConfirm");
const authPasswordConfirmField = document.querySelector("#authPasswordConfirmField");
const authSubmitButton = document.querySelector("#authSubmitButton");
const authTitle = document.querySelector("#authTitle");
const authError = document.querySelector("#authError");
const authMessage = document.querySelector("#authMessage");
const resetPasswordButton = document.querySelector("#resetPasswordButton");
const authSwitchText = document.querySelector("#authSwitchText");
const authModeToggle = document.querySelector("#authModeToggle");
const logoutButton = document.querySelector("#logoutButton");
let mode = "sign-in";
let latestUser = null;
let appReady = Boolean(window.HocTotApp);
let cloudUnsubscribe = null;
let cloudSyncUid = null;
let cloudSyncGeneration = 0;
let cloudSyncTimer = null;
let cloudSyncQueue = Promise.resolve();
let lastCloudError = "";
let classroomMembershipUnsubscribe = null;
let classroomSyncUid = null;
let classroomSyncGeneration = 0;
const classroomSubscriptions = new Map();
const classroomData = new Map();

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
    publishToast("Firestore từ chối thao tác. Hãy cập nhật Rules theo hướng dẫn trong README rồi thử lại.", "error");
  } else if (error.code === "unavailable" || error.code === "network-request-failed") {
    publishToast("Không kết nối được Firestore. Kiểm tra mạng rồi thử lại.", "error");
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
  classroomSubscriptions.forEach(unsubscribers => unsubscribers.forEach(unsubscribe => unsubscribe()));
  classroomSubscriptions.clear();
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
      Object.assign(state, snapshot.data(), { loading: false, missing: false });
    }
    renderClassrooms();
  }, error => reportClassroomError(error, "tải thông tin lớp học"));
  const membersUnsubscribe = onSnapshot(collection(firestore, "classes", classId, "members"), snapshot => {
    if (generation !== classroomSyncGeneration || uid !== classroomSyncUid) return;
    const state = classroomData.get(classId);
    if (!state) return;
    state.members = snapshot.docs.map(member => ({ uid: member.id, ...member.data() }));
    renderClassrooms();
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
      }
    });
    snapshot.docs.forEach(item => subscribeToClassroom(uid, item.id, generation));
    renderClassrooms();
  }, error => reportClassroomError(error, "tải danh sách lớp"));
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
      row.append(makeElement("span", "", member.role === "owner" ? "Chủ lớp" : "Thành viên"));
      roster.append(row);
    });
    card.append(roster);

    if (isOwner) {
      const management = makeElement("div", "classroom-management");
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
      card.append(management);
    } else {
      const leaveButton = makeElement("button", "button button-ghost", "Rời lớp");
      leaveButton.type = "button";
      leaveButton.dataset.classAction = "leave";
      const management = makeElement("div", "classroom-management");
      management.append(leaveButton);
      card.append(management);
    }
    container.append(card);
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

function startClassroomHandlers() {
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

  document.querySelector("#classroomList").addEventListener("click", async event => {
    const button = event.target.closest("[data-class-action]");
    if (!button) return;
    const card = button.closest("[data-class-id]");
    if (!card) return;
    const classId = card.dataset.classId;
    const classroom = classroomData.get(classId);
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
        publishToast("Đã xóa lớp học.");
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
  authMessage.hidden = true;
  authError.textContent = message;
  authError.hidden = false;
}

function showAuthMessage(message) {
  authError.hidden = true;
  authMessage.textContent = message;
  authMessage.hidden = false;
}

function errorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "Email này đã có tài khoản. Hãy đăng nhập thay vì đăng ký.",
    "auth/invalid-email": "Địa chỉ email chưa đúng định dạng.",
    "auth/invalid-credential": "Email hoặc mật khẩu chưa chính xác.",
    "auth/user-disabled": "Tài khoản này hiện đã bị vô hiệu hóa.",
    "auth/weak-password": "Mật khẩu cần có ít nhất 6 ký tự.",
    "auth/too-many-requests": "Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.",
    "auth/network-request-failed": "Không kết nối được Firebase. Kiểm tra mạng rồi thử lại.",
    "auth/operation-not-allowed": "Email/Password chưa được bật trong Firebase Authentication.",
    "auth/configuration-not-found": "Firebase Authentication chưa được khởi tạo cho dự án. Kiểm tra Firebase Console → Authentication.",
    "auth/unauthorized-domain": "Tên miền hiện tại chưa được thêm vào Firebase Authentication → Authorized domains.",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Firebase apiKey chưa hợp lệ. Kiểm tra cấu hình trong firebase-config.js."
  };
  return messages[error.code] || "Không thể xác thực lúc này. Kiểm tra cấu hình Firebase và thử lại.";
}

function updateAuthMode() {
  const isRegistering = mode === "register";
  authTitle.textContent = isRegistering ? "Tạo tài khoản Học Tốt" : "Chào mừng bạn trở lại";
  authSubmitButton.textContent = isRegistering ? "Tạo tài khoản" : "Đăng nhập";
  authSwitchText.textContent = isRegistering ? "Đã có tài khoản?" : "Chưa có tài khoản?";
  authModeToggle.textContent = isRegistering ? "Đăng nhập" : "Tạo tài khoản";
  authPassword.autocomplete = isRegistering ? "new-password" : "current-password";
  authPasswordConfirmField.hidden = !isRegistering;
  authPasswordConfirm.required = isRegistering;
  resetPasswordButton.hidden = isRegistering;
  authError.hidden = true;
  authMessage.hidden = true;
}

function applyAuthState(user) {
  if (!window.HocTotApp) {
    appReady = false;
    return;
  }
  if (user) {
    window.HocTotApp.start(user);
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

authModeToggle.addEventListener("click", () => {
  mode = mode === "sign-in" ? "register" : "sign-in";
  updateAuthMode();
});

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  authError.hidden = true;
  authMessage.hidden = true;
  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (mode === "register" && password !== authPasswordConfirm.value) {
    showAuthError("Hai mật khẩu chưa khớp.");
    authPasswordConfirm.focus();
    return;
  }

  authSubmitButton.disabled = true;
  try {
    if (mode === "register") {
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (error) {
    console.error("Firebase Authentication failed:", error);
    showAuthError(errorMessage(error));
  } finally {
    authSubmitButton.disabled = false;
  }
});

resetPasswordButton.addEventListener("click", async () => {
  authError.hidden = true;
  authMessage.hidden = true;
  const email = authEmail.value.trim();
  if (!email) {
    showAuthError("Nhập email trước để nhận liên kết đặt lại mật khẩu.");
    authEmail.focus();
    return;
  }
  resetPasswordButton.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthMessage("Nếu email có tài khoản, Firebase sẽ gửi hướng dẫn đặt lại mật khẩu.");
  } catch (error) {
    console.error("Firebase password reset failed:", error);
    showAuthError(errorMessage(error));
  } finally {
    resetPasswordButton.disabled = false;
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
