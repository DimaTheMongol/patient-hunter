# Patient Hunter interface

Keep Home, Workbench, Collection, Paint Rack and dialogs on one set of rules in `app/desk.css`. Sa’cea, Hologram, Night watch and Mooncap Hollow share the same measurements. Use Oxanium for headings in every theme. Keep fonts, geometry, spacing and component visibility outside theme selectors. Use the display palette for panel, border, text and state colours. Use one `--accent` for primary actions, navigation indicators, the 4 px army band, formation brackets and all three-stripe motifs. Page headings, Workbench and game totals share the same 4 px stripes, 4 px gaps and 22-degree slant. Use orange for Sa’cea, blue for Hologram, cyan for Night watch and yellow for Mooncap Hollow. Unit borders stay neutral. Paint samples and model progress carry their own data colours.

Collection and Paint Rack group actions at the right of the title and wrap them together on narrow screens. Use the Collection view selector’s segmented styling for title actions. Each action is 140 × 44 px at the default desktop font size, with equal columns in a phone pair. Scan opens bulk mode. Both pages use the same search row. Keep Clear visible, collapse the filters by default and show the active count on the Filters button.

## Text

Choose one of seven `--type-*` roles. Sizes below assume a 16px browser default.

| Role | Size | Use |
| --- | --- | --- |
| caption | 12 | Metadata, counters, compact status |
| label | 14 | Buttons, field labels, secondary text |
| body | 16 | Reading, input values, selectors |
| subhead | 18 | Groups and compact headings |
| heading | 20 | Cards and steps |
| section | 24 | Sections and dialogs |
| page | 40 or 28 on phones | Page title |

Use system UI for reading and controls, Oxanium for headings, monospace for codes and short technical labels. Use regular 400 or semibold 600. Prefer a line height of 1.5 for reading and 1.25 for compact labels and headings.

## Controls and layout

- Use `--field-padding` for every text field, select, textarea and choice picker. The shared rule gives 8px above and below the text, 12px on both sides and a 44px minimum height. Allow multiline notes to grow.
- Keep 16px inside Workbench panels, reduced to 12px in the narrow two-column layout (791–960px). Align headings, hints, component names and actions even when there are no rows. Indent child schemes an additional 12px.
- Use 8px between related controls, 12–16px inside groups and 20–24px between sections. Use 2, 4 or 6px for small details. Keep alignment offsets, safe areas and the scaled formation grid independent.
- Use one of the four radius tokens for small marks, controls, cards and panels. Use 1px borders for ordinary edges. Reserve heavier strokes for focus, roles and selection.
- Reuse the shared action helpers and their 18px icons. Use the same symbol whenever the action repeats. Give icon-only controls an accessible name. Let action rows wrap before hiding or shrinking symbols.

## Review

Run `node tests/design.js` with the browser dependencies installed. Check a narrow phone and desktop in every display. Try long unit names, paint warnings, adding and editing a step and an expanded formation. Check that labels remain visible, keyboard focus is clear, fields align and only intentional scroll regions extend beyond the viewport.
