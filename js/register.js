const form = document.getElementById("registerForm");
const msg = document.getElementById("msg");
const API_BASE = window.LOSTIT_API_BASE || "";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.textContent = "Registering...";

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!name || !email || !password) {
    msg.textContent = "All fields are required.";
    return;
  }

  if (!isValidEmail(email)) {
    msg.textContent = "Enter a valid email address.";
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      msg.textContent = data.message || "Registration failed.";
      return;
    }

    msg.textContent = "Registered successfully! Redirecting to login...";
    setTimeout(() => {
      window.location.href = "login.html";
    }, 900);

  } catch (err) {
    console.error(err);
    msg.textContent = "Server not reachable. Is backend running?";
  }
});
