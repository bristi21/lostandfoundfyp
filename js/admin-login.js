const form = document.getElementById("adminLoginForm");
const msg = document.getElementById("msg");
const API_BASE = window.LOSTIT_API_BASE || "";

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.textContent = "Signing in...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(data.message || "Login failed");
      msg.textContent = "";
      return;
    }

    // IMPORTANT: allow only admins
    if (!data.user || data.user.role !== "admin") {
      alert("This account is not an admin.");
      msg.textContent = "";
      return;
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    alert("Admin login successful!");
    window.location.href = "admin.html";
  } catch (err) {
    console.error(err);
    alert("Server not reachable. Is backend running?");
    msg.textContent = "";
  }
});
