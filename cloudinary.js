const CLOUD_NAME = "eamfctnn";
const UPLOAD_PRESET = "learning_apps_posts";

function createUploadError(message) {
  const error = new Error(message);
  error.code = "cloudinary/upload-failed";
  return error;
}

export function uploadPostMedia(file, { classId, postId, authorUid, onProgress }) {
  const isImage = /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  const isVideo = /^video\/(mp4|webm|quicktime)$/.test(file.type);

  if (!isImage && !isVideo) {
    return Promise.reject(createUploadError("Chỉ hỗ trợ ảnh (JPEG, PNG, WEBP, GIF) hoặc video (MP4, WEBM, MOV)."));
  }
  if (isImage && file.size > 10 * 1024 * 1024) {
    return Promise.reject(createUploadError("Dung lượng ảnh không được vượt quá 10 MB."));
  }
  if (isVideo && file.size > 50 * 1024 * 1024) {
    return Promise.reject(createUploadError("Dung lượng video không được vượt quá 50 MB."));
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);
  formData.append("folder", `classes/${classId}/posts/${postId}/${authorUid}`);

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`);
    request.upload.addEventListener("progress", event => {
      if (event.lengthComputable && typeof onProgress === "function") {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    request.addEventListener("error", () => {
      reject(createUploadError("Không thể kết nối Cloudinary. Kiểm tra mạng rồi thử lại."));
    });
    request.addEventListener("load", () => {
      let data;
      try {
        data = JSON.parse(request.responseText);
      } catch {
        reject(createUploadError("Cloudinary trả về phản hồi không hợp lệ."));
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        reject(createUploadError(data.error?.message || "Tải tệp lên Cloudinary thất bại."));
        return;
      }
      if (!data.secure_url || !["image", "video"].includes(data.resource_type)) {
        reject(createUploadError("Cloudinary không trả về thông tin media hợp lệ."));
        return;
      }
      resolve({
        url: data.secure_url,
        publicId: data.public_id,
        resourceType: data.resource_type
      });
    });
    request.send(formData);
  });
}

// Dùng chung cho ghi chú và thư viện tài liệu (unsigned preset, không cần Firebase Storage).
function uploadToCloudinary(file, { folder, onProgress, accept }) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);
  formData.append("folder", folder);
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`);
    request.upload.addEventListener("progress", event => {
      if (event.lengthComputable && typeof onProgress === "function") onProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.addEventListener("error", () => reject(createUploadError("Không thể kết nối Cloudinary. Kiểm tra mạng rồi thử lại.")));
    request.addEventListener("load", () => {
      let data;
      try { data = JSON.parse(request.responseText); } catch { reject(createUploadError("Cloudinary trả về phản hồi không hợp lệ.")); return; }
      if (request.status < 200 || request.status >= 300) { reject(createUploadError(data.error?.message || "Tải tệp lên Cloudinary thất bại.")); return; }
      if (!data.secure_url || !accept(data)) { reject(createUploadError("Cloudinary không trả về tệp hợp lệ.")); return; }
      resolve({ url: data.secure_url, publicId: data.public_id, resourceType: data.resource_type, bytes: data.bytes });
    });
    request.send(formData);
  });
}

export function uploadNoteImage(file, { uid, onProgress }) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    return Promise.reject(createUploadError("Chỉ hỗ trợ ảnh JPEG, PNG, WEBP hoặc GIF."));
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(createUploadError("Dung lượng ảnh không được vượt quá 10 MB."));
  }
  return uploadToCloudinary(file, { folder: `notes/${uid}`, onProgress, accept: data => data.resource_type === "image" });
}

export const STUDY_PDF_MAX_BYTES = 10 * 1024 * 1024;

export function uploadStudyPdf(file, { uid, onProgress }) {
  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
    return Promise.reject(createUploadError("Hiện tại chỉ hỗ trợ file PDF."));
  }
  if (file.size <= 0 || file.size > STUDY_PDF_MAX_BYTES) {
    return Promise.reject(createUploadError("File phải lớn hơn 0 và không vượt quá 10 MB."));
  }
  return uploadToCloudinary(file, {
    folder: `studyMaterials/${uid}`,
    onProgress,
    accept: data => data.resource_type === "image" && data.format === "pdf" && /\.pdf$/i.test(data.secure_url)
  });
}
