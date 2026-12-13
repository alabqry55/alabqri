const cleanFilename = value => String(value || "file")
  .replace(/[\\u0000-\\u001f\\u007f]/g, "_")
  .replace(/[\\/\\\\]/g, "_")
  .slice(0, 120);

function encodeRFC5987(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character =>
    "%" + character.charCodeAt(0).toString(16).toUpperCase()
  );
}

export function buildContentDisposition(filename, disposition = "inline") {
  const safeName = cleanFilename(filename);
  const fallback = safeName
    .replace(/[^\\x20-\\x7E]/g, "_")
    .replace(/["\\\\]/g, "_")
    .replace(/[^A-Za-z0-9!#$&+.^_\\x60|~-]/g, "_") || "file";
  return disposition + '; filename="' + fallback + '"; filename*=UTF-8\'\'' + encodeRFC5987(safeName);
}
