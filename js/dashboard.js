const API_BASE = window.LOSTIT_API_BASE || "";

const statusEl = document.getElementById("status");
const itemsListEl = document.getElementById("itemsList");
const searchInput = document.getElementById("searchInput");
const profileAvatarEl = document.getElementById("profileAvatar");
const profileNameEl = document.getElementById("profileName");
const profileEmailEl = document.getElementById("profileEmail");
const visibleCountEl = document.getElementById("visibleCount");
const openCountEl = document.getElementById("openCount");
const profileShortEl = document.getElementById("profileShort");
const notificationBtn = document.getElementById("notificationBtn");
const notificationBadge = document.getElementById("notificationBadge");
const notificationPanel = document.getElementById("notificationPanel");
const notificationList = document.getElementById("notificationList");
const notificationClearBtn = document.getElementById("notificationClearBtn");

const btnAll = document.getElementById("filterAll");
const btnLost = document.getElementById("filterLost");
const btnFound = document.getElementById("filterFound");
const logoutBtn = document.getElementById("logoutBtn");

const session = window.readStoredSession ? window.readStoredSession() : null;
const user = session?.user || null;

if (!user) {
  window.location.href = "login.html";
} else {
  profileNameEl.textContent = user.name || "User";
  profileEmailEl.textContent = user.email || "";
  profileAvatarEl.textContent = (user.name || "U").trim().charAt(0).toUpperCase();
  profileShortEl.textContent = user.name || "User";
}

let currentType = "all";
let searchTerm = "";
let allItems = [];
let highlightedItemId = null;
let notificationLastReadAt = 0;
let notificationsReady = false;

const notificationStorageKey = user?.id
  ? `lostit:notifications:lastRead:${user.id}`
  : "lostit:notifications:lastRead";

function setActiveChip(type) {
  [btnAll, btnLost, btnFound].forEach((b) => b.classList.remove("active"));
  if (type === "all") btnAll.classList.add("active");
  if (type === "lost") btnLost.classList.add("active");
  if (type === "found") btnFound.classList.add("active");
}

function escapeHtml(str = "") {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDisplayDate(value) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(String(value));
  return escapeHtml(
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    })
  );
}

function formatDisplayTime(item) {
  if (item.time_reported) {
    const [hours = "00", minutes = "00"] = String(item.time_reported).split(":");
    const time = new Date();
    time.setHours(Number(hours), Number(minutes), 0, 0);
    return escapeHtml(
      time.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
      })
    );
  }

  if (item.created_at) {
    const createdAt = new Date(item.created_at);
    if (!Number.isNaN(createdAt.getTime())) {
      return escapeHtml(
        createdAt.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit"
        })
      );
    }
  }

  return "No time";
}

function getItemTime(item) {
  const createdAt = new Date(item.created_at || item.date_reported || 0).getTime();
  return Number.isNaN(createdAt) ? 0 : createdAt;
}

function formatRelativeTime(value) {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "just now";

  const diff = Math.max(0, Date.now() - time);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function initializeNotifications(items) {
  if (notificationsReady) return;

  const storedValue = Number(localStorage.getItem(notificationStorageKey) || 0);
  const submittedReportAt = Number(localStorage.getItem("lostit:showSubmittedReportNotification") || 0);

  if (storedValue) {
    notificationLastReadAt = storedValue;
  } else if (submittedReportAt) {
    notificationLastReadAt = submittedReportAt - 300000;
  } else {
    notificationLastReadAt = Math.max(0, ...items.map(getItemTime));
    localStorage.setItem(notificationStorageKey, String(notificationLastReadAt));
  }

  if (submittedReportAt) {
    localStorage.removeItem("lostit:showSubmittedReportNotification");
  }

  notificationsReady = true;
}

function getUnreadNotifications() {
  return allItems
    .filter((item) => getItemTime(item) > notificationLastReadAt)
    .sort((a, b) => getItemTime(b) - getItemTime(a));
}

function renderNotifications() {
  if (!notificationBtn || !notificationBadge || !notificationList) return;

  const unreadItems = getUnreadNotifications();
  const unreadCount = unreadItems.length;

  notificationBadge.hidden = unreadCount === 0;
  notificationBadge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);

  if (unreadCount === 0) {
    notificationList.innerHTML = `<div class="notification-empty">No new lost or found reports yet.</div>`;
    return;
  }

  notificationList.innerHTML = unreadItems.slice(0, 8).map((item) => {
    const type = item.type === "lost" ? "Lost" : "Found";
    const title = escapeHtml(item.title || "Untitled item");
    const location = escapeHtml(item.location || "Unknown location");
    const when = escapeHtml(formatRelativeTime(item.created_at || item.date_reported));

    return `
      <button class="notification-item" type="button" onclick='openNotificationItem(${JSON.stringify(item.id)})'>
        <span class="notification-item-title">${type} report: ${title}</span>
        <span class="notification-item-meta">${location} &bull; ${when}</span>
      </button>
    `;
  }).join("");
}

