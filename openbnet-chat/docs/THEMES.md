# Themes

A theme is one CSS file in `src/themes/` that sets tokens under `[data-theme='<id>']`, plus a line in
`src/ui/theme.ts` and an import in `src/main.ts`. `src/styles/base.css` uses only tokens, and
`test/themes/themes.test.ts` checks that:

- `base.css` has no literal colours or font families,
- every theme defines the same tokens, and every token `base.css` uses,
- chat colours are at least 4.5:1 against the chat box.

Copy `plain.css` to start. The groups: fonts (`--font-*`), text and titles, page and panel backgrounds
(`--stone-bg`, `--panel-bg`, `--parchment-bg`), frames (`--frame-*`, `--button-frame`), boxes (`--inset-*`), buttons
(`--btn-*`), gateway rows (`--row-*`), messages (`--msg-*`) and user badges (`--badge-*`).

Textures must be drawn here (CSS gradients, SVG filters) or supplied by an operator at runtime (`servers.json`
`theme.background` and `theme.banner`, which set `--operator-background` and `--operator-banner`). Never game art.
