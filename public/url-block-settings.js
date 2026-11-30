export const urlLayouts = ["simple", "thumbnail", "cover", "featured", "square", "wide"];
export const urlAnimations = ["none", "lift", "pulse", "glow"];
export const urlStyleFields = {
  tactile: { label: "Toxunma effekti", type: "checkbox", default: false },
  background: { label: "Blok rəngi", type: "color", default: "#202338" },
  color: { label: "Mətn rəngi", type: "color", default: "#ffffff" },
  radius: { label: "Künclər", type: "range", min: 0, max: 48, unit: "px", default: 20 },
  border: { label: "Çərçivə qalınlığı", type: "range", min: 0, max: 10, unit: "px", default: 1 },
  borderColor: { label: "Çərçivə rəngi", type: "color", default: "#dce1eb" },
  shadow: { label: "Kölgə", type: "range", min: 0, max: 100, unit: "%", default: 0 },
  shadowStyle: { label: "Kölgə növü", type: "select", options: { soft: "Yumşaq", solid: "Kəskin" }, default: "soft" },
  spacing: { label: "Bloklar arası məsafə", type: "range", min: 0, max: 48, unit: "px", default: 14 }
};

export function normalizeUrlStyles(input) {
  if (!input || typeof input !== "object") return {};
  return Object.fromEntries(Object.entries(urlStyleFields).flatMap(([key, spec]) => {
    const value = input[key];
    if (spec.type === "color" && typeof value === "string" && /^#[\da-f]{6}$/i.test(value)) return [[key, value]];
    if (spec.type === "checkbox" && typeof value === "boolean") return [[key, value]];
    if (spec.type === "range" && Number.isFinite(value)) return [[key, Math.min(spec.max, Math.max(spec.min, Math.round(value)))]];
    if (spec.type === "select" && Object.hasOwn(spec.options, value)) return [[key, value]];
    return [];
  }));
}

export function normalizeUrlBlock(input = {}) {
  const data = input && typeof input === "object" ? input : {};
  const schedule = data.schedule || {};
  const gate = ["email", "password"].includes(data.gate) ? data.gate : "none";
  const time = value => typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "";
  const instant = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : "";
  let zone = typeof schedule.zone === "string" ? schedule.zone : "Asia/Baku";
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { zone = "Asia/Baku"; }
  return {
    layout: urlLayouts.includes(data.layout) ? data.layout : "simple",
    align: ["left", "center", "right"].includes(data.align) ? data.align : "center",
    animation: urlAnimations.includes(data.animation) ? data.animation : "none",
    tag: typeof data.tag === "string" ? data.tag.trim().slice(0, 100) : "",
    style: normalizeUrlStyles(data.style),
    goal: Number.isSafeInteger(data.goal) && data.goal > 0 ? Math.min(data.goal, 1000000) : 0,
    schedule: { mode: ["range", "weekly"].includes(schedule.mode) ? schedule.mode : "always",
      from: instant(schedule.from), to: instant(schedule.to),
      days: [...new Set((Array.isArray(schedule.days) ? schedule.days : []).filter(day => Number.isInteger(day) && day >= 0 && day <= 6))],
      start: time(schedule.start), end: time(schedule.end), zone },
    gate
  };
}

export function isUrlBlockVisible(block, now = new Date()) {
  const schedule = normalizeUrlBlock(block).schedule;
  if (schedule.mode === "range") return (!schedule.from || now >= new Date(schedule.from)) && (!schedule.to || now < new Date(schedule.to));
  if (schedule.mode !== "weekly") return true;
  if (!schedule.start || !schedule.end || !schedule.days.length || schedule.start === schedule.end) return false;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: schedule.zone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map(part => [part.type, part.value]));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  const time = parts.hour + ":" + parts.minute;
  return schedule.start < schedule.end
    ? schedule.days.includes(day) && time >= schedule.start && time < schedule.end
    : (schedule.days.includes(day) && time >= schedule.start) || (schedule.days.includes((day + 6) % 7) && time < schedule.end);
}

export const imageLayouts = ["single", "grid", "carousel"];

export function normalizeImageBlock(input) {
  const config = normalizeUrlBlock(input);
  return { ...config,
    layout: imageLayouts.includes(input?.layout) ? input.layout : "single",
    columns: input?.columns === 3 ? 3 : 2,
    disableClick: input?.disableClick === true
  };
}
