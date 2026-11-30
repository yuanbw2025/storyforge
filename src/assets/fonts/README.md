# Fonts for the warm paper themes

- `ma-shan-zheng-regular.woff2`: Ma Shan Zheng Regular, used for the interface and default body text in the `warm-xuan` theme.
  Source: [Google Fonts](https://github.com/google/fonts/tree/main/ofl/mashanzheng).
- `lxgw-wenkai-tc-regular.woff2`: LXGW WenKai TC Regular, used for the interface and default body text in the `warm-xuan-wenkai` theme, including Simplified Chinese.
  Sources: [Google Fonts](https://fonts.google.com/specimen/LXGW+WenKai+TC),
  [font project](https://github.com/lxgw/LxgwWenkaiTC).

The original conversion notes state that the complete TTF files were converted to WOFF2 without subsetting characters, modifying glyphs or changing internal font names.
The fonts are self-hosted and loaded when their themes need them, without an external font service at runtime.
The copyright notices and full SIL Open Font License 1.1 text remain in the adjacent `*-OFL.txt` files.
An author's explicit body editor font choice takes precedence over the theme default.