function markNotificationsRead() {
  notificationLastReadAt = Math.max(Date.now(), ...allItems.map(getItemTime));
  localStorage.setItem(notificationStorageKey, String(notificationLastReadAt));
  renderNotifications();
}

function setNotificationPanelOpen(isOpen) {
  if (!notificationBtn || !notificationPanel) return;
  notificationBtn.classList.toggle("is-open", isOpen);
  notificationBtn.setAttribute("aria-expanded", String(isOpen));
  notificationPanel.hidden = !isOpen;
}

function syncFilterUI() {
  searchInput.value = searchTerm;
  setActiveChip(currentType);
}

function flashMatchedItem(itemId) {
  const target = document.querySelector(`[data-item-id="${itemId}"]`);
  if (!target) return;

  target.classList.remove("matched-focus");
  target.scrollIntoView({ behavior: "smooth", block: "center" });

  window.setTimeout(() => {
    target.classList.add("matched-focus");
  }, 120);

  window.setTimeout(() => {
    target.classList.remove("matched-focus");
  }, 2600);
}

function renderItems(items) {
  const openCount = items.filter((item) => (item.status || "open") === "open").length;
  visibleCountEl.textContent = String(items.length);
  openCountEl.textContent = String(openCount);

  if (!items || items.length === 0) {
    itemsListEl.innerHTML = "";
    statusEl.textContent = searchTerm
      ? "No items match your search."
      : "No items yet. Add a Lost or Found report.";
    return;
  }

  statusEl.textContent = `Showing ${items.length} item(s).`;

  itemsListEl.innerHTML = items.map((item) => {
    const title = escapeHtml(item.title || "");
    const location = escapeHtml(item.location || "Unknown");
    const desc = escapeHtml(item.description || "");
    const type = escapeHtml(item.type || "");
    const status = escapeHtml(item.status || "open");
    const canClaim = (item.status || "open") === "open";
    const reporterName = escapeHtml(item.reporter_name || "Unknown user");
    const date = formatDisplayDate(item.date_reported);
    const time = formatDisplayTime(item);
    const img = item.image_url ? `<img class="item-img" src="${escapeHtml(item.image_url)}" alt="item" />` : "";
    const postLabel = type === "lost" ? "lost an item" : "found an item";
    const avatarText = reporterName.charAt(0).toUpperCase() || (type === "lost" ? "L" : "F");

    return `
      <article class="item-card post-card" data-item-id="${escapeHtml(item.id)}">
        <div class="post-header">
          <div class="post-author">
            <div class="post-avatar">${avatarText}</div>
            <div>
              <div class="post-author-name">${reporterName}</div>
              <div class="post-meta-line">
                <span>${postLabel}</span>
                <span class="post-dot">&bull;</span>
                <span>${date}</span>
                <span class="post-dot">&bull;</span>
                <span>${time}</span>
              </div>
            </div>
          </div>
          <div class="post-statuses">
            <span class="badge ${type}">${type.toUpperCase()}</span>
            <span class="badge status ${status}" data-status="${status}">${status.toUpperCase()}</span>
          </div>
        </div>

        <h3 class="item-title">${title}</h3>
        <div class="post-detail-row">
          <span class="post-detail-label">Location</span>
          <span class="post-detail-value">${location}</span>
        </div>

        <div class="post-divider"></div>

        ${img}

        ${desc ? `<p class="item-desc">${desc}</p>` : ""}

        <div class="item-actions post-actions">
          <button class="btn-secondary" onclick='viewMatches(${JSON.stringify(item.id)})'>AI Matches</button>
          <button class="btn-primary" onclick='claimItem(${JSON.stringify(item.id)})' ${canClaim ? "" : "disabled"}>${canClaim ? "Claim" : "Unavailable"}</button>
        </div>

        <div id="matches-${item.id}" class="matches"></div>
      </article>
    `;
  }).join("");
}

