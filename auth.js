const uiLocale = () => (document.documentElement.lang === "en" ? "en-GB" : "vi-VN");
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
  orderBy,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { uploadPostMedia, uploadStudyPdf, STUDY_PDF_MAX_BYTES } from "./cloudinary.js";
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
let latestPlan = "free";
let planUnsubscribe = null;
let planSyncUid = null;
let planExpiryTimer = null;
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
let classroomAnnouncementsUnsubscribe = null;
let classroomQuestionsUnsubscribe = null;
const classroomAnnouncements = new Map();
const classroomQuestions = new Map();
let referralSyncUid = null;
let referralCode = "";
let referralRedeemed = false;
let referralInviteCount = 0;
let referralRedeemedUnsubscribe = null;
let referralInvitesUnsubscribe = null;
const REFERRAL_XP = 50;
const REFERRAL_MAX_REWARDED = 10;
let friendshipUnsubscribe = null;
let friendshipSyncUid = null;
const friendships = new Map();
let leaderboardRequestToken = 0;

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
    window.dispatchEvent(new CustomEvent("hoctot:post-limit", {
      detail: { plan: error.plan, mediaType: error.mediaType }
    }));
  } else if (error.code === "class-limit-reached") {
    publishToast(error.message, "error");
  } else {
    publishToast(`Không thể ${action}. Vui lòng thử lại.`, "error");
  }
}

function reportFriendError(error, action) {
  console.error(`Friend ${action} failed:`, error);
  if (["invalid-friend-id", "friend-not-found", "already-friends", "request-already-sent", "request-already-received"].includes(error.code)) {
    publishToast(error.message, "error");
  } else if (error.code === "permission-denied") {
    publishToast("Firestore từ chối thao tác. Hãy publish Firestore Rules mới theo hướng dẫn trong README.", "error");
  } else if (error.code === "unavailable" || error.code === "network-request-failed") {
    publishToast("Không kết nối được Firestore. Kiểm tra mạng rồi thử lại.", "error");
  } else {
    publishToast(`Không thể ${action}. Vui lòng kiểm tra ID và thử lại.`, "error");
  }
}

function giftPlanRef(uid) {
  return doc(firestore, "users", uid, "plan", "current");
}

function isGiftPlanAccount(user) {
  return Boolean(user && typeof user.email === "string"
    && user.email.trim().toLowerCase() === "bill12122013@gmail.com");
}

function stopPlanSync() {
  planSyncUid = null;
  if (planUnsubscribe) planUnsubscribe();
  planUnsubscribe = null;
  if (planExpiryTimer) window.clearTimeout(planExpiryTimer);
  planExpiryTimer = null;
}

function notifyPlanExpired(uid, plan, expiresAt) {
  const noticeKey = `hoctot.plan-expired.v1.${uid}.${expiresAt}`;
  try {
    if (localStorage.getItem(noticeKey) === "shown") return;
    localStorage.setItem(noticeKey, "shown");
  } catch (error) {
    console.error("Could not save the plan-expiration notice state:", error);
  }
  window.dispatchEvent(new CustomEvent("hoctot:plan-expired", { detail: { plan } }));
}

function schedulePlanExpiration(user, plan, expiresAt) {
  if (!["pro", "business"].includes(plan) || !Number.isSafeInteger(expiresAt)) return;
  const delay = Math.max(0, expiresAt - Date.now());
  planExpiryTimer = window.setTimeout(() => {
    if (latestUser !== user || latestPlan !== plan) return;
    if (Date.now() < expiresAt) {
      schedulePlanExpiration(user, plan, expiresAt);
      return;
    }
    latestPlan = "free";
    window.HocTotApp.setPlan("free");
    updatePlanLimitHints();
    notifyPlanExpired(user.uid, plan, expiresAt);
  }, Math.min(delay, 2147483647));
}

function startGiftPlanSync(uid) {
  stopPlanSync();
  planSyncUid = uid;
  planUnsubscribe = onSnapshot(giftPlanRef(uid), snapshot => {
    if (planSyncUid !== uid) return;
    if (!snapshot.exists()) {
      if (latestPlan !== "pro") {
        latestPlan = "pro";
        window.HocTotApp.setPlan("pro");
        updatePlanLimitHints();
      }
      return;
    }
    if (!isValidPlan(snapshot.data().plan)) {
      reportPlanError(new Error("The stored gift-account plan is invalid."));
      return;
    }
    const plan = snapshot.data().plan;
    cacheGiftPlan(uid, plan);
    if (plan !== latestPlan) {
      latestPlan = plan;
      window.HocTotApp.setPlan(plan);
      updatePlanLimitHints();
      recordAccount(latestUser, { plan, planExpiresAt: 0, planSource: "gift", isLogin: false });
    }
  }, reportPlanError);
}

function reportPlanError(error) {
  console.error("Plan selection failed:", error);
  if (error.code === "permission-denied") {
    publishToast("Firestore từ chối đổi gói. Hãy publish Firestore Rules mới theo hướng dẫn trong README.", "error");
  } else if (error.code === "unavailable" || error.code === "network-request-failed") {
    publishToast("Không kết nối được Firestore. Gói chưa được thay đổi; hãy thử lại.", "error");
  } else {
    publishToast("Không thể cập nhật gói tài khoản. Hãy thử lại.", "error");
  }
}

function isValidPlan(plan) {
  return ["free", "pro", "business"].includes(plan);
}

function cachedGiftPlan(uid) {
  try {
    const plan = localStorage.getItem(`hoctot.plan.v1.${uid}`);
    return isValidPlan(plan) ? plan : null;
  } catch (error) {
    console.error("Could not read the cached gift-account plan:", error);
    return null;
  }
}

function cacheGiftPlan(uid, plan) {
  try {
    localStorage.setItem(`hoctot.plan.v1.${uid}`, plan);
  } catch (error) {
    console.error("Could not cache the gift-account plan:", error);
  }
}

function updatePlanLimitHints() {
  if (!latestUser || !window.HocTotApp) return;
  const limits = window.HocTotApp.getPlanLimits({ email: latestUser.email, plan: latestPlan });
  const imageLimit = Number.isFinite(limits.images) ? limits.images : "không giới hạn";
  const videoLimit = Number.isFinite(limits.videos) ? limits.videos : "không giới hạn";
  const classroomLimit = Number.isFinite(limits.classrooms) ? limits.classrooms : "không giới hạn";
  document.querySelector("#classroomPostLimitHint").textContent =
    `Mỗi tài khoản mỗi tháng: tối đa ${imageLimit} ảnh và ${videoLimit} video. Ảnh tối đa 10 MB, video tối đa 50 MB. Định dạng: JPG, PNG, WebP, GIF, MP4, WebM hoặc MOV.`;
  document.querySelector("#classroomLimitHint").textContent =
    `Gói hiện tại cho phép tạo ${classroomLimit === "không giới hạn" ? "lớp không giới hạn" : `tối đa ${classroomLimit} lớp`}.`;
}

async function changeGiftPlan(plan, button) {
  if (!isGiftPlanAccount(latestUser) || !isValidPlan(plan)) return;
  if (plan === latestPlan) return;
  button.disabled = true;
  try {
    await setDoc(giftPlanRef(latestUser.uid), { plan, updatedAt: Date.now() });
    cacheGiftPlan(latestUser.uid, plan);
    publishToast(`Đã chuyển sang gói ${plan === "free" ? "Miễn phí" : plan === "pro" ? "Pro" : "Business"} miễn phí.`);
  } catch (error) {
    reportPlanError(error);
  } finally {
    button.disabled = latestPlan === plan;
  }
}

function publicProfileRef(uid) {
  return doc(firestore, "publicProfiles", uid);
}

function friendshipRef(firstUid, secondUid) {
  const [first, second] = [firstUid, secondUid].sort();
  return doc(firestore, "friendships", `${first}_${second}`);
}

async function syncPublicProfile(uid) {
  const profileRef = publicProfileRef(uid);
  const app = window.HocTotApp;
  const summary = app.getGamificationSummary();
  const profile = {
    uid,
    name: app.getDisplayName(),
    xp: summary.totalXp,
    weeklyXp: summary.weeklyXp,
    monthlyXp: summary.monthlyXp,
    weekKey: summary.weekKey,
    monthKey: summary.monthKey,
    ...app.getPublicBadgeInfo()
  };
  const snapshot = await getDoc(profileRef);
  if (!snapshot.exists()
    || Object.entries(profile).some(([key, value]) => stableStringify(snapshot.data()[key]) !== stableStringify(value))) {
    await setDoc(profileRef, profile);
  }
}

