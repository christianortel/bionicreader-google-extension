export function getFontFamilyValue(fontFamily) {
  switch (fontFamily) {
    case "serif":
      return "Georgia, Cambria, 'Times New Roman', Times, serif";
    case "sans":
      return "Arial, Helvetica, sans-serif";
    case "mono":
      return "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";
    case "dyslexia_friendly_stack":
      return "Verdana, Tahoma, Arial, sans-serif";
    case "system":
    default:
      return "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  }
}

export function applyReaderTheme(root, settings) {
  root.style.setProperty("--ar-anchor-weight", settings.boldWeight);
  root.style.setProperty("--reader-font-size", `${settings.fontSize}px`);
  root.style.setProperty("--reader-line-height", String(settings.lineHeight));
  root.style.setProperty("--reader-width", `${settings.maxWidth}px`);
  root.style.setProperty("--reader-font-family", getFontFamilyValue(settings.fontFamily));
  root.dataset.theme = settings.theme;
}
