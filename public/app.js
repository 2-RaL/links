const field = id => document.getElementById(id);
const preview = field("homePreview");
const profiles = [...document.querySelectorAll(".landing-example")];
let profileIndex = 0;

field("handleDomain").textContent = location.host + "/";

function showProfile(index) {
  profileIndex = (index + profiles.length) % profiles.length;
  const { profile, name, image } = profiles[profileIndex].dataset;
  field("homePreviewTitle").textContent = name;
  field("homePreviewImage").src = "/assets/" + image;
  field("homeVisit").href = "/" + profile;
  if (!preview.open) preview.showModal();
}

profiles.forEach((button, index) => { button.onclick = () => showProfile(index); });
field("homePrevious").onclick = () => showProfile(profileIndex - 1);
field("homeNext").onclick = () => showProfile(profileIndex + 1);
preview.onkeydown = event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    showProfile(profileIndex + (event.key === "ArrowRight" ? 1 : -1));
  }
};
preview.onclick = event => {
  const rect = preview.getBoundingClientRect();
  if (event.target === preview && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) preview.close();
};

fetch("/api/auth/me").then(result => result.json()).then(data => {
  if (!data.loggedIn || !data.user) return;
  const dashboard = document.createElement("a");
  dashboard.href = "/dashboard";
  dashboard.className = "landing-action";
  dashboard.textContent = "Dashboard";
  const logout = document.createElement("button");
  logout.type = "button";
  logout.textContent = "Çıxış";
  logout.onclick = async () => {
    logout.disabled = true;
    try {
      const result = await fetch("/api/auth/logout", { method: "POST" });
      if (!result.ok) throw new Error();
      location.reload();
    } catch { logout.textContent = "Yenidən yoxla"; logout.disabled = false; }
  };
  field("homeAccount").replaceChildren(logout, dashboard);
}).catch(() => {});
