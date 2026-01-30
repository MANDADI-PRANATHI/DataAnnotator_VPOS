/**
 * API client. Base URL from current page; Basic Auth from login.
 */

const AUTH_KEY = "vipos_auth";

function getBase() {
  if (typeof window === "undefined") return "";
  let p = window.location.pathname.replace(/\/$/, "");
  if (p === "" || p === "/") return "";
  return p;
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
  } catch {}
}

let on401 = () => {};
export function setOn401(cb) {
  on401 = typeof cb === "function" ? cb : () => {};
}

async function fetchWithAuth(path, options = {}) {
  const url = `${getBase()}/api${path}`;
  const headers = { ...options.headers };
  const auth = getAuth();
  if (auth) headers.Authorization = `Basic ${auth}`;
  const res = await fetch(url, { ...options, credentials: "include", headers });
  if (res.status === 401) {
    setAuth(null);
    on401();
  }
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

export async function getAnnotation(name) {
  const res = await fetchWithAuth(`/annotations/${encodeURIComponent(name)}`);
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