function publishLeaderboardClasses() {
  const classes = Array.from(classroomData.values())
    .filter(classroom => !classroom.loading && !classroom.missing)
    .map(classroom => ({ id: classroom.id, name: classroom.name || "Lớp học" }));
  window.dispatchEvent(new CustomEvent("hoctot:leaderboard-classes", { detail: classes }));
}

async function loadLeaderboard(detail) {
  const user = latestUser;
  const app = window.HocTotApp;
  if (!user || !app || !detail || !["friends", "class"].includes(detail.scope)) return;
  const requestToken = ++leaderboardRequestToken;
  const userUid = user.uid;
  const profileUids = new Set([userUid]);
  if (detail.scope === "friends") {
    friendships.forEach(data => {
      if (data.status !== "accepted" || !Array.isArray(data.memberUids) || !data.memberUids.includes(userUid)) return;
      const friendUid = data.senderUid === userUid ? data.receiverUid : data.senderUid;
      if (typeof friendUid === "string" && friendUid) profileUids.add(friendUid);
    });
  } else {
    const classroom = classroomData.get(detail.classId);
    if (!classroom || !Array.isArray(classroom.members)) {
      window.dispatchEvent(new CustomEvent("hoctot:leaderboard-data", { detail: [] }));
      return;
    }
    classroom.members.forEach(member => {
      if (typeof member.uid === "string" && member.uid) profileUids.add(member.uid);
    });
  }

  try {
    await syncPublicProfile(userUid);
    const profiles = await Promise.all(Array.from(profileUids, async uid => {
      const snapshot = await getDoc(publicProfileRef(uid));
      const data = snapshot.exists() ? snapshot.data() : {};
      return {
        uid,
        name: typeof data.name === "string" && data.name ? data.name : "Bạn học",
        xp: Number.isSafeInteger(data.xp) && data.xp >= 0 ? data.xp : 0,
        weeklyXp: Number.isSafeInteger(data.weeklyXp) && data.weeklyXp >= 0 ? data.weeklyXp : 0,
        monthlyXp: Number.isSafeInteger(data.monthlyXp) && data.monthlyXp >= 0 ? data.monthlyXp : 0,
        weekKey: typeof data.weekKey === "string" ? data.weekKey : "",
        monthKey: typeof data.monthKey === "string" ? data.monthKey : "",
        title: typeof data.title === "string" ? data.title.slice(0, 40) : "",
        badges: Array.isArray(data.badges) ? data.badges.filter(id => typeof id === "string").slice(0, 16) : []
      };
    }));
    if (requestToken !== leaderboardRequestToken || user !== latestUser) return;
    window.dispatchEvent(new CustomEvent("hoctot:leaderboard-data", { detail: profiles }));
  } catch (error) {
    if (requestToken !== leaderboardRequestToken || user !== latestUser) return;
    console.error("Could not load the study leaderboard:", error);
    window.dispatchEvent(new CustomEvent("hoctot:leaderboard-error", {
      detail: "Không thể tải bảng xếp hạng. Kiểm tra kết nối và Firestore Rules."
    }));
  }
}

function stopFriendSync() {
  friendshipSyncUid = null;
  if (friendshipUnsubscribe) friendshipUnsubscribe();
  friendshipUnsubscribe = null;
  resetChat();
  friendships.clear();
  renderFriendships("");
}

function renderFriendshipRows(container, entries, uid, kind) {
  container.replaceChildren();
  entries.forEach(({ id, data }) => {
    const otherUid = data.senderUid === uid ? data.receiverUid : data.senderUid;
    const otherName = data.senderUid === uid ? data.receiverName : data.senderName;
    const row = makeElement("li", "friend-row");
    const copy = makeElement("span", "friend-row-copy");
    copy.append(
      makeElement("strong", "", otherName || "Bạn học"),
      makeElement("small", "", otherUid)
    );
    row.append(copy);
    const action = makeElement("button", "button button-soft friend-action");
    action.type = "button";
    action.dataset.friendshipId = id;
    if (kind === "incoming") {
      action.dataset.friendshipAction = "accept";
      action.textContent = "Chấp nhận";
      row.append(action);
      const decline = makeElement("button", "button button-ghost friend-action", "Từ chối");
      decline.type = "button";
      decline.dataset.friendshipId = id;
      decline.dataset.friendshipAction = "remove";
      row.append(decline);
    } else {
      if (kind === "friends") {
        const chat = makeElement("button", "button button-primary friend-action", "Nhắn tin");
        chat.type = "button";
        chat.dataset.friendshipId = id;
        chat.dataset.friendshipAction = "chat";
        row.append(chat);
      }
      action.dataset.friendshipAction = "remove";
      action.textContent = kind === "outgoing" ? "Hủy lời mời" : "Hủy kết bạn";
      row.append(action);
    }
    container.append(row);
  });
}

function renderFriendships(uid) {
  const incomingList = document.querySelector("#incomingFriendRequests");
  const outgoingList = document.querySelector("#outgoingFriendRequests");
  const friendList = document.querySelector("#friendList");
  if (!incomingList || !outgoingList || !friendList) return;
  const records = Array.from(friendships, ([id, data]) => ({ id, data }));
  const incoming = records.filter(({ data }) => data.status === "pending" && data.receiverUid === uid);
  const outgoing = records.filter(({ data }) => data.status === "pending" && data.senderUid === uid);
  const connected = records.filter(({ data }) => data.status === "accepted");
  renderFriendshipRows(incomingList, incoming, uid, "incoming");
  renderFriendshipRows(outgoingList, outgoing, uid, "outgoing");
  renderFriendshipRows(friendList, connected, uid, "friends");
  document.querySelector("#emptyIncomingFriendRequests").hidden = incoming.length > 0;
  document.querySelector("#emptyOutgoingFriendRequests").hidden = outgoing.length > 0;
  document.querySelector("#emptyFriendList").hidden = connected.length > 0;
}

function startFriendSync(uid) {
  stopFriendSync();
  friendshipSyncUid = uid;
  friendshipUnsubscribe = onSnapshot(
    query(collection(firestore, "friendships"), where("memberUids", "array-contains", uid)),
    snapshot => {
      if (friendshipSyncUid !== uid) return;
      friendships.clear();
      snapshot.docs.forEach(item => friendships.set(item.id, item.data()));
      renderFriendships(uid);
      window.dispatchEvent(new Event("hoctot:friendships-updated"));
    },
    error => {
      // Passive listener: log only, so a page reload never shows an error toast.
      console.error("Friend list synchronization failed:", error);
      if (friendshipSyncUid !== uid) return;
      friendships.clear();
      renderFriendships(uid);
    }
  );
}

async function requestFriendship(targetUid) {
  const user = latestUser;
  if (!user || !targetUid || targetUid === user.uid) {
    const error = new Error("Hãy nhập ID của một tài khoản khác.");
    error.code = "invalid-friend-id";
    throw error;
  }
  const targetRef = publicProfileRef(targetUid);
  const targetSnapshot = await getDoc(targetRef);
  if (!targetSnapshot.exists()) {
    const error = new Error("Không tìm thấy tài khoản với ID này.");
    error.code = "friend-not-found";
    throw error;
  }
  await syncPublicProfile(user.uid);
  const ref = friendshipRef(user.uid, targetUid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const data = existing.data();
    if (data.status === "accepted") {
      const error = new Error("Hai bạn đã là bạn bè.");
      error.code = "already-friends";
      throw error;
    }
    if (data.status === "pending" && data.senderUid === user.uid) {
      const error = new Error("Bạn đã gửi lời mời cho tài khoản này.");
      error.code = "request-already-sent";
      throw error;
    }
    if (data.status === "pending") {
      const error = new Error("Tài khoản này đã gửi lời mời cho bạn. Hãy chấp nhận trong danh sách lời mời.");
      error.code = "request-already-received";
      throw error;
    }
  }
  const ownProfile = await getDoc(publicProfileRef(user.uid));
  if (!ownProfile.exists()) {
    const error = new Error("Không tìm thấy hồ sơ tài khoản của bạn.");
    error.code = "own-profile-not-found";
    throw error;
  }
  await setDoc(ref, {
    senderUid: user.uid,
    receiverUid: targetUid,
    senderName: ownProfile.data().name,
    receiverName: targetSnapshot.data().name,
    memberUids: [user.uid, targetUid].sort(),
    status: "pending",
    createdAt: Date.now()
  });
}

