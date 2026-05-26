const foundBtn = document.getElementById("foundBtn");

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function goToProtectedPage(targetPath) {
  const user = getStoredUser();
  window.location.href = user ? targetPath : "login.html";
}

if (foundBtn) {
  foundBtn.addEventListener("click", () => {
    goToProtectedPage("found.html");
  });
}
