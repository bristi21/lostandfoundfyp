const form = document.getElementById("loginForm");
const msg = document.getElementById("msg");
const API_BASE = window.LOSTIT_API_BASE || "";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.textContent = "Signing in...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    msg.textContent = "Email and password are required.";
    return;
  }

  if (!isValidEmail(email)) {
    msg.textContent = "Enter a valid email address.";
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      msg.textContent = data.message || "Login failed.";
      return;
    }

    // Your backend returns user info (no token currently)
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    msg.textContent = "Login successful! Redirecting...";
    setTimeout(() => {
      window.location.href = "dashboard.html";
    }, 600);

  } catch (err) {
    console.error(err);
    msg.textContent = "Server not reachable. Is backend running?";
  }
});