async function handleFriendshipAction(event) {
  const button = event.target.closest("[data-friendship-action]");
  if (!button) return;
  const data = friendships.get(button.dataset.friendshipId);
  if (!data || !latestUser) return;
  if (button.dataset.friendshipAction === "chat") {
    const friendName = data.senderUid === latestUser.uid ? data.receiverName : data.senderName;
    openChat(button.dataset.friendshipId, friendName);
    return;
  }
  button.disabled = true;
  try {
    if (button.dataset.friendshipAction === "accept") {
      await updateDoc(doc(firestore, "friendships", button.dataset.friendshipId), {
        status: "accepted",
        updatedAt: Date.now()
      });
      publishToast(`Bạn và ${data.senderName || "bạn học"} đã kết bạn.`);
    } else {
      await deleteDoc(doc(firestore, "friendships", button.dataset.friendshipId));
      publishToast(data.status === "accepted" ? "Đã hủy kết bạn." : "Đã xóa lời mời kết bạn.");
    }
  } catch (error) {
    reportFriendError(error, "cập nhật lời mời kết bạn");
  } finally {
    button.disabled = false;
  }
}

function startFriendHandlers() {
  document.querySelector("#friendRequestForm").addEventListener("submit", async event => {
    event.preventDefault();
    const input = document.querySelector("#friendIdInput");
    const button = document.querySelector("#friendRequestButton");
    const targetUid = input.value.trim();
    if (!targetUid) return;
    button.disabled = true;
    try {
      await requestFriendship(targetUid);
      input.value = "";
      publishToast("Đã gửi lời mời kết bạn.");
    } catch (error) {
      reportFriendError(error, error.message || "gửi lời mời kết bạn");
    } finally {
      button.disabled = false;
    }
  });
  document.querySelector("#profileFriendsPanel").addEventListener("click", handleFriendshipAction);
  document.querySelector("#classroomList").addEventListener("click", async event => {
    const button = event.target.closest("[data-friend-uid]");
    if (!button) return;
    button.disabled = true;
    try {
      await requestFriendship(button.dataset.friendUid);
      publishToast("Đã gửi lời mời kết bạn.");
    } catch (error) {
      reportFriendError(error, error.message || "gửi lời mời kết bạn");
    } finally {
      button.disabled = false;
    }
  });
  document.querySelector("#classroomDetailMembers").addEventListener("click", async event => {
    const button = event.target.closest("[data-friend-uid]");
    if (!button) return;
    button.disabled = true;
    try {
      await requestFriendship(button.dataset.friendUid);
      publishToast("Đã gửi lời mời kết bạn.");
    } catch (error) {
      reportFriendError(error, error.message || "gửi lời mời kết bạn");
    } finally {
      button.disabled = false;
    }
  });
}

