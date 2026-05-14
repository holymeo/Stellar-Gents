# Stellar Gents Figma Contract

Source: Figma file `Stellar Gents`, page `Page 1`.

## Frames

- Home: `1:2`
- Profile: `88:304`
- Profile Detail: `99:748`
- Setting: `89:918`

The 1920px frame sizes are browser reference snapshots, not fixed runtime dimensions. The app must resize with the browser while preserving the Figma structure.

## Tokens

- `--hm-black`: `#000000`
- `--hm-panel`: `#111110`
- `--hm-yellow-0`: `#fdf8c3`
- `--hm-yellow-50`: `#fff5aa`
- `--hm-yellow-100`: `#fdf887`
- `--hm-yellow-500`: `#f7d540`
- `--hm-muted`: `#e8e6b5`
- `--hm-nav-muted`: `#a8a07a`
- `--hm-grey`: `#414042`
- `--hm-green`: `#91f29b`
- `--hm-blue`: `#dad9ff`
- `--hm-trash`: `#ff4906`

Font: Inter.

## Node To Runtime Mapping

```text
app-header -> .app-header
app-header-bg -> .app-header-bg
app-header-bg Vector left/right -> .app-header-cap
app-header-bg fill -> .app-header-fill
side-rail-bg -> .side-rail
side-rail-shape-fill -> .side-rail-shape-fill
side-rail-shape-fill-auto -> .side-rail-shape-fill-auto
workspace -> .workspace
page-stack -> .page-stack
two-col -> .two-col
showcase-panel -> .showcase-panel
panel-header-light-beam -> .panel-beam
panel-header-light-boder -> .panel-glow-border
panel -> .panel
filter-stack -> .filter-stack
toolbar -> .toolbar
grid -> .grid
pagination -> .pagination
image-card -> .image-card
profile-card -> .profile-card
total-storage -> .storage-summary
storage-pie-chart -> .storage-pie-chart
setting-tab -> .setting-tab
```

## Responsive Mapping

```text
1920px Figma sizes -> reference max dimensions only
panel widths -> container-relative grid/flex tracks
panel-header-light-beam -> stretchable CSS/SVG group
header caps -> fixed 60px
header center fill -> flex: 1
side rail fill sections -> min-height / flex-fill
filter panels -> toggled by Filter button, layout reflows when hidden
```

## Required Runtime Behavior

- `panel-header-light-beam` stretches with each panel width.
- `app-header-bg` has two fixed vector caps and an auto-filling center.
- `side-rail-shape-fill` and `side-rail-shape-fill-auto` extend to the viewport/page height.
- `Image Frame`, `Frame Profile`, and `All Image Profile` expose a `Filter` button. Active shows the matching filter panel; inactive hides the panel and lets the frame fill available width.
- `Per Page` defaults to `50` and controls visible cards in the relevant frame.
- Pagination appears in image/profile frames and changes the current page without changing filters.
- `Infor App` on Setting uses the Figma dashboard composition, not the previous storage rows.
