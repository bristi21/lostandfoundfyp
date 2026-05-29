const form = document.getElementById("foundForm");
const msg = document.getElementById("msg");
const API_BASE = window.LOSTIT_API_BASE || "";

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.textContent = "Submitting...";

  const session = window.readStoredSession ? window.readStoredSession() : null;
  const user = session?.user || null;
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  const payload = new FormData();
  const imageFile = document.getElementById("image_file").files[0];

  payload.append("type", "found");
  payload.append("title", document.getElementById("title").value.trim());
  payload.append("description", document.getElementById("description").value.trim());
  payload.append(
    "location",
    document.getElementById("location").value.trim()
      || [document.getElementById("city").value.trim(), document.getElementById("country").value.trim()].filter(Boolean).join(", ")
  );
  payload.append("date_reported", document.getElementById("date_reported").value || "");
  payload.append("time_reported", document.getElementById("time_reported").value || "");
  payload.append("user_id", String(user.id));

  if (imageFile) {
    payload.append("image_file", imageFile);
  }

  try {
    const res = await fetch(`${API_BASE}/api/items`, {
      method: "POST",
      body: payload,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      msg.textContent = data.message || "Failed";
      alert(data.message || "Failed");
      return;
    }

    msg.textContent = "Item submitted successfully!";
    localStorage.setItem("lostit:showSubmittedReportNotification", String(Date.now()));
    alert("Item submitted successfully!");
    window.location.href = "dashboard.html";
  } catch (err) {
    console.error(err);
    msg.textContent = "Server not reachable. Is backend running?";
    alert("Server not reachable. Is backend running?");
  }
});