function startPlanHandlers() {
  [
    ["free", "#selectFreePlanButton"],
    ["pro", "#selectProPlanButton"],
    ["business", "#selectBusinessPlanButton"]
  ].forEach(([plan, selector]) => {
    document.querySelector(selector).addEventListener("click", event => {
      changeGiftPlan(plan, event.currentTarget);
    });
  });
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
  publishLeaderboardClasses();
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
    publishLeaderboardClasses();
  }, error => reportClassroomError(error, "tải thông tin lớp học"));
  const membersUnsubscribe = onSnapshot(collection(firestore, "classes", classId, "members"), snapshot => {
    if (generation !== classroomSyncGeneration || uid !== classroomSyncUid) return;
    const state = classroomData.get(classId);
    if (!state) return;
    state.members = snapshot.docs.map(member => ({ uid: member.id, ...member.data() }));
    renderClassrooms();
    renderClassroomDetail();
    publishLeaderboardClasses();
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
    publishLeaderboardClasses();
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
      if (member.uid !== classroomSyncUid) {
        const friendButton = makeElement("button", "button button-ghost classmate-friend-button", "Kết bạn");
        friendButton.type = "button";
        friendButton.dataset.friendUid = member.uid;
        row.append(friendButton);
      }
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
  if (classroomAnnouncementsUnsubscribe) classroomAnnouncementsUnsubscribe();
  classroomAnnouncementsUnsubscribe = null;
  if (classroomQuestionsUnsubscribe) classroomQuestionsUnsubscribe();
  classroomQuestionsUnsubscribe = null;
  classroomAnnouncements.clear();
  classroomQuestions.clear();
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
  classroomAnnouncementsUnsubscribe = onSnapshot(
    collection(firestore, "classes", classId, "announcements"),
    snapshot => {
      if (generation !== classroomDetailGeneration || selectedClassroomId !== classId) return;
      classroomAnnouncements.clear();
      snapshot.docs.forEach(item => classroomAnnouncements.set(item.id, { id: item.id, ...item.data() }));
      renderClassroomBoard();
    },
    error => reportClassroomError(error, "tải bảng thông báo")
  );
  classroomQuestionsUnsubscribe = onSnapshot(
    collection(firestore, "classes", classId, "questions"),
    snapshot => {
      if (generation !== classroomDetailGeneration || selectedClassroomId !== classId) return;
      classroomQuestions.clear();
      snapshot.docs.forEach(item => classroomQuestions.set(item.id, { id: item.id, ...item.data() }));
      renderClassroomBoard();
    },
    error => reportClassroomError(error, "tải hỏi đáp")
  );
}

function formatClassroomPostDate(timestamp) {
  if (!Number.isFinite(timestamp)) return "Vừa xong";
  return new Intl.DateTimeFormat(uiLocale(), {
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
  renderClassroomBoard();
  renderClassroomStats(classroom, isOwner);

  if (isOwner) {
    const membersList = document.querySelector("#classroomDetailMembers");
    membersList.replaceChildren();
    (classroom.members || []).forEach(member => {
      const row = makeElement("li");
      row.append(makeElement("span", "", member.name || "Thành viên"));
      row.append(makeElement("span", "", member.role === "owner" ? "Chủ lớp" : "Thành viên"));
      if (member.uid !== classroomSyncUid) {
        const friendButton = makeElement("button", "button button-ghost classmate-friend-button", "Kết bạn");
        friendButton.type = "button";
        friendButton.dataset.friendUid = member.uid;
        row.append(friendButton);
      }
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

function classroomAuthorName(classId) {
  const member = ((classroomData.get(classId) || {}).members || []).find(item => item.uid === classroomSyncUid);
  return (member && member.name) || window.HocTotApp.getDisplayName();
}

async function createClassAnnouncement(classId, text, pinned) {
  const user = latestUser;
  if (!user || !text.trim()) return;
  await setDoc(doc(collection(firestore, "classes", classId, "announcements")), {
    text: text.trim().slice(0, 500),
    pinned: Boolean(pinned),
    authorUid: user.uid,
    authorName: classroomAuthorName(classId),
    createdAt: Date.now()
  });
}

async function createClassQuestion(classId, text) {
  const user = latestUser;
  if (!user || !text.trim()) return;
  await setDoc(doc(collection(firestore, "classes", classId, "questions")), {
    text: text.trim().slice(0, 500),
    authorUid: user.uid,
    authorName: classroomAuthorName(classId),
    createdAt: Date.now()
  });
}

async function answerClassQuestion(classId, questionId, answer) {
  const user = latestUser;
  if (!user || !answer.trim()) return;
  await updateDoc(doc(firestore, "classes", classId, "questions", questionId), {
    answer: answer.trim().slice(0, 1000),
    answeredBy: user.uid,
    answeredAt: Date.now()
  });
}

function renderClassroomBoard() {
  const classroom = classroomData.get(selectedClassroomId);
  const announcementList = document.querySelector("#classAnnouncementList");
  const questionList = document.querySelector("#classQuestionList");
  if (!classroom || !announcementList || !questionList) return;
  const isOwner = classroom.ownerUid === classroomSyncUid;
  document.querySelector("#classAnnouncementForm").hidden = !isOwner;
  document.querySelector("#classQuestionHint").textContent = isOwner
    ? "Trả lời câu hỏi của thành viên. Câu trả lời hiển thị cho cả lớp."
    : "Đặt câu hỏi cho chủ lớp. Câu trả lời hiển thị cho cả lớp.";

  const announcements = Array.from(classroomAnnouncements.values())
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || Number(b.createdAt || 0) - Number(a.createdAt || 0));
  document.querySelector("#emptyClassAnnouncements").hidden = announcements.length > 0;
  announcementList.replaceChildren(...announcements.map(item => {
    const card = makeElement("article", `board-item${item.pinned ? " pinned" : ""}`);
    if (item.pinned) card.append(makeElement("span", "board-pin-tag", "📌 Ghim"));
    card.append(makeElement("p", "", item.text || ""));
    card.append(makeElement("div", "board-item-meta", `${item.authorName || "Chủ lớp"} · ${formatClassroomPostDate(item.createdAt)}`));
    if (isOwner) {
      const actions = makeElement("div", "board-item-actions");
      const pinButton = makeElement("button", "button button-ghost", item.pinned ? "Bỏ ghim" : "Ghim");
      pinButton.type = "button";
      pinButton.dataset.classAction = "toggle-pin";
      pinButton.dataset.announcementId = item.id;
      const deleteButton = makeElement("button", "button button-ghost", "Xóa");
      deleteButton.type = "button";
      deleteButton.dataset.classAction = "delete-announcement";
      deleteButton.dataset.announcementId = item.id;
      actions.append(pinButton, deleteButton);
      card.append(actions);
    }
    return card;
  }));

  const draftAnswers = new Map(Array.from(questionList.querySelectorAll("[data-answer-form] input")).map(input => [input.closest("form").dataset.questionId, input.value]));
  const questions = Array.from(classroomQuestions.values())
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  document.querySelector("#emptyClassQuestions").hidden = questions.length > 0;
  questionList.replaceChildren(...questions.map(item => {
    const card = makeElement("article", "board-item");
    card.append(makeElement("p", "", item.text || ""));
    card.append(makeElement("div", "board-item-meta", `${item.authorName || "Thành viên"} · ${formatClassroomPostDate(item.createdAt)}`));
    if (item.answer) {
      const answer = makeElement("div", "qa-answer");
      answer.append(makeElement("strong", "", "Trả lời từ chủ lớp"), makeElement("p", "", item.answer));
      card.append(answer);
    } else if (isOwner) {
      const form = makeElement("form", "qa-answer-form");
      form.dataset.answerForm = "true";
      form.dataset.questionId = item.id;
      const input = makeElement("input", "text-input");
      input.type = "text";
      input.maxLength = 1000;
      input.placeholder = "Nhập câu trả lời...";
      input.required = true;
      input.value = draftAnswers.get(item.id) || "";
      const submit = makeElement("button", "button button-primary", "Trả lời");
      submit.type = "submit";
      form.append(input, submit);
      card.append(form);
    } else {
      card.append(makeElement("div", "board-item-meta", "Đang chờ chủ lớp trả lời"));
    }
    if (isOwner || item.authorUid === classroomSyncUid) {
      const actions = makeElement("div", "board-item-actions");
      const deleteButton = makeElement("button", "button button-ghost", "Xóa câu hỏi");
      deleteButton.type = "button";
      deleteButton.dataset.classAction = "delete-question";
      deleteButton.dataset.questionId = item.id;
      actions.append(deleteButton);
      card.append(actions);
    }
    return card;
  }));
}

function renderClassroomStats(classroom, isOwner) {
  const panel = document.querySelector("#classroomStatsPanel");
  if (!panel) return;
  panel.hidden = !isOwner;
  if (!isOwner) return;
  const members = (classroom.members || []).filter(member => member.uid !== classroom.ownerUid);
  const assignments = Array.from(classroomAssignments.values());
  const empty = document.querySelector("#emptyClassStats");
  const tiles = document.querySelector("#classStatTiles");
  const memberList = document.querySelector("#classStatMembers");
  const missing = document.querySelector("#classStatMissing");
  const hasData = members.length > 0 && assignments.length > 0;
  empty.hidden = hasData;
  tiles.hidden = memberList.hidden = missing.hidden = !hasData;
  if (!hasData) {
    empty.querySelector("small").textContent = members.length
      ? "Giao bài đầu tiên để theo dõi tiến độ cả lớp."
      : "Mời thành viên tham gia lớp để xem thống kê.";
    return;
  }
  const now = new Date();
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const isDone = (assignmentId, uid) => Boolean((classroomSubmissionData.get(assignmentId) || new Map()).get(uid)?.completed);
  const isOverdue = assignment => Boolean(assignment.dueDate) && assignment.dueDate < today;
  const rows = members.map(member => {
    const done = assignments.filter(assignment => isDone(assignment.id, member.uid)).length;
    const overdue = assignments.filter(assignment => isOverdue(assignment) && !isDone(assignment.id, member.uid)).length;
    const rate = done / assignments.length;
    return { member, done, overdue, rate, needsHelp: overdue >= 2 || (overdue >= 1 && rate < 0.5) };
  }).sort((a, b) => a.rate - b.rate || b.overdue - a.overdue);
  const totalDone = rows.reduce((sum, row) => sum + row.done, 0);
  const overallRate = Math.round((totalDone / (members.length * assignments.length)) * 100);
  const helpCount = rows.filter(row => row.needsHelp).length;
  const notSubmitted = members.length * assignments.length - totalDone;

  const makeTile = (value, label, alert = false) => {
    const tile = makeElement("div", `class-stat-tile${alert ? " alert" : ""}`);
    tile.append(makeElement("strong", "", value), makeElement("span", "", label));
    return tile;
  };
  tiles.replaceChildren(
    makeTile(`${overallRate}%`, "Tỷ lệ hoàn thành cả lớp"),
    makeTile(String(assignments.length), "Bài đã giao"),
    makeTile(String(notSubmitted), "Lượt bài chưa nộp", notSubmitted > 0),
    makeTile(String(helpCount), "Học sinh cần hỗ trợ", helpCount > 0)
  );
  memberList.replaceChildren(...rows.map(row => {
    const item = makeElement("li", `class-stat-row${row.needsHelp ? " needs-help" : ""}`);
    const track = makeElement("div", "class-stat-track");
    const bar = makeElement("span");
    bar.style.width = `${Math.round(row.rate * 100)}%`;
    track.append(bar);
    const detail = makeElement("span", "", `${row.done}/${assignments.length} bài`);
    item.append(makeElement("strong", "", row.member.name || "Thành viên"), track, detail);
    if (row.needsHelp) item.append(makeElement("span", "class-stat-flag", `Cần hỗ trợ · ${row.overdue} bài quá hạn`));
    return item;
  }));
  const missingLines = assignments
    .map(assignment => ({
      assignment,
      names: members.filter(member => !isDone(assignment.id, member.uid)).map(member => member.name || "Thành viên")
    }))
    .filter(entry => entry.names.length > 0)
    .sort((a, b) => Number(isOverdue(b.assignment)) - Number(isOverdue(a.assignment)))
    .slice(0, 5)
    .map(({ assignment, names }) => {
      const shown = names.slice(0, 5).join(", ");
      const more = names.length > 5 ? ` và ${names.length - 5} người khác` : "";
      return makeElement("p", "", `${assignment.title}${isOverdue(assignment) ? " (quá hạn)" : ""} — chưa nộp: ${shown}${more}`);
    });
  missing.replaceChildren(...(missingLines.length ? missingLines : [makeElement("p", "", "Cả lớp đã hoàn thành mọi bài. Tuyệt vời!")]));
}

// ---- Referral ----
function createReferralCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const values = new Uint8Array(8);
  window.crypto.getRandomValues(values);
  return Array.from(values, value => alphabet[value % alphabet.length]).join("");
}

function referralError(message) {
  const error = new Error(message);
  error.code = "referral-invalid";
  return error;
}

async function ensureReferralCode(uid) {
  const ownRef = doc(firestore, "users", uid, "referral", "code");
  const existing = await getDoc(ownRef);
  if (existing.exists() && typeof existing.data().code === "string") return existing.data().code;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = createReferralCode();
    if ((await getDoc(doc(firestore, "referralCodes", code))).exists()) continue;
    const createdAt = Date.now();
    const batch = writeBatch(firestore);
    batch.set(doc(firestore, "referralCodes", code), { uid, createdAt });
    batch.set(ownRef, { code, createdAt });
    await batch.commit();
    return code;
  }
  throw new Error("Không thể tạo mã giới thiệu.");
}

function renderReferral() {
  const codeElement = document.querySelector("#referralCode");
  if (!codeElement) return;
  codeElement.textContent = referralCode || "········";
  document.querySelector("#copyReferralButton").disabled = !referralCode;
  document.querySelector("#referralSummary").textContent = `${referralInviteCount} bạn đã tham gia`;
  document.querySelector("#referralInput").disabled = referralRedeemed;
  document.querySelector("#redeemReferralButton").disabled = referralRedeemed;
  document.querySelector("#referralRedeemHint").textContent = referralRedeemed
    ? `Bạn đã nhập mã giới thiệu và nhận +${REFERRAL_XP} XP.`
    : "Mỗi tài khoản chỉ nhập một mã.";
}

function stopReferralSync() {
  if (referralRedeemedUnsubscribe) referralRedeemedUnsubscribe();
  if (referralInvitesUnsubscribe) referralInvitesUnsubscribe();
  referralRedeemedUnsubscribe = null;
  referralInvitesUnsubscribe = null;
  referralSyncUid = null;
  referralCode = "";
  referralRedeemed = false;
  referralInviteCount = 0;
  renderReferral();
}

async function startReferralSync(uid) {
  stopReferralSync();
  referralSyncUid = uid;
  referralRedeemedUnsubscribe = onSnapshot(doc(firestore, "users", uid, "referral", "redeemed"), snapshot => {
    if (uid !== referralSyncUid) return;
    referralRedeemed = snapshot.exists();
    if (referralRedeemed) {
      window.HocTotApp.grantBonusXp("referral-redeemed", REFERRAL_XP, `🎁 Nhập mã giới thiệu thành công · +${REFERRAL_XP} XP`);
    }
    renderReferral();
  }, error => reportClassroomError(error, "tải thông tin giới thiệu"));
  try {
    const code = await ensureReferralCode(uid);
    if (uid !== referralSyncUid) return;
    referralCode = code;
    renderReferral();
    referralInvitesUnsubscribe = onSnapshot(collection(firestore, "referralCodes", code, "redemptions"), snapshot => {
      if (uid !== referralSyncUid) return;
      referralInviteCount = snapshot.size;
      snapshot.docs
        .map(item => ({ id: item.id, createdAt: Number(item.data().createdAt) || 0 }))
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, REFERRAL_MAX_REWARDED)
        .forEach(item => window.HocTotApp.grantBonusXp(`referral-friend:${item.id}`, REFERRAL_XP, `🎁 Bạn bè vừa nhập mã của bạn · +${REFERRAL_XP} XP`));
      renderReferral();
    }, error => reportClassroomError(error, "tải lời mời đã dùng"));
  } catch (error) {
    if (uid === referralSyncUid) reportClassroomError(error, "tạo mã giới thiệu");
  }
}

async function redeemReferral(rawCode) {
  const user = latestUser;
  const code = rawCode.trim().toUpperCase();
  if (!user) return;
  if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) throw referralError("Mã giới thiệu gồm 8 ký tự (chữ in hoa và số).");
  if (referralRedeemed) throw referralError("Bạn đã nhập mã giới thiệu rồi.");
  if (code === referralCode) throw referralError("Bạn không thể nhập mã của chính mình.");
  const codeSnapshot = await getDoc(doc(firestore, "referralCodes", code));
  if (!codeSnapshot.exists()) throw referralError("Mã giới thiệu không tồn tại.");
  const referrerUid = codeSnapshot.data().uid;
  if (typeof referrerUid !== "string" || referrerUid === user.uid) throw referralError("Mã giới thiệu không hợp lệ.");
  const now = Date.now();
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, "users", user.uid, "referral", "redeemed"), { code, referrerUid, redeemedAt: now });
  batch.set(doc(firestore, "referralCodes", code, "redemptions", user.uid), { redeemerUid: user.uid, createdAt: now });
  await batch.commit();
}

