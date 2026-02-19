/**
 * API client. Base URL from current page; Basic Auth from login.
 */

const AUTH_KEY = "vipos_auth";

function getBase() {
  // Works for localhost AND deployed server
  return window.location.pathname.startsWith("/shri/vipos")
    ? "/shri/vipos"
    : "";
}


export function getAuth() {
  try {
    return sessionStorage.getItem(AUTH_KEY);
  } catch {
    return null;
  }
}

export function setAuth(encoded) {
  try {
    if (encoded) sessionStorage.setItem(AUTH_KEY, encoded);
    else sessionStorage.removeItem(AUTH_KEY);
  } catch { }
}

let on401 = () => { };
export function setOn401(cb) {
  on401 = typeof cb === "function" ? cb : () => { };
}

async function fetchWithAuth(path, options = {}) {
  const url = `${getBase()}/api${path}`;
  const headers = { ...options.headers };

  const auth = getAuth();
  if (auth) headers.Authorization = `Basic ${auth}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

  try {
    const res = await fetch(url, {
      ...options,
      credentials: "include",
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401) {
    setAuth(null);
    on401();
  }


  const contentType = res.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    // Normal JSON response
    return res;
  }

  // 🛡️ Error: We expected JSON but got something else (likely HTML due to 404/500)
  // We can't let the caller do res.json() because it will crash with "Unexpected token <"
  // So we throw here.
  if (!res.ok) {
    const text = await res.text();
    // If it's HTML, truncate it for the error message
    const msg = text.length > 100 ? text.substring(0, 100) + "..." : text;
    throw new Error(`Server returned error (${res.status}): ${msg}`);
  }

  // If status IS ok but not JSON... (edge case, maybe blob download?)
  // Let it pass if the caller handles it (e.g. fetchFileBlob)
  // But checkAuth uses this. checkAuth expects res.ok.
  return res;
}

/** Call on app load: if server returns 401, on401() will show login. */
export async function checkAuth() {
  const res = await fetchWithAuth("/annotations");
  return res;
}

/* export async function uploadImage(file) {
  const form = new FormData();
  form.append("image", file);
  const res = await fetchWithAuth("/upload", { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Upload failed");
  }
  return res.json();
} */

export async function saveAnnotation(annotation, maskBlob) {
  const form = new FormData();
  form.append("annotation", JSON.stringify(annotation));
  if (maskBlob) form.append("mask", maskBlob, "mask.png");
  const res = await fetchWithAuth("/annotations", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Save failed");
  }
  return res.json();
}

export async function listAnnotations() {
  const res = await fetchWithAuth("/annotations");
  if (!res.ok) throw new Error("Failed to list annotations");
  return res.json();
}

export async function listFolders(parent = "") {
  const q = parent ? `?parent=${encodeURIComponent(parent)}` : "";
  const res = await fetchWithAuth(`/folders${q}`);
  if (!res.ok) throw new Error("Failed to list folders");
  return res.json();
}

export async function createFolder(parent, name) {
  const res = await fetchWithAuth("/folders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ parent, name }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Failed to create folder");
  }
  return res.json();
}

export async function listFolderImages(folderPath) {
  if (!folderPath) return { images: [] }; // 🛡️ Safety guard
  const encoded = encodeURIComponent(folderPath);
  const res = await fetchWithAuth(`/folders/${encoded}/images`);
  if (!res.ok) {
    // Folder has no images (or doesn't exist)
    return { images: [] };
  }
  return res.json();
}

export async function listFolderAnnotations(folderPath) {
  if (!folderPath) return { annotations: [] }; // 🛡️ Safety guard
  const encoded = encodeURIComponent(folderPath);
  const res = await fetchWithAuth(`/folders/${encoded}/annotations`);
  if (!res.ok) throw new Error("Failed to list annotations");
  return res.json();
}

export async function getAnnotation(name) {
  const res = await fetchWithAuth(`/annotations/${encodeURIComponent(name)}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error("Annotation not found");
    throw new Error("Failed to load annotation");
  }
  return res.json();
}

export async function getServerAnnotation(jsonPath) {
  const q = `?path=${encodeURIComponent(jsonPath)}`;
  const res = await fetchWithAuth(`/annotations/server/one${q}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error("Annotation not found");
    throw new Error("Failed to load annotation");
  }
  return res.json();
}

export function fileUrl(relativePath) {
  return `${getBase()}/api/files?path=${encodeURIComponent(relativePath)}`;
}

export async function fetchFileBlob(relativePath) {
  const res = await fetchWithAuth(
    `/files?path=${encodeURIComponent(relativePath)}`
  );
  if (!res.ok) throw new Error("Failed to load file");
  return res.blob();
}

export function isLoggedIn() {
  return !!getAuth();
}

export async function login(username, password) {
  const url = `${getBase()}/api/login`; // ✅ correct base + api
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    throw new Error("Invalid username or password");
  }

  return res.json();
}

export async function saveAnnotationCombined(formData) {
  const res = await fetchWithAuth("/annotations", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Save failed");
  }

  return res.json();
}

export async function uploadImageToFolder(file, targetFolder) {
  const form = new FormData();

  // ✅ FIELD FIRST (CRITICAL)
  if (targetFolder) form.append("targetFolder", targetFolder);

  // ✅ FILE SECOND
  form.append("image", file);

  const res = await fetchWithAuth("/upload", {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Upload failed");
  }

  return res.json();
}

export async function saveServerAnnotationCreate({
  img_path,
  spots,
  maskBlob,
}) {
  const form = new FormData();
  form.append("img_path", img_path);
  form.append("spots", JSON.stringify(spots || []));
  form.append("mask", maskBlob, "mask.png");
  const res = await fetchWithAuth("/annotations/server", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Save failed");
  }
  return res.json();
}

export async function saveServerAnnotationEdit({
  img_path,
  json_path,
  mask_path,
  spots,
  maskBlob,
}) {
  const form = new FormData();
  form.append("img_path", img_path);
  form.append("json_path", json_path);
  form.append("mask_path", mask_path);
  form.append("spots", JSON.stringify(spots || []));
  form.append("mask", maskBlob, "mask.png");
  const res = await fetchWithAuth("/annotations/server", {
    method: "PUT",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Save failed");
  }
  return res.json();
}
