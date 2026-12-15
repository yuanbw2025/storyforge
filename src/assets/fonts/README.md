# Fonts for the warm paper themes

- `lxgw-wenkai-tc-regular.woff2`: LXGW WenKai TC Regular, used for the interface and default body text in the `warm-xuan-wenkai` theme, including Simplified Chinese.
  Sources: [Google Fonts](https://fonts.google.com/specimen/LXGW+WenKai+TC),
  [font project](https://github.com/lxgw/LxgwWenkaiTC).

The original conversion notes state that the complete TTF files were converted to WOFF2 without subsetting characters, modifying glyphs or changing internal font names.
The font is self-hosted and loaded when its theme needs it, without an external font service at runtime.
The copyright notices and full SIL Open Font License 1.1 text remain in the adjacent `*-OFL.txt` files.
An author's explicit body editor font choice takes precedence over the theme default.

The retired `warm-xuan` preference resolves to the standard `storyforge` theme. Its former brush font and license are no longer distributed. Existing manuscript text and explicit editor formatting are not rewritten.