function startReferralHandlers() {
  document.querySelector("#copyReferralButton")?.addEventListener("click", async () => {
    if (!referralCode) return;
    try {
      await navigator.clipboard.writeText(referralCode);
      publishToast("Đã sao chép mã giới thiệu.");
    } catch (error) {
      console.error("Could not copy referral code:", error);
      publishToast(`Mã giới thiệu của bạn: ${referralCode}`);
    }
  });
  document.querySelector("#redeemReferralForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const input = document.querySelector("#referralInput");
    const button = document.querySelector("#redeemReferralButton");
    button.disabled = true;
    try {
      await redeemReferral(input.value);
      input.value = "";
    } catch (error) {
      if (error.code === "referral-invalid") publishToast(error.message, "error");
      else reportClassroomError(error, "nhập mã giới thiệu");
    } finally {
      button.disabled = referralRedeemed;
    }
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
  const limits = window.HocTotApp.getPlanLimits({ email: user.email, plan: latestPlan });
  if (Number.isFinite(limits.classrooms)) {
    const ownedClassrooms = await getDocs(query(
      collection(firestore, "classes"),
      where("ownerUid", "==", user.uid),
      limit(limits.classrooms)
    ));
    if (ownedClassrooms.size >= limits.classrooms) {
      const error = new Error("Gói miễn phí cho phép tạo tối đa 5 lớp. Nâng cấp Pro hoặc Business để tạo lớp không giới hạn.");
      error.code = "class-limit-reached";
      throw error;
    }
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

  for (const subcollection of ["announcements", "questions"]) {
    const items = await getDocs(collection(firestore, "classes", classId, subcollection));
    for (let index = 0; index < items.docs.length; index += 400) {
      const batch = writeBatch(firestore);
      items.docs.slice(index, index + 400).forEach(item => batch.delete(item.ref));
      await batch.commit();
    }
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
  error.plan = latestPlan;
  error.mediaType = mediaType;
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
  const limits = window.HocTotApp.getPlanLimits({ email: user.email, plan: latestPlan });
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

  document.querySelector("#classAnnouncementForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!selectedClassroomId) return;
    const textInput = document.querySelector("#classAnnouncementText");
    const pinnedInput = document.querySelector("#classAnnouncementPinned");
    const button = document.querySelector("#classAnnouncementButton");
    button.disabled = true;
    try {
      await createClassAnnouncement(selectedClassroomId, textInput.value, pinnedInput.checked);
      textInput.value = "";
      pinnedInput.checked = false;
      publishToast("Đã đăng thông báo cho lớp.");
    } catch (error) {
      reportClassroomError(error, "đăng thông báo");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#classQuestionForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!selectedClassroomId) return;
    const textInput = document.querySelector("#classQuestionText");
    const button = document.querySelector("#classQuestionButton");
    button.disabled = true;
    try {
      await createClassQuestion(selectedClassroomId, textInput.value);
      textInput.value = "";
      publishToast("Đã gửi câu hỏi.");
    } catch (error) {
      reportClassroomError(error, "gửi câu hỏi");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#classQuestionList").addEventListener("submit", async event => {
    const form = event.target.closest("[data-answer-form]");
    if (!form || !selectedClassroomId) return;
    event.preventDefault();
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      await answerClassQuestion(selectedClassroomId, form.dataset.questionId, form.querySelector("input").value);
    } catch (error) {
      reportClassroomError(error, "trả lời câu hỏi");
    } finally {
      submit.disabled = false;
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
    const announcementId = button.dataset.announcementId;
    const questionId = button.dataset.questionId;
    if (action === "delete-announcement" && !window.confirm("Xóa thông báo này khỏi lớp?")) return;
    if (action === "delete-question" && !window.confirm("Xóa câu hỏi này khỏi lớp?")) return;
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
      } else if (action === "toggle-pin") {
        const announcement = classroomAnnouncements.get(announcementId);
        await updateDoc(doc(firestore, "classes", classId, "announcements", announcementId), { pinned: !(announcement && announcement.pinned) });
      } else if (action === "delete-announcement") {
        await deleteDoc(doc(firestore, "classes", classId, "announcements", announcementId));
      } else if (action === "delete-question") {
        await deleteDoc(doc(firestore, "classes", classId, "questions", questionId));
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
    await syncPublicProfile(uid);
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
window.addEventListener("hoctot:leaderboard-request", event => {
  loadLeaderboard(event.detail);
});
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

// ---------- Admin page and account records ----------
const ADMIN_EMAIL = "bill12122013@gmail.com";
const LOGIN_LOG_INTERVAL_MS = 30 * 60 * 1000;
const WEEKDAY_NAMES = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const PLAN_LABELS = { free: "Miễn phí", pro: "Pro", business: "Business" };
const PLAN_SOURCE_LABELS = { free: "Mặc định", claim: "Mua / cấp gói", gift: "Tài khoản quản trị (miễn phí)" };
let adminData = { accounts: [], logins: [], classes: [], planEvents: [] };
let adminLoading = false;

function isAdminAccount(user) {
  return Boolean(user && user.emailVerified && typeof user.email === "string"
    && user.email.trim().toLowerCase() === ADMIN_EMAIL);
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatFullTime(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return "—";
  const date = new Date(milliseconds);
  if (document.documentElement.lang === "en") {
    return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(date);
  }
  return `${WEEKDAY_NAMES[date.getDay()]}, ngày ${date.getDate()} tháng ${date.getMonth() + 1} năm ${date.getFullYear()}, lúc ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

async function syncAccountRecord(user, { plan, planExpiresAt, planSource, isLogin }) {
  if (!user || !user.email) return;
  const now = Date.now();
  const email = user.email;
  const name = (user.displayName || email.split("@")[0]).trim().slice(0, 80);
  const expires = Number.isSafeInteger(planExpiresAt) && planExpiresAt > 0 ? planExpiresAt : 0;
  const directoryRef = doc(firestore, "accountDirectory", user.uid);
  const snapshot = await getDoc(directoryRef);
  if (user !== latestUser) return;
  const logKey = `hoctot-login-logged:${user.uid}`;
  let logLogin = false;
  if (isLogin) {
    let lastLogged = 0;
    try {
      lastLogged = Number(window.localStorage.getItem(logKey)) || 0;
    } catch {
      lastLogged = 0;
    }
    logLogin = !snapshot.exists() || now - lastLogged > LOGIN_LOG_INTERVAL_MS;
  }
  const batch = writeBatch(firestore);
  let planChanged = false;
  let hasWrites = false;
  if (!snapshot.exists()) {
    batch.set(directoryRef, {
      uid: user.uid, email, name, firstLoginAt: now, lastLoginAt: now, loginCount: 1,
      plan, planExpiresAt: expires, planUpdatedAt: now, planSource
    });
    planChanged = plan !== "free";
    logLogin = true;
    hasWrites = true;
  } else {
    const data = snapshot.data();
    const update = {};
    if (data.name !== name) update.name = name;
    if (logLogin) {
      update.lastLoginAt = now;
      update.loginCount = (Number.isSafeInteger(data.loginCount) ? data.loginCount : 0) + 1;
    }
    if (data.plan !== plan || data.planSource !== planSource || data.planExpiresAt !== expires) {
      Object.assign(update, { plan, planSource, planExpiresAt: expires, planUpdatedAt: now });
      planChanged = data.plan !== plan;
    }
    if (Object.keys(update).length) {
      batch.update(directoryRef, update);
      hasWrites = true;
    }
  }
  if (logLogin) batch.set(doc(collection(firestore, "loginEvents")), { uid: user.uid, email, name, at: now });
  if (planChanged) {
    batch.set(doc(collection(firestore, "planEvents")), {
      uid: user.uid, email, plan, planExpiresAt: expires, planSource, at: now
    });
  }
  if (!hasWrites && !logLogin) return;
  await batch.commit();
  if (logLogin) {
    try {
      window.localStorage.setItem(logKey, String(now));
    } catch {
      // Storage can be unavailable; the next sign-in is simply logged again.
    }
  }
}

function recordAccount(user, details) {
  syncAccountRecord(user, details).catch(error => {
    console.error("Account record synchronization failed:", error);
  });
}

function setAdminStatus(message, isError = false) {
  const status = document.querySelector("#adminStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function fillAdminRows(tbodyId, rows, columns, filterKey) {
  const tbody = document.querySelector(`#${tbodyId}`);
  if (!tbody) return;
  tbody.replaceChildren();
  if (!rows.length) {
    const row = makeElement("tr");
    const cell = makeElement("td", "admin-empty", "Chưa có dữ liệu.");
    cell.colSpan = columns;
    row.append(cell);
    tbody.append(row);
    return;
  }
  rows.forEach(({ cells, search }) => {
    const row = makeElement("tr");
    row.dataset.search = search.toLowerCase();
    cells.forEach(value => {
      const cell = makeElement("td");
      if (value instanceof Node) cell.append(value);
      else cell.textContent = value;
      row.append(cell);
    });
    tbody.append(row);
  });
}

function planBadge(plan) {
  const safePlan = PLAN_LABELS[plan] ? plan : "free";
  return makeElement("span", `admin-badge ${safePlan}`, PLAN_LABELS[safePlan]);
}

function renderAdmin() {
  const { accounts, logins, classes, planEvents } = adminData;
  const byUid = new Map(accounts.map(account => [account.uid, account]));
  fillAdminRows("adminAccountRows", accounts
    .slice().sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0))
    .map(account => ({
      search: `${account.email} ${account.name}`,
      cells: [account.email, account.name || "—", formatFullTime(account.lastLoginAt), String(account.loginCount || 0), formatFullTime(account.firstLoginAt)]
    })), 5);
  fillAdminRows("adminLoginRows", logins.map(event => ({
    search: `${event.email} ${event.name}`,
    cells: [formatFullTime(event.at), event.email, event.name || "—"]
  })), 3);
  fillAdminRows("adminClassRows", classes
    .map(item => {
      const owner = byUid.get(item.ownerUid);
      return { item, email: owner ? owner.email : `UID ${item.ownerUid} (chưa có trong danh sách)` };
    })
    .sort((a, b) => a.email.localeCompare(b.email) || (b.item.createdAt || 0) - (a.item.createdAt || 0))
    .map(({ item, email }) => ({
      search: `${email} ${item.name}`,
      cells: [email, item.name, formatFullTime(item.createdAt), item.status === "active" ? "Đang hoạt động" : "Đang xóa"]
    })), 4);
  const filter = document.querySelector("#adminPlanFilter")?.value || "all";
  fillAdminRows("adminPlanRows", accounts
    .filter(account => filter === "all"
      || (filter === "paid" ? account.plan === "pro" || account.plan === "business" : account.plan === filter))
    .sort((a, b) => a.email.localeCompare(b.email))
    .map(account => ({
      search: `${account.email} ${account.name}`,
      cells: [account.email, planBadge(account.plan), account.planExpiresAt ? formatFullTime(account.planExpiresAt) : "Không giới hạn / không áp dụng", PLAN_SOURCE_LABELS[account.planSource] || "—", formatFullTime(account.planUpdatedAt)]
    })), 5);
  fillAdminRows("adminPlanEventRows", planEvents.map(event => ({
    search: event.email,
    cells: [formatFullTime(event.at), event.email, planBadge(event.plan), PLAN_SOURCE_LABELS[event.planSource] || "—"]
  })), 4);
  applyAdminFilter();
}

function applyAdminFilter() {
  const text = (document.querySelector("#adminSearch")?.value || "").trim().toLowerCase();
  document.querySelectorAll("#adminPage tbody tr[data-search]").forEach(row => {
    row.hidden = Boolean(text) && !row.dataset.search.includes(text);
  });
}

async function loadAdminData() {
  const user = latestUser;
  if (!isAdminAccount(user) || adminLoading) return;
  adminLoading = true;
  setAdminStatus("Đang tải dữ liệu...");
  try {
    const [accounts, logins, classes, planEvents] = await Promise.all([
      getDocs(query(collection(firestore, "accountDirectory"), limit(1000))),
      getDocs(query(collection(firestore, "loginEvents"), orderBy("at", "desc"), limit(300))),
      getDocs(query(collection(firestore, "classes"), limit(1000))),
      getDocs(query(collection(firestore, "planEvents"), orderBy("at", "desc"), limit(300)))
    ]);
    if (user !== latestUser) return;
    adminData = {
      accounts: accounts.docs.map(item => ({ uid: item.id, ...item.data() })),
      logins: logins.docs.map(item => item.data()),
      classes: classes.docs.map(item => ({ id: item.id, ...item.data() })),
      planEvents: planEvents.docs.map(item => item.data())
    };
    renderAdmin();
    setAdminStatus(`Đã tải ${adminData.accounts.length} tài khoản, ${adminData.classes.length} lớp học, ${adminData.logins.length} lượt đăng nhập gần nhất.`);
  } catch (error) {
    console.error("Admin data loading failed:", error);
    setAdminStatus(error.code === "permission-denied"
      ? "Firestore từ chối đọc dữ liệu quản trị. Hãy publish Firestore Rules mới và đăng nhập bằng tài khoản quản trị đã xác thực."
      : "Không thể tải dữ liệu quản trị. Kiểm tra kết nối rồi thử lại.", true);
  } finally {
    adminLoading = false;
  }
}

function resetAdmin() {
  const navButton = document.querySelector("#adminNavButton");
  if (navButton) navButton.hidden = true;
  adminData = { accounts: [], logins: [], classes: [], planEvents: [] };
  ["adminAccountRows", "adminLoginRows", "adminClassRows", "adminPlanRows", "adminPlanEventRows"].forEach(id => {
    document.querySelector(`#${id}`)?.replaceChildren();
  });
}

document.querySelector("#adminRefreshButton")?.addEventListener("click", loadAdminData);
document.querySelector("#adminSearch")?.addEventListener("input", applyAdminFilter);
document.querySelector("#adminPlanFilter")?.addEventListener("change", renderAdmin);
document.querySelectorAll("[data-admin-tab]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-admin-tab]").forEach(tab => {
      const active = tab === button;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-admin-panel]").forEach(panel => {
      panel.hidden = panel.dataset.adminPanel !== button.dataset.adminTab;
    });
  });
});
window.addEventListener("hoctot:navigate", event => {
  if (event.detail && event.detail.view === "admin") loadAdminData();
});

// ---------- Thư viện tài liệu ----------
let materialCache = [];
let materialLoading = false;
let materialSearchTerm = "";
let materialSubjectFilter = "all";

function materialStatus(message, isError = false) {
  const node = document.querySelector("#materialStatus");
  if (!node) return;
  node.textContent = message;
  node.dataset.error = String(isError);
}

function renderMaterials() {
  const list = document.querySelector("#materialList");
  const empty = document.querySelector("#materialEmpty");
  if (!list || !empty) return;
  const needle = materialSearchTerm.trim().toLocaleLowerCase("vi");
  const visible = materialCache.filter(item =>
    (materialSubjectFilter === "all" || item.subject === materialSubjectFilter)
    && (!needle || `${item.title} ${item.description || ""} ${item.subject} ${item.authorName}`.toLocaleLowerCase("vi").includes(needle))
  );
  list.replaceChildren();
  visible.forEach(item => {
    const card = document.createElement("article");
    card.className = "panel material-card";
    const heading = document.createElement("div");
    heading.className = "material-card-heading";
    const title = document.createElement("h3");
    title.textContent = item.title;
    const subject = document.createElement("span");
    subject.className = "material-subject";
    subject.textContent = item.subject;
    heading.append(title, subject);
    const description = document.createElement("p");
    description.className = "material-description";
    description.textContent = item.description || "Chưa có mô tả.";
    const meta = document.createElement("p");
    meta.className = "material-meta";
    const dateText = item.createdAt ? new Date(item.createdAt).toLocaleDateString(uiLocale()) : "Vừa đăng";
    meta.textContent = `${item.authorName || "Thành viên"} · Lớp ${item.grade || "Chưa rõ"} · ${dateText} · ${formatMaterialSize(item.fileSize || 0)}`;
    const actions = document.createElement("div");
    actions.className = "material-actions";
    if (item.downloadUrl) {
      const open = document.createElement("a");
      open.className = "button button-soft";
      open.href = item.downloadUrl;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      open.textContent = "Xem tài liệu";
      const download = document.createElement("a");
      download.className = "button button-soft";
      download.href = item.downloadUrl;
      download.download = item.fileName || "tai-lieu.pdf";
      download.textContent = "Tải xuống";
      actions.append(open, download);
    } else {
      const unavailable = document.createElement("span");
      unavailable.className = "material-meta";
      unavailable.textContent = "File hiện không khả dụng.";
      actions.append(unavailable);
    }
    if (latestUser && item.authorUid === latestUser.uid) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button material-delete";
      remove.textContent = "Xóa";
      remove.addEventListener("click", () => deleteMaterial(item));
      actions.append(remove);
    }
    card.append(heading, description, meta, actions);
    list.append(card);
  });
  empty.hidden = visible.length > 0;
  if (!visible.length) empty.textContent = materialCache.length ? "Không tìm thấy tài liệu phù hợp." : "Chưa có tài liệu nào. Hãy đăng tài liệu đầu tiên nhé!";
}

