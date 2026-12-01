const $ = selector => document.querySelector(selector);
const modal = $('#modal'), content = $('#modalContent');
let previewIndex = 0;
const avatarNames = ['katiedoble','outintech','travelpioneers','brikk','donika.parker'];
const asset = name => 'assets/'+name+'.jpg';
function image(name, alt='') {
  const img=document.createElement('img'); img.src=asset(name); img.alt=alt; return img;
}
function action(label, fn) {
  const b=document.createElement('button'); b.type='button'; b.className='pill'; b.textContent=label; b.onclick=fn; return b;
}
function showProfile(index) {
  previewIndex = (index + profiles.length) % profiles.length;
  const slug=profiles[previewIndex], heading=document.createElement('h3'), nav=document.createElement('div'), visit=document.createElement('a');
  heading.id = 'previewTitle';
  heading.textContent='@'+slug; nav.className='modalnav';
  const isLocal=['urbanfarmertv','travelpioneers','outintech'].includes(slug);
  visit.href=isLocal?'/'+slug:'https://www.liinks.co/'+slug;
  if(!isLocal){visit.target='_blank'; visit.rel='noopener';}
  visit.className='pill dark'; visit.textContent=isLocal?'Səhifəyə bax':'Visit profile';
  const move=step=>showProfile(previewIndex+step);
  nav.append(action('Previous',()=>move(-1)),visit,action('Next',()=>move(1)));
  content.replaceChildren(heading,image(slug,slug+' page preview'),nav);
  if(!modal.open) modal.showModal();
}
function phone(index) {
  const name=profiles[index], btn=action('',()=>showProfile(index)); btn.className='phone'; btn.setAttribute('aria-label','Preview @'+name);btn.append(image(name));return btn;
}
function clock() {
  const card=document.createElement('div'); card.className='clock';
  const now=new Date(); card.innerHTML='<span>♙</span><span></span><strong></strong><small>New contact<br>Someone joined your list</small>';
  card.children[1].textContent=now.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  card.children[2].textContent=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).replace(/ [AP]M/,'');return card;
}
for(const row of [[0,null,10],[1,6,7],[null,2,9],[3,5,12]]) {
  const lane=document.createElement('div');lane.className='lane';
  for(const index of row.concat(row)) lane.append(index===null?clock():phone(index));
  $('#lanes').append(lane);
}
avatarNames.forEach(name=>$('#avatars').append(image('avatar-'+name)));
[0,6,1,2].forEach(i=>$('#gallery').append(phone(i)));
for(const [name,title,role] of [['outintech','Out in Tech','Community'],['travelpioneers','Travel Pioneers','Travel blog'],['urbanfarmertv','Urban Farmer TV','Urban farming']]) {
  const link=document.createElement('a');link.href='/'+name;
  const h=document.createElement('h3');h.textContent=title;link.append(image('avatar-'+name),h,document.createTextNode(role));$('#stories').append(link);
}
$('.close').onclick=()=>modal.close();
modal.onclick = event => {
  if (event.target !== modal) return;
  const box = modal.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
};
modal.onkeydown = event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  showProfile(previewIndex + (event.key === "ArrowRight" ? 1 : -1));
};
fetch("/api/auth/me").then(response => response.json()).then(({ loggedIn, user }) => {
  if (!loggedIn || !user) return;
  const dashboard = document.createElement("a");
  dashboard.className = "pill";
  dashboard.href = "/dashboard";
  dashboard.textContent = "Panel (@" + user.handle + ")";
  const logout = action("Çıxış", async () => {
    logout.disabled = true;
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      location.reload();
    } catch {
      logout.textContent = "Yenidən yoxla";
      logout.disabled = false;
    }
  });
  logout.classList.add("dark");
  $(".account").replaceChildren(dashboard, logout);
}).catch(() => {});
$('#name').oninput=e=>$('#display').textContent=e.target.value.trim()||'Your profile';
$('#theme').onchange=e=>$('#sample').style.background=e.target.value;
$('#period').onclick=e=>{
  const b=e.currentTarget,yearly=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',yearly);b.textContent=yearly?'Show monthly pricing':'Show yearly pricing';$('#starter').textContent=yearly?'$48/year':'$5/month';$('#pro').textContent=yearly?'$120/year':'$12/month';
};
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>document.querySelectorAll('nav details').forEach(d=>d.open=false)));
