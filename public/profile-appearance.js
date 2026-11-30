export const appearanceDefaults = { theme: "lavender", bgMode: "theme", radius: "rounded", style: "solid", font: "default", showShare: true,
  bgColor: "", bgGradient: "", bgImage: "", textColor: "", cardBg: "" };

export const gradientPresets = {
  lavanda: "linear-gradient(145deg, #f6edff 0%, #d4c8f8 100%)",
  seher: "linear-gradient(135deg, #edf7ff 0%, #c5defa 100%)",
  gunbatimi: "linear-gradient(150deg, #fff2e4 0%, #f1cce9 100%)"
};

export function appearanceColor(value) {
  const color = typeof value === "string" ? value.trim() : "";
  return /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|(?:rgb|hsl)a?\([\d.+%\s,/degturnrad-]+\))$/i.test(color) ? color : "";
}

export function appearanceGradient(value) {
  const gradient = typeof value === "string" ? value.trim() : "";
  return gradient.length <= 500 && /^(?:repeating-)?(?:linear|radial|conic)-gradient\([^;{}\\\x27\x22<>@]*\)$/i.test(gradient)
    && !/\b(?:url|image-set|var)\s*\(/i.test(gradient) ? gradient : "";
}

export function appearanceImage(value) {
  const url = typeof value === "string" ? value.trim() : "";
  if (/^\/(?![\/\\])[\w./-]+$/i.test(url) && !url.split("/").includes("..")) return url;
  if (/^assets\/[\w./-]+$/i.test(url)) return appearanceImage("/" + url);
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : "";
  } catch { return ""; }
}