function formatMaterialSize(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function loadMaterials() {
  if (!latestUser || materialLoading) return;
  materialLoading = true;
  materialStatus("Đang tải thư viện...");
  try {
    const snapshot = await getDocs(query(collection(firestore, "studyMaterials"), where("visibility", "==", "public"), orderBy("createdAt", "desc"), limit(100)));
    materialCache = snapshot.docs.map(item => {
      const data = item.data();
      const safeUrl = typeof data.fileUrl === "string" && /^https:\/\/res\.cloudinary\.com\//.test(data.fileUrl) ? data.fileUrl : "";
      return { id: item.id, ...data, downloadUrl: safeUrl };
    });
    renderMaterials();
    materialStatus(`Đã tải ${materialCache.length} tài liệu.`);
  } catch (error) {
    console.error("Load study materials failed:", error);
    materialStatus(error.code === "permission-denied" ? "Firestore từ chối truy cập. Hãy triển khai Firestore Rules mới." : "Không tải được thư viện. Kiểm tra kết nối hoặc cấu hình Firebase.", true);
  } finally {
    materialLoading = false;
  }
}

async function submitMaterial(event) {
  event.preventDefault();
  if (!latestUser) return materialStatus("Bạn cần đăng nhập để đăng tài liệu.", true);
  const form = event.currentTarget;
  const title = form.elements.materialTitle.value.trim();
  const description = form.elements.materialDescription.value.trim();
  const subject = form.elements.materialSubject.value;
  const grade = form.elements.materialGrade.value;
  const file = form.elements.materialFile.files?.[0];
  if (!title || !subject || !grade || !file) return materialStatus("Hãy nhập đủ thông tin và chọn file PDF.", true);
  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) return materialStatus("Hiện tại chỉ hỗ trợ file PDF.", true);
  if (file.size <= 0 || file.size > STUDY_PDF_MAX_BYTES) return materialStatus("File phải lớn hơn 0 và không vượt quá 10 MB.", true);
  const submit = form.querySelector("button[type=submit]");
  submit.disabled = true;
  materialStatus("Bước 1/2: đang tải file lên Cloudinary...");
  let step = "upload";
  try {
    const materialDoc = doc(collection(firestore, "studyMaterials"));
    const baseName = file.name.replace(/\.pdf$/i, "").replace(/[^\p{L}\p{N}._-]/gu, "_").slice(-95) || "tai-lieu";
    const safeName = `${baseName}.pdf`;
    const uploaded = await uploadStudyPdf(file, {
      uid: latestUser.uid,
      onProgress: percent => materialStatus(`Bước 1/2: đang tải file lên Cloudinary: ${percent}%`)
    });
    step = "save";
    materialStatus("Bước 2/2: đang lưu thông tin tài liệu...");
    const profile = await getDoc(doc(firestore, "users", latestUser.uid));
    const profileData = profile.exists() ? profile.data() : {};
    const authorName = profileData.name || latestUser.displayName || latestUser.email?.split("@")[0] || "Thành viên";
    await setDoc(materialDoc, {
      title, description, subject, grade,
      fileName: safeName, fileSize: file.size, fileType: "application/pdf",
      fileUrl: uploaded.url, filePublicId: uploaded.publicId,
      authorUid: latestUser.uid, authorName,
      createdAt: Date.now(), visibility: "public"
    });
    form.reset();
    materialStatus("Đăng tài liệu thành công! Tài liệu đã công khai trong thư viện.");
    await loadMaterials();
  } catch (error) {
    console.error("Publish study material failed:", error);
    if (step === "upload") {
      materialStatus(`Không tải được PDF lên Cloudinary: ${error.message || error.code || "lỗi không rõ"}`, true);
    } else if (error.code === "permission-denied") {
      materialStatus("Cloudinary đã nhận file nhưng Firestore từ chối lưu thông tin (permission-denied). Hãy publish firestore.rules mới bằng: firebase deploy --only firestore:rules", true);
    } else {
      materialStatus(`Không lưu được thông tin tài liệu: ${error.code || error.message || "lỗi không rõ"}`, true);
    }
  } finally {
    submit.disabled = false;
  }
}

