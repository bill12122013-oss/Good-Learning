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
  doc,
  getFirestore,
  onSnapshot,
  runTransaction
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
    authView.hidden = true;
    appView.hidden = false;
    return;
  }
  stopCloudSync();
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
