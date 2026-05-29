const API = window.LOSTIT_API_BASE || "";

const session = window.readStoredSession ? window.readStoredSession() : null;
const token = session?.token || null;
const user = session?.user || null;

if (!token || !user) {
  window.location.href = "login.html";
}

if (user.role !== "admin") {
  window.location.href = "dashboard.html";
}

const adminInfoEl = document.getElementById("adminInfo");
const adminAvatarEl = document.getElementById("adminAvatar");
const adminStatus = document.getElementById("adminStatus");
const adminItems = document.getElementById("adminItems");

adminInfoEl.textContent = `${user.name} (${user.email})`;
adminAvatarEl.textContent = (user.name || "A").trim().charAt(0).toUpperCase();

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  };
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(value) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return escapeHtml(
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    })
  );
}

async function loadItems() {
  adminStatus.textContent = "Loading items...";
  adminItems.innerHTML = "";

  const res = await fetch(`${API}/api/admin/items`, { headers: authHeaders() });
  const data = await res.json().catch(() => []);

  if (!res.ok) {
    adminStatus.textContent = data.message || "Failed to load items";
    return;
  }

  adminStatus.textContent = `${data.length} total item(s) under review`;

  data.forEach((item) => {
    const card = document.createElement("article");
    card.className = "admin-item-card";

    const typeClass = item.type === "lost" ? "badge-lost" : "badge-found";
    const statusText = (item.status || "open").toUpperCase();
    const description = escapeHtml(item.description || "No extra details provided.");
    const imageMarkup = item.image_url
      ? `<img class="admin-item-image" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title || "item")}" />`
      : "";

    card.innerHTML = `
      <div class="admin-item-main">
        <div class="admin-item-header">
          <div class="admin-item-badges">
            <span class="badge ${typeClass}">${escapeHtml(item.type || "").toUpperCase()}</span>
            <span class="badge badge-status">${statusText}</span>
          </div>
          <div class="admin-item-date">${formatDate(item.date_reported)}</div>
        </div>

        <h3 class="admin-item-title">${escapeHtml(item.title || "Untitled item")}</h3>

        <div class="admin-item-meta-grid">
          <div><span class="admin-item-label">Location</span><span>${escapeHtml(item.location || "-")}</span></div>
          <div><span class="admin-item-label">Reporter</span><span>${escapeHtml(item.reporter_name || "-")}</span></div>
          <div><span class="admin-item-label">Email</span><span>${escapeHtml(item.reporter_email || "-")}</span></div>
          <div><span class="admin-item-label">Item ID</span><span>#${escapeHtml(item.id)}</span></div>
        </div>

        ${imageMarkup}

        <p class="admin-item-description">${description}</p>

        <div id="claims-${item.id}" class="admin-claims"></div>
      </div>

      <aside class="admin-item-actions">
        <button class="btn admin-action-btn" data-action="claims" data-id="${item.id}">View Claims</button>
        <button class="btn admin-action-btn" data-action="open" data-id="${item.id}">Mark Open</button>
        <button class="btn admin-action-btn" data-action="resolved" data-id="${item.id}">Mark Resolved</button>
        <button class="btn btn-danger admin-action-btn" data-action="delete" data-id="${item.id}">Delete Item</button>
      </aside>
    `;

    adminItems.appendChild(card);
  });
}

async function updateStatus(itemId, status) {
  const res = await fetch(`${API}/api/admin/items/${itemId}/status`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ status })
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    alert(data.message || "Failed to update status");
    return;
  }

  await loadItems();
}

async function deleteItem(itemId) {
  if (!confirm("Delete this item?")) return;

  const res = await fetch(`${API}/api/admin/items/${itemId}`, {
    method: "DELETE",
    headers: authHeaders()
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    alert(data.message || "Failed to delete");
    return;
  }

  await loadItems();
}

async function viewClaims(itemId) {
  const box = document.getElementById(`claims-${itemId}`);
  box.innerHTML = `<div class="admin-claims-loading">Loading claims...</div>`;

  const res = await fetch(`${API}/api/admin/items/${itemId}/claims`, {
    headers: authHeaders()
  });
  const data = await res.json().catch(() => []);

  if (!res.ok) {
    box.innerHTML = `<div class="admin-claims-error">${escapeHtml(data.message || "Failed to load claims")}</div>`;
    return;
  }

  if (data.length === 0) {
    box.innerHTML = `<div class="admin-claims-empty">No claims for this item.</div>`;
    return;
  }

  box.innerHTML = `
    <div class="admin-claims-title">Claims (${data.length})</div>
    <div class="admin-claim-list">
      ${data.map((claim) => `
        <div class="admin-claim-row">
          <div class="admin-claim-name">${escapeHtml(claim.claimant_name || "Unknown")}</div>
          <div class="admin-claim-email">${escapeHtml(claim.claimant_email || "-")}</div>
          <div class="admin-claim-message">${escapeHtml(claim.message || "No message")}</div>
          <div class="admin-claim-date">${escapeHtml(claim.created_at || "")}</div>
        </div>
      `).join("")}
    </div>
  `;
}

document.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;

  if (action === "resolved") return updateStatus(id, "resolved");
  if (action === "open") return updateStatus(id, "open");
  if (action === "delete") return deleteItem(id);
  if (action === "claims") return viewClaims(id);
});

loadItems();