async function deleteMaterial(item) {
  if (!latestUser || item.authorUid !== latestUser.uid) return materialStatus("Bạn không có quyền xóa tài liệu này.", true);
  if (!window.confirm(`Xóa tài liệu “${item.title}”?`)) return;
  try {
    await deleteDoc(doc(firestore, "studyMaterials", item.id));
    materialCache = materialCache.filter(material => material.id !== item.id);
    renderMaterials();
    materialStatus("Đã xóa tài liệu.");
  } catch (error) {
    console.error("Delete study material failed:", error);
    materialStatus("Không thể xóa tài liệu. Kiểm tra quyền truy cập.", true);
  }
}

document.querySelector("#materialForm")?.addEventListener("submit", submitMaterial);
document.querySelector("#materialSearch")?.addEventListener("input", event => { materialSearchTerm = event.target.value; renderMaterials(); });
document.querySelector("#materialSubjectFilter")?.addEventListener("change", event => { materialSubjectFilter = event.target.value; renderMaterials(); });
window.addEventListener("hoctot:navigate", event => { if (event.detail?.view === "materials") loadMaterials(); });
window.addEventListener("hoctot:materials-refresh", () => loadMaterials());
document.querySelector("#materialRefreshButton")?.addEventListener("click", loadMaterials);

// ---------- Friend chat (text only) ----------
let chatUnsubscribe = null;
let chatFriendshipId = null;

function closeChatListener() {
  if (chatUnsubscribe) chatUnsubscribe();
  chatUnsubscribe = null;
  chatFriendshipId = null;
}

function resetChat() {
  closeChatListener();
  const modal = document.querySelector("#chatModal");
  if (modal && !modal.hidden) {
    modal.hidden = true;
    if (!document.querySelector(".modal-backdrop:not([hidden])")) document.body.classList.remove("modal-open");
  }
}

