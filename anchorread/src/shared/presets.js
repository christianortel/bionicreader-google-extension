export const presets = {
  calm_focus: {
    label: "Calm Focus",
    description: "Balanced anchors and generous spacing for everyday long-form reading.",
    settings: {
      anchorStrength: 0.4,
      minWordLength: 4,
      maxAnchorChars: 6,
      boldWeight: 700,
      fontSize: 18,
      lineHeight: 1.65,
      maxWidth: 760,
      theme: "light",
      readerRulerEnabled: false
    }
  },
  attention_focus: {
    label: "Attention Focus",
    description: "Slightly stronger anchors and a ruler option for more guided reading.",
    settings: {
      anchorStrength: 0.5,
      minWordLength: 3,
      maxAnchorChars: 7,
      boldWeight: 750,
      fontSize: 19,
      lineHeight: 1.75,
      maxWidth: 720,
      readerRulerEnabled: true
    }
  },
  deep_reading: {
    label: "Deep Reading",
    description: "Lower anchor intensity with spacious typography for slower reading sessions.",
    settings: {
      anchorStrength: 0.35,
      minWordLength: 5,
      maxAnchorChars: 5,
      boldWeight: 650,
      fontSize: 19,
      lineHeight: 1.8,
      maxWidth: 800,
      readerRulerEnabled: false
    }
  },
  skim_mode: {
    label: "Skim Mode",
    description: "Stronger anchors and tighter spacing for scanning dense pages.",
    settings: {
      anchorStrength: 0.55,
      minWordLength: 3,
      maxAnchorChars: 8,
      boldWeight: 800,
      fontSize: 17,
      lineHeight: 1.55,
      maxWidth: 840,
      readerRulerEnabled: false
    }
  },
  dyslexia_friendly: {
    label: "Dyslexia-Friendly Style",
    description: "Larger text, wide line spacing, and a readability-oriented font stack.",
    settings: {
      anchorStrength: 0.45,
      minWordLength: 3,
      maxAnchorChars: 7,
      boldWeight: 750,
      fontSize: 20,
      lineHeight: 1.85,
      maxWidth: 720,
      fontFamily: "dyslexia_friendly_stack",
      readerRulerEnabled: true
    }
  },
  night_reading: {
    label: "Night Reading",
    description: "Dark theme with calm anchors for lower-light reading.",
    settings: {
      anchorStrength: 0.4,
      minWordLength: 4,
      maxAnchorChars: 6,
      boldWeight: 700,
      fontSize: 18,
      lineHeight: 1.7,
      maxWidth: 760,
      theme: "dark",
      readerRulerEnabled: false
    }
  }
};

export function applyPresetToSettings(settings, presetKey) {
  const preset = presets[presetKey] || presets.calm_focus;
  return {
    ...settings,
    fontFamily: "system",
    theme: "light",
    ...preset.settings,
    preset: presetKey in presets ? presetKey : "calm_focus"
  };
}