function applyFilters() {
  let filteredItems = [...allItems];

  if (currentType !== "all") {
    filteredItems = filteredItems.filter((item) => item.type === currentType);
  }

  if (searchTerm) {
    filteredItems = filteredItems.filter((item) => {
      const haystack = [
        item.title,
        item.description,
        item.location,
        item.type,
        item.status
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(searchTerm);
    });
  }

  renderItems(filteredItems);

  if (highlightedItemId) {
    const itemId = highlightedItemId;
    highlightedItemId = null;
    window.requestAnimationFrame(() => flashMatchedItem(itemId));
  }
}

async function loadItems(silent = false) {
  try {
    if (!silent) {
      statusEl.textContent = "Loading items...";
      itemsListEl.innerHTML = "";
      visibleCountEl.textContent = "...";
      openCountEl.textContent = "...";
    }

    const res = await fetch(`${API_BASE}/api/items`);
    const data = await res.json().catch(() => []);

    if (!res.ok) {
      if (!silent) statusEl.textContent = "Failed to load items.";
      return;
    }

    allItems = Array.isArray(data) ? data : [];
    initializeNotifications(allItems);
    applyFilters();
    renderNotifications();
  } catch (err) {
    console.error(err);
    if (!silent) statusEl.textContent = "Server not reachable. Is backend running?";
  }
}

btnAll.addEventListener("click", () => {
  currentType = "all";
  setActiveChip("all");
  applyFilters();
});

btnLost.addEventListener("click", () => {
  currentType = "lost";
  setActiveChip("lost");
  applyFilters();
});

btnFound.addEventListener("click", () => {
  currentType = "found";
  setActiveChip("found");
  applyFilters();
});

searchInput.addEventListener("input", (e) => {
  searchTerm = e.target.value.trim().toLowerCase();
  applyFilters();
});

logoutBtn.addEventListener("click", () => {
  if (window.clearStoredSession) {
    window.clearStoredSession();
  } else {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
  alert("Logged out");
  window.location.href = "login.html";
});

if (notificationBtn) {
  notificationBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    setNotificationPanelOpen(notificationPanel.hidden);
  });
}

if (notificationPanel) {
  notificationPanel.addEventListener("click", (event) => {
    event.stopPropagation();
  });
}

if (notificationClearBtn) {
  notificationClearBtn.addEventListener("click", markNotificationsRead);
}

document.addEventListener("click", () => {
  setNotificationPanelOpen(false);
});

window.openNotificationItem = (itemId) => {
  if (!itemId) return;
  setNotificationPanelOpen(false);
  currentType = "all";
  searchTerm = "";
  highlightedItemId = itemId;
  syncFilterUI();
  applyFilters();
  markNotificationsRead();
};

window.viewMatches = async (itemId) => {
  const box = document.getElementById(`matches-${itemId}`);
  box.innerHTML = `<p class="small-text">Loading matches...</p>`;

  try {
    const res = await fetch(`${API_BASE}/api/items/${itemId}/matches`);
    const data = await res.json().catch(() => []);
    const matches = Array.isArray(data) ? data : (data.matches || []);

    if (!res.ok) {
      box.innerHTML = `<p class="small-text">Could not load matches.</p>`;
      return;
    }

    if (!matches || matches.length === 0) {
      box.innerHTML = `<p class="small-text">No potential matches above the 70% threshold yet.</p>`;
      return;
    }

    box.innerHTML = `
      <div class="matches-title">Potential Matches</div>
      ${matches.map((m) => `
        <button class="match-row match-link" type="button" onclick='focusMatchedItem(${JSON.stringify(m.item?.id || "")})'>
          <div>
            <b>${escapeHtml(m.item?.title || "")}</b>
            <div class="small-text">${escapeHtml(m.item?.location || "Unknown")} &bull; ${m.matchType === "ai" ? "AI match" : "Potential match"}</div>
          </div>
          <div class="score">${Math.round((m.score || 0) * 100)}%</div>
        </button>
      `).join("")}
    `;
  } catch (err) {
    console.error(err);
    box.innerHTML = `<p class="small-text">Server error.</p>`;
  }
};

window.focusMatchedItem = (itemId) => {
  if (!itemId) return;

  const exists = allItems.some((item) => item.id === itemId);
  if (!exists) {
    alert("Matched post could not be found.");
    return;
  }

  currentType = "all";
  searchTerm = "";
  highlightedItemId = itemId;
  syncFilterUI();
  applyFilters();
};

window.claimItem = async (itemId) => {
  const item = allItems.find((entry) => entry.id === itemId);
  if (item && (item.status || "open") !== "open") {
    alert("This item is no longer available for claim.");
    return;
  }

  const message = prompt("Enter a claim message (optional):") || "";
  const payload = {
    claimant_user_id: user?.id,
    message,
  };

  try {
    const res = await fetch(`${API_BASE}/api/items/${itemId}/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(data.message || "Claim failed");
      return;
    }

    alert("Claim submitted!");
    loadItems();
  } catch (err) {
    console.error(err);
    alert("Server error");
  }
};

syncFilterUI();
loadItems();
window.setInterval(() => loadItems(true), 20000);
