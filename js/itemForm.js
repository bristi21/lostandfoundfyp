const form = document.getElementById("itemForm");
const API_BASE = window.LOSTIT_API_BASE || "";

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const userRaw = localStorage.getItem("user");
  if (!userRaw) {
    alert("Please login first.");
    window.location.href = "login.html";
    return;
  }

  const user = JSON.parse(userRaw);

  const payload = {
    type: window.ITEM_TYPE || "lost",
    title: document.getElementById("title").value.trim(),
    description: document.getElementById("description").value.trim(),
    location: document.getElementById("location").value.trim(),
    date_reported: document.getElementById("date_reported").value,
    image_url: document.getElementById("image_url").value.trim(),
    user_id: user.id
  };

  try {
    const res = await fetch(`${API_BASE}/api/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(data.message || "Failed to submit item");
      return;
    }

    alert("Item submitted successfully!");
    window.location.href = "dashboard.html";
  } catch (err) {
    console.error(err);
    alert("Backend not reachable. Is server running?");
  }
});
