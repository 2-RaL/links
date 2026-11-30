export function readObject(value) {
  try { return (typeof value === "string" ? JSON.parse(value) : value) || {}; }
  catch { return {}; }
}

export function safeUrl(value, fallback = "#") {
  const url = String(value || "").trim();
  if (/^assets\/[a-z0-9_./-]+$/i.test(url)) return "/" + url;
  if (/^https?:\/\//i.test(url) || /^\/(?![\/\\])/.test(url) || /^(mailto|tel):/i.test(url)) return url;
  return fallback;
}
export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// 4. Dynamic HTML Profile Renderer & Media Embeds
function getEmbedInfo(url) {
  if (!url) return null;
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (!["http:", "https:"].includes(parsed.protocol)) return null;
  const host = parsed.hostname.replace(/^www\./, "");
  const clean = parsed.href;
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = parsed.pathname.match(/^\/(?:video\/)?(\d+)(?:\/([a-z0-9]+))?\/?$/i);
    if (match) {
      const embed = new URL("https://player.vimeo.com/video/" + match[1]);
      const hash = parsed.searchParams.get("h") || match[2];
      if (hash) embed.searchParams.set("h", hash);
      return { type: "vimeo", embedUrl: embed.href };
    }
  }
  if (host === "soundcloud.com" || host === "on.soundcloud.com") {
    return { type: "soundcloud", embedUrl: "https://w.soundcloud.com/player/?url=" + encodeURIComponent(clean) };
  }
  if (host === "music.apple.com") {
    parsed.hostname = "embed.music.apple.com";
    return { type: "apple", embedUrl: parsed.href };
  }
  const yt = clean.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|shorts\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (yt && ["youtu.be", "youtube.com", "m.youtube.com"].includes(host)) {
    return { type: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  }
  const sp = clean.match(/open\.spotify\.com\/(track|album|playlist|artist|episode|show)\/([a-zA-Z0-9]+)/);
  if (sp && host === "open.spotify.com") {
    return { type: 'spotify', embedUrl: `https://open.spotify.com/embed/${sp[1]}/${sp[2]}` };
  }
  return null;
}

export function renderUserProfile(user, profile, userLinks, isOwner, isPreview = false, selectedTab = "home") {
  const displayName = escapeHtml(profile.name || user.name);
  const handle = escapeHtml(user.handle);
  const bio = escapeHtml(profile.bio || '');
  const avatar = escapeHtml(safeUrl(profile.avatar, '/assets/avatar-donika.parker.jpg'));
  const theme = profile.theme ? `theme-${escapeHtml(profile.theme)}` : 'theme-lavender';

  const design = readObject(profile.design);

  const radiusClass = design.btnRadius ? `btn-radius-${escapeHtml(design.btnRadius)}` : 'btn-radius-rounded';
  const styleClass = design.btnStyle ? `btn-style-${escapeHtml(design.btnStyle)}` : 'btn-style-solid';
  const fontClass = design.fontFamily ? `font-${escapeHtml(design.fontFamily)}` : '';
  const previewClass = isPreview ? 'is-preview-mode' : '';

  let customInlineStyles = '';
  if (design.bgType === 'color' && design.bgColor) {
    customInlineStyles += `background: ${escapeHtml(design.bgColor)} !important;`;
  } else if (design.bgType === 'gradient' && design.bgGradient) {
    customInlineStyles += `background: ${escapeHtml(design.bgGradient)} !important;`;
  } else if (design.bgType === 'image' && design.bgImage) {
    customInlineStyles += `background: url('${escapeHtml(safeUrl(design.bgImage, "").replace(/[\x27\x22\r\n\\]/g, char => encodeURIComponent(char).replace(/\x27/g, "%27")))}') center/cover no-repeat fixed !important;`;
  }
  if (design.customTextColor) {
    customInlineStyles += `--primary: ${escapeHtml(design.customTextColor)}; --text-muted: ${escapeHtml(design.customTextColor)}cc; color: ${escapeHtml(design.customTextColor)} !important;`;
  }
  if (design.customCardBg) {
    customInlineStyles += `--card-bg: ${escapeHtml(design.customCardBg)};`;
  }
  if (design.customCardColor) {
    customInlineStyles += `--card-color: ${escapeHtml(design.customCardColor)};`;
  }

  const socials = readObject(profile.socials);

  const socialIcons = [];
  if (socials.website) {
    socialIcons.push(`<a href="${escapeHtml(safeUrl(socials.website))}" target="_blank" rel="noopener" class="social-btn" title="Website"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm7.93 9h-3.18a15.8 15.8 0 0 0-1.37-5.06A8 8 0 0 1 19.93 11zM12 4.07a14 14 0 0 1 1.9 6.93H10.1A14 14 0 0 1 12 4.07zM4.07 13h3.18a15.8 15.8 0 0 0 1.37 5.06A8 8 0 0 1 4.07 13zm3.18-2H4.07a8 8 0 0 1 4.55-5.06A15.8 15.8 0 0 0 7.25 11zm4.85 8.93A14 14 0 0 1 10.1 13h3.8a14 14 0 0 1-1.9 6.93zM14.62 18.06A15.8 15.8 0 0 0 16.75 13h3.18a8 8 0 0 1-5.31 5.06z"/></svg></a>`);
  }
  if (socials.instagram) {
    socialIcons.push(`<a href="${escapeHtml(safeUrl(socials.instagram))}" target="_blank" rel="noopener" class="social-btn" title="Instagram"><svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg></a>`);
  }
  if (socials.youtube) {
    socialIcons.push(`<a href="${escapeHtml(safeUrl(socials.youtube))}" target="_blank" rel="noopener" class="social-btn" title="YouTube"><svg viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg></a>`);
  }
  if (socials.tiktok) {
    socialIcons.push(`<a href="${escapeHtml(safeUrl(socials.tiktok))}" target="_blank" rel="noopener" class="social-btn" title="TikTok"><svg viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-1.01v8.83c-.02 2.17-.79 4.31-2.22 5.92-1.87 2.11-4.73 3.25-7.55 2.94-3.14-.35-5.91-2.47-7.05-5.41-1.15-2.95-.56-6.39 1.49-8.77 1.76-2.05 4.41-3.17 7.09-2.96v4.18c-1.54-.15-3.1.48-3.96 1.76-.87 1.28-.85 3.01.05 4.27.89 1.26 2.47 1.9 4 1.62 1.35-.25 2.4-1.39 2.5-2.76.04-1.37.01-2.74.01-4.11V.02h3.3z"/></svg></a>`);
  }
  if (socials.twitter) {
    socialIcons.push(`<a href="${escapeHtml(safeUrl(socials.twitter))}" target="_blank" rel="noopener" class="social-btn" title="X / Twitter"><svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>`);
  }
  if (socials.linkedin) {
    socialIcons.push(`<a href="${escapeHtml(safeUrl(socials.linkedin))}" target="_blank" rel="noopener" class="social-btn" title="LinkedIn"><svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>`);
  }
  if (socials.email) {
    socialIcons.push(`<a href="mailto:${escapeHtml(socials.email)}" class="social-btn" title="Email"><svg viewBox="0 0 24 24"><path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg></a>`);
  }

  const tabs = [{ id: "home", title: "Ana səhifə" }, ...(Array.isArray(design.tabs) ? design.tabs.filter(tab => typeof tab?.id === 'string' && typeof tab.title === 'string') : [])];
  if (!tabs.some(tab => tab.id === selectedTab)) selectedTab = "home";
  const byTab = new Map(tabs.map(tab => [tab.id, []]));
  for (const link of userLinks || []) {
    if (link.active === 0 || link.deleted_at) continue;
    const tab = readObject(link.extra_data).tab;
    (byTab.get(tab) || byTab.get("home")).push(link);
  }
  function renderBlocks(activeLinks) {
    const blocksHtml = [];
    let gridBuffer = [];

    function flushGrid() {
      if (gridBuffer.length) {
        blocksHtml.push(`
          <div class="modules-grid-2">
            ${gridBuffer.map(l => {
              const img = l.image_url || l.thumbnail || '/assets/iiamj-post1.png';
              return `
                <a href="${escapeHtml(safeUrl(l.url || '#'))}" target="_blank" rel="noopener" class="grid-card">
                  <div class="grid-img-wrap">
                    <img src="${escapeHtml(safeUrl(img))}" alt="${escapeHtml(l.title || 'Image Link')}" class="grid-img">
                  </div>
                  ${l.title ? `<div class="grid-card-caption">${escapeHtml(l.title)}</div>` : ''}
                </a>
              `;
            }).join('')}
          </div>
        `);
        gridBuffer = [];
      }
    }

    for (const l of activeLinks) {
      const isGrid = (l.grid_size === 2 || l.layout === 'THUMBNAIL_GRID_2');
      if (isGrid) {
        gridBuffer.push(l);
        continue;
      }
      flushGrid();

      const type = l.type || 'link';
      let extra = {};
      try {
        extra = typeof l.extra_data === 'string' ? JSON.parse(l.extra_data || '{}') : (l.extra_data || {});
      } catch {
        extra = {};
      }

      if (type === 'divider') {
        blocksHtml.push(`
          <div class="module-divider">
            ${l.title ? `<span class="divider-text">${escapeHtml(l.title)}</span>` : '<hr class="divider-line">'}
          </div>
        `);
      } else if (type === 'heading') {
        blocksHtml.push(`
          <div class="module-heading-block">
            <div class="heading-line-wrap">
              <div class="heading-line-left"></div>
              <div class="heading-block-title">${escapeHtml(l.title || '')}</div>
              <div class="heading-line-right"></div>
            </div>
            ${l.description ? `<div class="heading-block-desc">${escapeHtml(l.description)}</div>` : ''}
          </div>
        `);
      } else if (type === 'text') {
        blocksHtml.push(`
          <div class="module-text-block">
            ${l.title ? `<h3 class="text-block-heading">${escapeHtml(l.title)}</h3>` : ''}
            ${l.description ? `<div class="text-block-content">${escapeHtml(l.description)}</div>` : ''}
          </div>
        `);
      } else if (type === 'discount') {
        const discountCode = extra.code || '';
        blocksHtml.push(`
          <div class="module-discount-box">
            <div class="discount-box-left">
              <span class="discount-box-icon">🏷️</span>
              <div class="discount-box-texts">
                <div class="discount-box-title">${escapeHtml(l.title || 'Endirim Kodu')}</div>
                ${l.description ? `<div class="discount-box-desc">${escapeHtml(l.description)}</div>` : ''}
              </div>
            </div>
            <button type="button" class="discount-copy-badge" data-discount="${escapeHtml(discountCode)}" onclick="copyDiscountCode(this, this.dataset.discount)">
              <span class="badge-code">${escapeHtml(discountCode)}</span>
              <span class="badge-action">Kopyala</span>
            </button>
            ${safeUrl(l.url, "") ? `<a class="discount-store-link" href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener">Mağazanı aç</a>` : ""}
          </div>
        `);
      } else if (type === 'email') {
        const emailAddr = (l.url || '').replace(/^mailto:/i, '');
        blocksHtml.push(`
          <a href="mailto:${escapeHtml(emailAddr)}" class="link-card module-email-card">
            <div class="link-card-content">
              <span class="link-icon">✉️</span>
              <div>
                <div class="link-title">${escapeHtml(l.title || 'Mənə email yazın')}</div>
                ${l.description ? `<div class="card-desc">${escapeHtml(l.description)}</div>` : ''}
              </div>
            </div>
            <span class="link-arrow">↗</span>
          </a>
        `);
      } else if (type === 'file') {
        blocksHtml.push(`
          <a href="${escapeHtml(safeUrl(l.url || '#'))}" download target="_blank" rel="noopener" class="link-card module-file-card">
            <div class="link-card-content">
              <span class="link-icon">📄</span>
              <div>
                <div class="link-title">${escapeHtml(l.title || 'Faylı Yüklə')}</div>
                ${l.description ? `<div class="card-desc">${escapeHtml(l.description)}</div>` : ''}
              </div>
            </div>
            <span class="download-badge">Yüklə ⬇</span>
          </a>
        `);
      } else if (type === 'image') {
        const imgSrc = l.image_url || l.thumbnail || '/assets/avatar-donika.parker.jpg';
        blocksHtml.push(`
          <div class="module-image-card">
            ${l.url ? `<a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener" class="img-card-link">` : '<div class="img-card-link">'}
              <img src="${escapeHtml(safeUrl(imgSrc))}" alt="${escapeHtml(l.title || 'Şəkil')}" class="img-card-src">
              ${l.title ? `<div class="img-card-caption">${escapeHtml(l.title)}</div>` : ''}
            ${l.url ? `</a>` : '</div>'}
          </div>
        `);
      } else if (type === 'audio') {
        const embedInfo = getEmbedInfo(l.url);
        blocksHtml.push(`
          <div class="module-audio-card">
            <div class="audio-card-title">🎵 ${escapeHtml(l.title || 'Audio / Pleylist')}</div>
            ${embedInfo && ['spotify', 'soundcloud', 'apple'].includes(embedInfo.type) ? `
              <iframe src="${escapeHtml(safeUrl(embedInfo.embedUrl))}" width="100%" height="152" frameborder="0" title="Audio pleyer" allow="autoplay; encrypted-media"></iframe>
            ` : `
              <audio controls style="width: 100%; border-radius: 8px; margin-top: 6px;">
                <source src="${escapeHtml(safeUrl(l.url || ''))}">
                Brauzeriniz bu audionu dəstəkləmir.
              </audio>
              ${l.description ? `<div style="font-size: 12px; color: var(--text-muted); margin-top: 6px;">${escapeHtml(l.description)}</div>` : ''}
            `}
          </div>
        `);
      } else if (type === 'video' || type === 'embed') {
        const embedInfo = getEmbedInfo(l.url);
        if (embedInfo && ['youtube', 'vimeo'].includes(embedInfo.type)) {
          blocksHtml.push(`
            <div class="module-embed-block">
              ${l.title ? `<div class="embed-title">🎬 ${escapeHtml(l.title)}</div>` : ''}
              <div class="embed-wrapper video-16-9">
                <iframe src="${escapeHtml(safeUrl(embedInfo.embedUrl))}" title="${escapeHtml(l.title || 'Video')}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
              </div>
            </div>
          `);
        } else if (/\.(mp4|webm|ogv)(?:[?#]|$)/i.test(l.url || '')) {
          blocksHtml.push(`
            <div class="module-embed-block">
              <div class="embed-title">${escapeHtml(l.title || "Video")}</div>
              <video class="local-video" controls playsinline preload="metadata" src="${escapeHtml(safeUrl(l.url))}"></video>
            </div>
          `);
        } else if (embedInfo && embedInfo.type === 'spotify') {
          blocksHtml.push(`
            <div class="module-embed-block">
              ${l.title ? `<div class="embed-title">🎵 ${escapeHtml(l.title)}</div>` : ''}
              <div class="embed-wrapper spotify-embed">
                <iframe src="${escapeHtml(safeUrl(embedInfo.embedUrl))}" width="100%" height="152" frameborder="0" allowtransparency="true" allow="encrypted-media"></iframe>
              </div>
            </div>
          `);
        } else {
          blocksHtml.push(`
            <a href="${escapeHtml(safeUrl(l.url || '#'))}" target="_blank" rel="noopener" class="link-card">
              <div class="link-card-content">
                <span class="link-icon">🎬</span>
                <div><div class="link-title">${escapeHtml(l.title || 'Videoya bax')}</div></div>
              </div>
              <span class="link-arrow">→</span>
            </a>
          `);
        }
      } else if (type === 'resume') {
        blocksHtml.push(`
          <div class="module-resume-card">
            <div class="resume-top">
              <div class="resume-role">${escapeHtml(l.title || 'Vəzifə')}</div>
              <span class="resume-badge">${escapeHtml(extra.period || 'Müddət')}</span>
            </div>
            <div class="resume-company">${escapeHtml(extra.company || l.url || 'Şirkət / Təşkilat')}</div>
            ${l.description ? `<div class="resume-desc">${escapeHtml(l.description)}</div>` : ''}
          </div>
        `);
      } else if (type === 'instagram') {
        const url = safeUrl(l.url, '');
        const photos = Array.isArray(extra.photos) ? extra.photos : [l.image_url || l.thumbnail].filter(Boolean);
        if (!url) continue;
        blocksHtml.push(`
          <div class="module-instagram-sync">
            <a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="insta-user">
              📷 ${escapeHtml(l.title || 'Instagram')}
            </a>
            ${photos.length ? `<div class="insta-grid-row">${photos.slice(0, 3).map(src => `<img src="${escapeHtml(safeUrl(src))}" class="insta-photo" alt="Instagram">`).join("")}</div>` : ""}
          </div>
        `);
      } else if (type === 'sticky_note') {
        blocksHtml.push(`
          <div class="module-sticky-note" style="background: ${escapeHtml(extra.bg_color || '#fef08a')};">
            <div class="sticky-tape"></div>
            <div class="sticky-title">${escapeHtml(l.title || 'Qeyd')}</div>
            ${l.description ? `<div class="sticky-desc">${escapeHtml(l.description)}</div>` : ''}
          </div>
        `);
      } else if (type === 'timeline') {
        const steps = (extra.steps && Array.isArray(extra.steps) && extra.steps.length)
          ? extra.steps
          : (l.description ? l.description.split('\n').filter(Boolean) : []);
        blocksHtml.push(`
          <div class="module-timeline-card">
            <div class="timeline-head">${escapeHtml(l.title || 'Yol Xəritəsi')}</div>
            <div class="timeline-steps-list">
              ${steps.map((st, i) => `
                <div class="timeline-step-item">
                  <span class="timeline-step-num">${i + 1}</span>
                  <span class="timeline-step-text">${escapeHtml(typeof st === 'string' ? st : (st?.text || st?.title || ''))}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `);
      } else if (type === 'quote') {
        blocksHtml.push(`
          <div class="module-quote-card">
            <span class="quote-symbol">“</span>
            <div class="quote-content">${escapeHtml(l.title || l.description || 'Sitat')}</div>
            ${(extra.author || l.description) ? `
              <div class="quote-author-line">
                — ${escapeHtml(extra.author || l.description)} ${extra.role ? `<span class="quote-role-text">(${escapeHtml(extra.role)})</span>` : ''}
              </div>
            ` : ''}
          </div>
        `);
      } else if (type === 'marquee') {
        const bannerText = l.title || l.description || 'XÜSUSİ ELAN';
        blocksHtml.push(`
          <div class="module-marquee-card">
            <div class="marquee-inner-track">
              <span>${escapeHtml(bannerText)}</span>
              <span>✦</span>
              <span>${escapeHtml(l.description || bannerText)}</span>
              <span>✦</span>
              <span>${escapeHtml(bannerText)}</span>
              <span>✦</span>
            </div>
          </div>
        `);
      } else if (type === 'form') {
        blocksHtml.push(`
          <div class="module-form-box">
            <div class="form-box-title">${escapeHtml(l.title || 'Əlaqə Formu')}</div>
            ${l.description ? `<div class="form-box-desc">${escapeHtml(l.description)}</div>` : ''}
            <form data-submission-url="/api/public/${handle}/forms/${Number(l.id)}" onsubmit="submitProfileForm(event, this)">
              <div class="form-box-fields">
                <input type="text" name="name" maxlength="120" class="form-box-input" placeholder="Adınız və Soyadınız" required>
                <input type="email" name="email" maxlength="254" class="form-box-input" placeholder="Email ünvanınız" required>
                <textarea name="message" maxlength="3000" class="form-box-textarea" rows="3" placeholder="Mesajınız və ya sorğunuz..." required></textarea>
                <button type="submit" class="form-box-btn">${escapeHtml(extra.btn_text || 'Göndər')}</button>
              </div>
            </form>
          </div>
        `);
      } else if (type === 'collect_emails') {
        blocksHtml.push(`
          <div class="module-email-capture-card">
            <div class="capture-title">${escapeHtml(l.title || 'Bülletenə Abunə Olun')}</div>
            ${l.description ? `<div class="capture-desc">${escapeHtml(l.description)}</div>` : ''}
            <form data-submission-url="/api/public/${handle}/forms/${Number(l.id)}" onsubmit="submitProfileForm(event, this)" class="capture-form-row">
              <input type="email" name="email" maxlength="254" class="capture-input" placeholder="Emailinizi daxil edin..." required>
              <button type="submit" class="capture-btn">${escapeHtml(extra.btn_text || 'Abunə Ol')}</button>
            </form>
          </div>
        `);
      } else if (type === 'donate') {
        blocksHtml.push(`
          <div class="module-donate-card">
            <div class="donate-card-title">☕ ${escapeHtml(l.title || 'Dəstək Olun')}</div>
            ${l.description ? `<div class="donate-card-desc">${escapeHtml(l.description)}</div>` : ''}
            <div class="donate-btn-row">
              ${safeUrl(l.url, "") ? `<a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener" class="donate-service-btn coffee">Dəstək ol</a>` : ""}
              ${extra.paypal ? `
                <a href="${escapeHtml(safeUrl(extra.paypal))}" target="_blank" rel="noopener" class="donate-service-btn paypal">
                  PayPal
                </a>
              ` : ''}
            </div>
          </div>
        `);
      } else if (type === 'follow') {
        blocksHtml.push(`
          <div class="module-follow-card">
            <div class="follow-card-title">${escapeHtml(l.title || 'Bizi İzləyin')}</div>
            <div class="follow-badges-row">
              ${l.url ? `<a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener" class="follow-badge-item">İzlə ↗</a>` : ''}
              ${safeUrl(extra.instagram, "") ? `<a href="${escapeHtml(safeUrl(extra.instagram))}" target="_blank" rel="noopener" class="follow-badge-item">Instagram</a>` : ""}
              ${safeUrl(extra.tiktok, "") ? `<a href="${escapeHtml(safeUrl(extra.tiktok))}" target="_blank" rel="noopener" class="follow-badge-item">TikTok</a>` : ""}
              ${safeUrl(extra.twitter, "") ? `<a href="${escapeHtml(safeUrl(extra.twitter))}" target="_blank" rel="noopener" class="follow-badge-item">X (Twitter)</a>` : ""}
            </div>
          </div>
        `);
      } else if (type === 'booking') {
        blocksHtml.push(`
          <div class="module-booking-card">
            <div class="booking-card-left">
              <span class="booking-cal-icon">📅</span>
              <div>
                <div class="booking-card-title">${escapeHtml(l.title || 'Görüş Təyin Et')}</div>
                ${l.description ? `<div class="booking-card-desc">${escapeHtml(l.description)}</div>` : ''}
              </div>
            </div>
            <a href="${escapeHtml(safeUrl(l.url || '#'))}" target="_blank" rel="noopener" class="booking-card-btn">Rezerv Et 📅</a>
          </div>
        `);
      } else if (type === 'countdown') {
        const targetDate = extra.target_date || '';
        blocksHtml.push(`
          <div class="module-countdown-card" data-target="${escapeHtml(targetDate)}">
            <div class="cd-card-title">⏳ ${escapeHtml(l.title || 'Geri Sayım')}</div>
            <div class="cd-timer-grid">
              <div class="cd-unit-box"><span class="cd-num cd-days">00</span><span class="cd-label">Gün</span></div>
              <div class="cd-unit-box"><span class="cd-num cd-hours">00</span><span class="cd-label">Saat</span></div>
              <div class="cd-unit-box"><span class="cd-num cd-minutes">00</span><span class="cd-label">Dəqiqə</span></div>
              <div class="cd-unit-box"><span class="cd-num cd-seconds">00</span><span class="cd-label">Saniyə</span></div>
            </div>
            ${l.url ? `<a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener" class="cd-action-btn">${escapeHtml(extra.btn_text || 'İndi İştirak Et')}</a>` : ''}
          </div>
        `);
      } else if (type === 'faq') {
        const items = (extra.items && Array.isArray(extra.items) && extra.items.length)
          ? extra.items
          : l.description ? [{ q: l.title || "Sual", a: l.description }] : [];
        blocksHtml.push(`
          <div class="module-faq-card">
            <div class="faq-card-head">❓ ${escapeHtml(l.title || 'Tez-tez Verilən Suallar')}</div>
            <div class="faq-list">
              ${items.filter(Boolean).map(item => `
                <details class="faq-item">
                  <summary class="faq-question">${escapeHtml(item.q || item.question || '')} <span>▾</span></summary>
                  <div class="faq-answer">${escapeHtml(item.a || item.answer || '')}</div>
                </details>
              `).join('')}
            </div>
          </div>
        `);
      } else if (type === 'testimonials') {
        const ratingStars = '⭐'.repeat(Math.min(5, Math.max(1, Number.parseInt(extra.rating, 10) || 5)));
        blocksHtml.push(`
          <div class="module-testimonial-card">
            <div class="testi-rating">${ratingStars}</div>
            <div class="testi-quote">“${escapeHtml(l.description || l.title || '')}”</div>
            <div class="testi-client">— ${escapeHtml(extra.author || "Müştəri")} ${extra.role ? escapeHtml("· " + extra.role) : ""}</div>
          </div>
        `);
      } else if (type === 'folder') {
        blocksHtml.push(`
          <details class="module-folder-wrap">
            <summary class="folder-header-btn">
              <span>📁 ${escapeHtml(l.title || 'Qovluq')}</span>
              <span>▾</span>
            </summary>
            <div class="folder-inner-body">
              ${(Array.isArray(extra.links) ? extra.links : []).filter(item => safeUrl(item?.url, "")).map(item => `<a href="${escapeHtml(safeUrl(item.url))}" target="_blank" rel="noopener" class="folder-main-link">${escapeHtml(item.title || item.url)}</a>`).join("")}
              ${l.description ? `<div>${escapeHtml(l.description)}</div>` : ''}
              ${l.url ? `<a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener" class="folder-main-link">Keçidi aç ↗</a>` : ''}
            </div>
          </details>
        `);
      } else if (type === 'tabs') {
        if (l.title) blocksHtml.push('<h2 class="module-heading">' + escapeHtml(l.title) + '</h2>');
      } else if (type === 'banner') {
        const bannerImg = l.image_url || l.thumbnail || '';
        blocksHtml.push(`
          <div class="module-image-banner">
            ${l.url ? `<a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener">` : ''}
              ${bannerImg ? `<img src="${escapeHtml(safeUrl(bannerImg))}" alt="${escapeHtml(l.title || 'Banner')}" class="banner-img">` : ''}
              ${l.title ? `<div class="banner-caption">${escapeHtml(l.title)}</div>` : ''}
            ${l.url ? `</a>` : ''}
          </div>
        `);
      } else if (type === 'card' || ((l.image_url || l.thumbnail) && l.description)) {
        const thumb = l.image_url || l.thumbnail;
        blocksHtml.push(`
          <a href="${escapeHtml(safeUrl(l.url || '#'))}" target="_blank" rel="noopener" class="module-card-item">
            ${thumb ? `
              <div class="card-thumb-wrap">
                <img src="${escapeHtml(safeUrl(thumb))}" alt="${escapeHtml(l.title)}" class="card-thumb-img">
              </div>
            ` : ''}
            <div class="card-info">
              <div class="card-title">${escapeHtml(l.title || 'Keçid')}</div>
              ${l.description ? `<div class="card-desc">${escapeHtml(l.description)}</div>` : ''}
            </div>
            <span class="link-arrow">→</span>
          </a>
        `);
      } else {
        blocksHtml.push(`
          <a href="${escapeHtml(safeUrl(l.url || '#'))}" target="_blank" rel="noopener" class="link-card">
            <div class="link-card-content">
              <span class="link-icon">${escapeHtml(l.icon || '🔗')}</span>
              <div>
                <div class="link-title">${escapeHtml(l.title || 'Keçid')}</div>
              </div>
            </div>
            <span class="link-arrow">→</span>
          </a>
        `);
      }
    }
    flushGrid();

    return blocksHtml.join('');
  }
  const tabsHtml = tabs.length > 1 ? `<nav class="module-tabs-bar" aria-label="Səhifə bölmələri">${tabs.map((tab, index) => `<button type="button" class="tab-item-pill${tab.id === selectedTab ? " active" : ""}" data-page-tab="${index}" aria-pressed="${tab.id === selectedTab}">${escapeHtml(tab.title)}</button>`).join("")}</nav>` : "";
  const linksHtml = tabs.map((tab, index) => `<section data-page-panel="${index}" ${tab.id === selectedTab ? "" : "hidden"}><div class="links-list">${renderBlocks(byTab.get(tab.id)) || '<p class="profile-empty">Bu bölmədə hələ blok yoxdur.</p>'}</div></section>`).join("");

  const ownerToolbar = (!isPreview && isOwner) ? `
    <div style="margin-bottom: 16px;">
      <a href="/dashboard" class="pill dark" style="font-size: 13px; padding: 8px 16px;">✏️ Profilini redaktə et</a>
    </div>
  ` : '';

  const topBarHtml = isPreview ? '' : `
    <header class="top-bar">
      <a href="/" class="back-link">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        Ana səhifə
      </a>
      <a href="/" class="logo-tag">liinks</a>
    </header>
  `;

  return `<!doctype html>
<html lang="az">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${displayName} (@${handle}) · Liinks</title>
  ${isPreview ? '<base target="_blank">' : ''}
  <link rel="stylesheet" href="/profile.css">
</head>
<body class="${theme} ${radiusClass} ${styleClass} ${fontClass} ${previewClass}" ${customInlineStyles ? `style="${customInlineStyles}"` : ''}>
  ${topBarHtml}

  <main class="profile-container ${isPreview ? 'preview-container' : ''}">
    ${ownerToolbar}
    ${design.showShare !== false ? `<button type="button" class="profile-share" data-share-url="/${handle}" aria-label="Səhifəni paylaş">↗</button>` : ""}
    <div class="avatar-wrapper">
      <img src="${avatar}" alt="${displayName}" class="avatar-img" onerror="this.src='/assets/avatar-donika.parker.jpg'">
      <span class="verified-badge" title="Verified Creator">✓</span>
    </div>

    <h1 class="profile-name">${displayName}</h1>
    <div class="profile-handle">@${handle}</div>

    ${bio ? `<p class="profile-bio">${bio}</p>` : ''}

    ${socialIcons.length ? `<div class="social-links">${socialIcons.join('')}</div>` : ''}

    ${design.announcement ? `<p class="profile-announcement">${escapeHtml(design.announcement)}</p>` : ""}
    ${tabsHtml}
    ${linksHtml}
    <div class="footer-banner">
      ${design.footer ? `<p>${escapeHtml(design.footer)}</p>` : ""}
      <a href="/#claim" class="made-with-pill" ${isPreview ? 'target="_blank"' : ''}>
        <span>⚡ Liinks ilə yaradılıb</span>
      </a>
    </div>
  </main>
  <script>
    const share = document.querySelector('.profile-share');
    share?.addEventListener('click', async () => {
      const url = new URL(share.dataset.shareUrl, location.origin === 'null' ? document.baseURI : location.origin).href;
      try {
        if (navigator.share) await navigator.share({ url });
        else {
          await navigator.clipboard.writeText(url);
          share.textContent = '✓';
        }
      } catch (err) {
        if (err.name !== 'AbortError') prompt('Səhifə linki', url);
      }
    });
    const pageTabs = document.querySelectorAll("[data-page-tab]");
    const pagePanels = document.querySelectorAll("[data-page-panel]");
    pageTabs.forEach((tab, index) => tab.addEventListener("click", () => {
      pageTabs.forEach((item, position) => {
        item.classList.toggle("active", position === index);
        item.setAttribute("aria-pressed", String(position === index));
        pagePanels[position].hidden = position !== index;
      });
    }));
    function copyDiscountCode(btn, code) {
      if (!code) return;
      navigator.clipboard.writeText(code).then(() => {
        const actionSpan = btn.querySelector('.badge-action');
        const oldText = actionSpan ? actionSpan.innerText : '';
        if (actionSpan) actionSpan.innerText = 'Kopyalandı! ✓';
        btn.style.background = '#86efac';
        setTimeout(() => {
          if (actionSpan) actionSpan.innerText = oldText || 'Kopyala';
          btn.style.background = '';

        }, 1200);
      }).catch(() => {
        prompt('Endirim kodunuz:', code);
      });
    }

    async function submitProfileForm(event, form) {
      event.preventDefault();
      const button = form.querySelector("button");
      const status = form.querySelector("[role=status]") || document.createElement("p");
      status.setAttribute("role", "status");
      form.append(status);
      if (${isPreview}) {
        status.textContent = "Forma sınaq rejimindədir.";
        return;
      }
      button.disabled = true;
      try {
        const result = await fetch(form.dataset.submissionUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        if (!result.ok) throw new Error();
        form.reset();
        status.textContent = "Məlumat qəbul edildi.";
      } catch {
        status.textContent = "Göndərmək mümkün olmadı.";
      } finally {
        button.disabled = false;
      }
    }
    // Countdown Live Clock
    document.querySelectorAll('.module-countdown-card[data-target]').forEach(card => {
      const targetStr = card.getAttribute('data-target');
      if (!targetStr) return;
      const targetTime = new Date(targetStr).getTime();
      if (!Number.isFinite(targetTime)) return;
      const dEl = card.querySelector('.cd-days');
      const hEl = card.querySelector('.cd-hours');
      const mEl = card.querySelector('.cd-minutes');
      const sEl = card.querySelector('.cd-seconds');

      function updateClock() {
        const now = Date.now();
        const diff = Math.max(0, targetTime - now);
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((diff / 1000 / 60) % 60);
        const seconds = Math.floor((diff / 1000) % 60);
        if (dEl) dEl.innerText = String(days).padStart(2, '0');
        if (hEl) hEl.innerText = String(hours).padStart(2, '0');
        if (mEl) mEl.innerText = String(minutes).padStart(2, '0');
        if (sEl) sEl.innerText = String(seconds).padStart(2, '0');
      }
      updateClock();
      setInterval(updateClock, 1000);
    });
  </script>
</body>
</html>`;
}
