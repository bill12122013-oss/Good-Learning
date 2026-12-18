import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  addDoc, collection, deleteDoc, doc, getDocs, getFirestore,
  limit, query, updateDoc, where
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import firebaseConfig from "./firebase-config.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const ADMIN_EMAIL = "bill12122013@gmail.com";
const $ = selector => document.querySelector(selector);
let signedInUser = null;
let isAdmin = false;
let loadGeneration = 0;

function safeHttps(value, optional = false) {
  const raw = String(value || "").trim();
  if (!raw && optional) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.href : "";
  } catch { return ""; }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showMessage(message) {
  const region = $("#toastRegion");
  if (!region) return;
  const item = document.createElement("div");
  item.className = "toast";
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 3500);
}

async function loadMarketplace() {
  const generation = ++loadGeneration;
  const grid = $("#affiliateProductGrid");
  const adSlot = $("#sponsoredAdSlot");
  if (!grid || !adSlot) return;
  grid.innerHTML = '<p class="market-empty">Đang tải sản phẩm...</p>';
  adSlot.hidden = true;
  try {
    const [productsSnapshot, adsSnapshot] = await Promise.all([
      getDocs(query(collection(db, "affiliate_products"), where("isActive", "==", true), limit(40))),
      getDocs(query(collection(db, "advertisements"), where("isActive", "==", true), limit(5)))
    ]);
    if (generation !== loadGeneration) return;
    const products = productsSnapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    const ads = adsSnapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    grid.innerHTML = products.length ? products.map(product => {
      const image = safeHttps(product.imageUrl, true);
      const url = safeHttps(product.affiliateUrl);
      return `<article class="affiliate-card">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy">` : '<div class="affiliate-card-placeholder" aria-hidden="true"></div>'}<div class="affiliate-card-body"><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description || product.category || "Sản phẩm hỗ trợ học tập")}</p>${product.priceLabel ? `<strong>${escapeHtml(product.priceLabel)}</strong>` : ""}${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer sponsored" data-affiliate-id="${escapeHtml(product.id)}">Xem sản phẩm</a>` : ""}</div></article>`;
    }).join("") : '<p class="market-empty">Chưa có sản phẩm nào. Hãy quay lại sau nhé!</p>';
    if (ads.length) {
      const ad = ads[0];
      const url = safeHttps(ad.targetUrl);
      const image = safeHttps(ad.imageUrl, true);
      adSlot.innerHTML = `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer sponsored">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(ad.title)}">` : ""}<span><small>QUẢNG CÁO / TÀI TRỢ</small><strong>${escapeHtml(ad.title)}</strong></span></a>`;
      adSlot.hidden = false;
    }
  } catch (error) {
    console.error("Marketplace load failed:", error);
    grid.innerHTML = '<p class="market-empty">Chưa tải được nội dung. Kiểm tra Firestore Rules và kết nối mạng.</p>';
  }
}

async function loadAdminLists() {
  if (!isAdmin) return;
  const adList = $("#adminAdList");
  const productList = $("#adminAffiliateList");
  if (!adList || !productList) return;
  try {
    const [ads, products, clicks] = await Promise.all([
      getDocs(query(collection(db, "advertisements"), limit(100))),
      getDocs(query(collection(db, "affiliate_products"), limit(100))),
      getDocs(query(collection(db, "affiliate_clicks"), limit(500)))
    ]);
    const renderRows = (snapshot, type) => snapshot.docs.map(item => {
      const data = item.data();
      const active = data.isActive === true;
      return `<div class="admin-monetization-item"><span><strong>${escapeHtml(type === "ad" ? data.title : data.name)}</strong> · ${active ? "Đang bật" : "Đã tắt"}</span><span><button class="button button-soft" type="button" data-toggle-type="${type}" data-id="${escapeHtml(item.id)}" data-active="${active}">${active ? "Tắt" : "Bật lại"}</button> <button class="button button-ghost" type="button" data-delete-type="${type}" data-id="${escapeHtml(item.id)}">Xóa</button></span></div>`;
    }).join("");
    adList.innerHTML = renderRows(ads, "ad") || '<p class="market-empty">Chưa có quảng cáo.</p>';
    productList.innerHTML = renderRows(products, "product") || '<p class="market-empty">Chưa có sản phẩm.</p>';
    const clickCounts = new Map();
    clicks.docs.forEach(item => {
      const productId = item.data().productId;
      clickCounts.set(productId, (clickCounts.get(productId) || 0) + 1);
    });
    const clickSummary = $("#adminAffiliateClickSummary");
    if (clickSummary) clickSummary.innerHTML = products.docs.map(item => {
      const name = item.data().name || "Sản phẩm không tên";
      return `<div class="admin-monetization-item"><span>${escapeHtml(name)}</span><strong>${clickCounts.get(item.id) || 0} lượt nhấn được ghi nhận</strong></div>`;
    }).join("") || '<p class="market-empty">Chưa có sản phẩm để thống kê.</p>';
  } catch (error) {
    console.error("Admin monetization load failed:", error);
    showMessage("Không tải được danh sách Ads/Affiliate. Kiểm tra Firestore Rules.");
  }
}

$("#adCreateForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin) return showMessage("Không có quyền quản trị.");
  const form = event.currentTarget;
  const data = new FormData(form);
  const title = String(data.get("title") || "").trim();
  const targetUrl = safeHttps(data.get("targetUrl"));
  const imageUrl = safeHttps(data.get("imageUrl"), true);
  if (!title || !targetUrl || (data.get("imageUrl") && !imageUrl)) return showMessage("Tiêu đề và các đường dẫn phải hợp lệ (HTTPS).");
  try {
    await addDoc(collection(db, "advertisements"), { title, targetUrl, imageUrl, isActive: true, createdAt: Date.now() });
    form.reset(); await loadAdminLists(); showMessage("Đã thêm quảng cáo.");
  } catch (error) { console.error(error); showMessage("Không thể thêm quảng cáo. Kiểm tra quyền Firestore."); }
});

$("#affiliateCreateForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin) return showMessage("Không có quyền quản trị.");
  const form = event.currentTarget;
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const affiliateUrl = safeHttps(data.get("affiliateUrl"));
  const imageUrl = safeHttps(data.get("imageUrl"), true);
  if (!name || !affiliateUrl || (data.get("imageUrl") && !imageUrl)) return showMessage("Tên sản phẩm và các đường dẫn phải hợp lệ (HTTPS).");
  try {
    await addDoc(collection(db, "affiliate_products"), {
      name, description: String(data.get("description") || "").trim(), imageUrl,
      priceLabel: String(data.get("priceLabel") || "").trim(), affiliateUrl,
      category: String(data.get("category") || "").trim(), isActive: true, createdAt: Date.now()
    });
    form.reset(); await loadAdminLists(); await loadMarketplace(); showMessage("Đã thêm sản phẩm Affiliate.");
  } catch (error) { console.error(error); showMessage("Không thể thêm sản phẩm. Kiểm tra quyền Firestore."); }
});

document.addEventListener("click", async event => {
  const affiliateLink = event.target.closest("[data-affiliate-id]");
  if (affiliateLink && signedInUser) {
    addDoc(collection(db, "affiliate_clicks"), {
      productId: affiliateLink.dataset.affiliateId,
      uid: signedInUser.uid,
      clickedAt: Date.now()
    }).catch(error => console.warn("Affiliate click logging failed:", error));
  }
  const toggle = event.target.closest("[data-toggle-type]");
  const remove = event.target.closest("[data-delete-type]");
  if (!isAdmin || (!toggle && !remove)) return;
  const button = toggle || remove;
  const collectionName = button.dataset.toggleType === "ad" || button.dataset.deleteType === "ad" ? "advertisements" : "affiliate_products";
  try {
    if (toggle) await updateDoc(doc(db, collectionName, button.dataset.id), { isActive: button.dataset.active !== "true" });
    else if (window.confirm("Xóa mục này khỏi Good Learning?")) await deleteDoc(doc(db, collectionName, button.dataset.id));
    await loadAdminLists(); await loadMarketplace();
  } catch (error) { console.error(error); showMessage("Không thể cập nhật. Kiểm tra Firestore Rules."); }
});

window.addEventListener("hoctot:navigate", event => {
  if (event.detail?.view === "marketplace") loadMarketplace();
  if (event.detail?.view === "admin") loadAdminLists();
});
onAuthStateChanged(auth, user => {
  signedInUser = user || null;
  isAdmin = Boolean(user && user.emailVerified && user.email?.trim().toLowerCase() === ADMIN_EMAIL);
  if (isAdmin) loadAdminLists();
});
