const form = document.getElementById("authForm");
const errorBox = document.getElementById("authError");
const submit = document.getElementById("authSubmit");
const password = document.getElementById("password");
const toggle = document.getElementById("passwordToggle");
const signup = document.body.dataset.auth === "signup";
const text = submit.textContent;
const params = new URLSearchParams(location.search);

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = !message;
}

if (params.has("error")) showError(params.get("error"));
if (signup) {
  document.getElementById("authDomain").textContent = location.host + "/";
  document.getElementById("handle").value = (params.get("handle") || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
}

toggle.onclick = () => {
  const visible = password.type !== "text";
  password.type = visible ? "text" : "password";
  toggle.setAttribute("aria-pressed", String(visible));
  toggle.textContent = visible ? "Gizlət" : "Göstər";
};

fetch("/api/auth/options").then(response => response.json()).then(options => {
  document.getElementById("googleOption").hidden = options.google !== true;
}).catch(() => {});

form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  showError("");
  submit.disabled = true;
  submit.textContent = signup ? "Hesab yaradılır…" : "Yoxlanılır…";
  try {
    const response = await fetch(signup ? "/api/auth/register" : "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || "Əməliyyat tamamlanmadı.");
    location.assign("/dashboard");
  } catch (err) {
    showError(err instanceof SyntaxError || err instanceof TypeError ? "Serverlə əlaqə qurulmadı. Yenidən cəhd edin." : err.message);
    submit.disabled = false;
    submit.textContent = text;
  }
};
