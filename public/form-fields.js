export const fieldTypes = { text: "Qısa mətn", email: "E-poçt", textarea: "Uzun mətn", tel: "Telefon", date: "Tarix", rating: "Qiymət (1–5)", attendance: "İştirak seçimi" };
export const fieldLimit = 12;

export function normalizeFields(fields) {
  return (Array.isArray(fields) ? fields : []).slice(0, fieldLimit).flatMap((field, index) => {
    const label = typeof field?.label === "string" ? field.label.trim().slice(0, 120) : "";
    if (!label || !Object.hasOwn(fieldTypes, field.type)) return [];
    return [{ key: "field_" + index, label, type: field.type, required: field.required === true }];
  });
}

export function fieldLimitForType(type) {
  return type === "textarea" ? 3000 : type === "email" ? 254 : 120;
}