function formatChatTime(milliseconds) {
  const date = new Date(milliseconds);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} ${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

function renderChatMessages(messages, uid) {
  const list = document.querySelector("#chatMessages");
  const empty = document.querySelector("#chatEmpty");
  if (!list || !empty) return;
  const stickToBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60 || !list.childElementCount;
  list.replaceChildren();
  messages.forEach(message => {
    const item = makeElement("li", `chat-message ${message.senderUid === uid ? "mine" : "theirs"}`);
    item.append(makeElement("p", "", message.text), makeElement("small", "", formatChatTime(message.createdAt)));
    list.append(item);
  });
  empty.hidden = messages.length > 0;
  if (stickToBottom) list.scrollTop = list.scrollHeight;
}

function openChat(friendshipId, friendName) {
  const user = latestUser;
  const friendship = friendships.get(friendshipId);
  if (!user || !friendship || friendship.status !== "accepted") return;
  closeChatListener();
  chatFriendshipId = friendshipId;
  document.querySelector("#chatTitle").textContent = friendName || "Bạn học";
  document.querySelector("#chatMessages").replaceChildren();
  document.querySelector("#chatEmpty").hidden = true;
  window.HocTotApp.openModal("chatModal");
  chatUnsubscribe = onSnapshot(
    query(collection(firestore, "friendships", friendshipId, "messages"), orderBy("createdAt", "desc"), limit(100)),
    snapshot => {
      if (chatFriendshipId !== friendshipId) return;
      renderChatMessages(snapshot.docs.map(item => item.data()).reverse(), user.uid);
    },
    error => {
      console.error("Chat synchronization failed:", error);
      if (chatFriendshipId !== friendshipId) return;
      resetChat();
      publishToast(error.code === "permission-denied"
        ? "Firestore từ chối tin nhắn. Hãy publish Firestore Rules mới theo hướng dẫn trong README."
        : "Không thể tải tin nhắn. Kiểm tra kết nối rồi thử lại.", "error");
    }
  );
}

async function sendChatMessage(event) {
  event.preventDefault();
  const user = latestUser;
  const input = document.querySelector("#chatInput");
  const sendButton = document.querySelector("#chatSendButton");
  const text = input.value.trim();
  const friendship = chatFriendshipId ? friendships.get(chatFriendshipId) : null;
  if (!user || !text || !friendship || friendship.status !== "accepted") return;
  if (text.length > 1000) {
    publishToast("Tin nhắn tối đa 1000 ký tự.", "error");
    return;
  }
  sendButton.disabled = true;
  try {
    await setDoc(doc(collection(firestore, "friendships", chatFriendshipId, "messages")), {
      senderUid: user.uid,
      text,
      createdAt: Date.now()
    });
    input.value = "";
  } catch (error) {
    console.error("Sending chat message failed:", error);
    publishToast(error.code === "permission-denied"
      ? "Không gửi được tin nhắn. Kiểm tra đồng hồ thiết bị và Firestore Rules."
      : "Không thể gửi tin nhắn. Thử lại sau.", "error");
  } finally {
    sendButton.disabled = false;
    input.focus();
  }
}

document.querySelector("#chatForm")?.addEventListener("submit", sendChatMessage);
const chatModalElement = document.querySelector("#chatModal");
if (chatModalElement) {
  new MutationObserver(() => {
    if (chatModalElement.hidden) closeChatListener();
  }).observe(chatModalElement, { attributes: true, attributeFilter: ["hidden"] });
}

function failAuthState() {
  stopCloudSync();
  stopFriendSync();
  stopClassroomSync();
  stopPlanSync();
  resetAdmin();
  if (window.HocTotApp) window.HocTotApp.stop();
  appView.hidden = true;
  authView.hidden = false;
  authLoading.hidden = true;
  authFormPanel.hidden = false;
  showAuthError("Không thể tải dữ liệu tài khoản. Kiểm tra kết nối rồi tải lại trang.");
}

async function applyAuthState(user) {
  if (!window.HocTotApp) {
    appReady = false;
    return;
  }
  stopPlanSync();
  if (user) {
    const tokenResult = await user.getIdTokenResult();
    if (user !== latestUser) return;
    const claimedPlan = tokenResult.claims.plan === "business" || tokenResult.claims.plan === "pro"
      ? tokenResult.claims.plan
      : "free";
    const claimExpiry = tokenResult.claims.planExpiresAt;
    const planExpiresAt = Number.isSafeInteger(claimExpiry) && claimExpiry > 0 ? claimExpiry : null;
    let plan = claimedPlan !== "free" && planExpiresAt && planExpiresAt > Date.now()
      ? claimedPlan
      : "free";
    if (isGiftPlanAccount(user)) {
      try {
        const selectedPlanSnapshot = await getDoc(giftPlanRef(user.uid));
        if (user !== latestUser) return;
        if (selectedPlanSnapshot.exists()) {
          plan = selectedPlanSnapshot.data().plan;
          if (!isValidPlan(plan)) throw new Error("The stored gift-account plan is invalid.");
        } else {
          plan = "pro";
        }
        cacheGiftPlan(user.uid, plan);
      } catch (error) {
        console.error("Could not read the stored gift-account plan:", error);
        if (error.code === "unavailable" || error.code === "network-request-failed") {
          plan = cachedGiftPlan(user.uid) || "pro";
          publishToast("Không thể kiểm tra gói đã lưu khi ngoại tuyến; đang hiển thị lựa chọn gần nhất.", "error");
        } else {
          plan = cachedGiftPlan(user.uid) || "free";
          publishToast(error.code === "permission-denied"
            ? "Firestore từ chối đọc gói tài khoản. Hãy publish Firestore Rules mới; tạm thời dùng gói Miễn phí."
            : "Không đọc được gói đã lưu; tạm thời dùng gói Miễn phí.", "error");
        }
      }
    }
    if (user !== latestUser) return;
    latestPlan = plan;
    const account = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      plan: latestPlan
    };
    window.HocTotApp.start(account);
    updatePlanLimitHints();
    const adminNavButton = document.querySelector("#adminNavButton");
    if (adminNavButton) adminNavButton.hidden = !isAdminAccount(user);
    recordAccount(user, {
      plan,
      planExpiresAt: isGiftPlanAccount(user) ? 0 : planExpiresAt,
      planSource: isGiftPlanAccount(user) ? "gift" : (plan === "free" ? "free" : "claim"),
      isLogin: true
    });
    if (isGiftPlanAccount(user)) startGiftPlanSync(user.uid);
    startCloudSync(user.uid);
    startFriendSync(user.uid);
    startClassroomSync(user.uid);
    startReferralSync(user.uid);
    authView.hidden = true;
    appView.hidden = false;
    if (isGiftPlanAccount(user)) {
      if (planExpiryTimer) window.clearTimeout(planExpiryTimer);
      planExpiryTimer = null;
    } else if (claimedPlan !== "free" && planExpiresAt) {
      if (planExpiresAt <= Date.now()) {
        notifyPlanExpired(user.uid, claimedPlan, planExpiresAt);
      } else {
        schedulePlanExpiration(user, claimedPlan, planExpiresAt);
      }
    }
    return;
  }
  stopCloudSync();
  stopFriendSync();
  stopClassroomSync();
  stopReferralSync();
  resetAdmin();
  latestPlan = "free";
  window.HocTotApp.stop();
  appView.hidden = true;
  authView.hidden = false;
  authLoading.hidden = true;
  authFormPanel.hidden = false;
}

window.addEventListener("hoctot:app-ready", () => {
  appReady = true;
  applyAuthState(latestUser).catch(error => {
    console.error("Could not read the signed-in account plan:", error);
    failAuthState();
  });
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

window.addEventListener("hoctot:language-changed", () => {
  if (!latestUser) return;
  try {
    renderClassrooms();
    if (selectedClassroomId) renderClassroomDetail();
    renderAdmin();
    renderReferral();
  } catch (error) {
    console.error("Could not re-render after language change:", error);
  }
});

startFriendHandlers();
startPlanHandlers();
startClassroomHandlers();
startReferralHandlers();
authLoading.hidden = false;
authFormPanel.hidden = true;
setPersistence(auth, browserLocalPersistence)
  .then(() => onAuthStateChanged(auth, user => {
    latestUser = user;
    if (appReady) {
      applyAuthState(user).catch(error => {
        console.error("Could not read the signed-in account plan:", error);
        failAuthState();
      });
    }
  }))
  .catch(error => {
    console.error("Firebase session initialization failed:", error);
    authLoading.hidden = true;
    authFormPanel.hidden = false;
    showAuthError(errorMessage(error));
  });