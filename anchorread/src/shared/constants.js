export const SETTINGS_KEY = "anchorread_settings";
export const TEMP_READER_PAYLOAD_KEY = "anchorread_temporary_reader_payload";

export const MESSAGE_TYPES = {
  GET_PAGE_STATE: "ANCHORREAD_GET_PAGE_STATE",
  ENABLE_INLINE: "ANCHORREAD_ENABLE_INLINE",
  DISABLE_INLINE: "ANCHORREAD_DISABLE_INLINE",
  UPDATE_INLINE_SETTINGS: "ANCHORREAD_UPDATE_INLINE_SETTINGS",
  EXTRACT_READER_PAYLOAD: "ANCHORREAD_EXTRACT_READER_PAYLOAD",
  OPEN_READER: "ANCHORREAD_OPEN_READER"
};

export const UNSUPPORTED_PAGE_MESSAGE = "AnchorRead cannot run on this page.";

export const SAFE_READER_TAGS = new Set([
  "P",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
  "A",
  "EM",
  "STRONG",
  "SPAN",
  "BR",
  "HR",
  "IMG",
  "FIGURE",
  "FIGCAPTION"
]);

export const SAFE_INTERNAL_CLASSES = new Set(["ar-anchor"]);
