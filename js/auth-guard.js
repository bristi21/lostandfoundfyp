function readStoredSession() {
  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  const token = localStorage.getItem("token");

  if (!token || !user || !user.id) {
    return null;
  }

  return { token, user };
}

function clearStoredSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

function requireAuth(options = {}) {
  const { adminOnly = false, redirectTo = "login.html" } = options;
  const session = readStoredSession();

  if (!session) {
    clearStoredSession();
    window.location.replace(redirectTo);
    return null;
  }

  if (adminOnly && session.user.role !== "admin") {
    clearStoredSession();
    window.location.replace("login.html");
    return null;
  }

  return session;
}

window.readStoredSession = readStoredSession;
window.clearStoredSession = clearStoredSession;
window.requireAuth = requireAuth;
