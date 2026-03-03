# Interactive Mindmap

A lightweight browser-based mindmap tool built with plain HTML, CSS, and JavaScript.

## Features

- Create and edit hierarchical nodes
- Drag nodes to reposition them
- Drag empty canvas space to pan
- Mouse wheel zoom (centered on cursor)
- Auto-align hierarchy layout
- Collapse and expand branches
- Search nodes by title/description
- Right-click context menu (add/edit/delete)
- Save map as JSON
- Load map from JSON
- Optional **Auto Color by Level** mode

## Auto Color by Level

When **Auto Color by Level** is enabled:

- All nodes on the same depth level share the same color.
- Example mapping:
  - Depth 0 (root): `gray`
  - Depth 1: `blue`
  - Depth 2: `green`
  - Depth 3: `purple`
  - Depth 4: `red`
  - Depth 5: `orange`
  - Deeper levels repeat these branch colors.

When disabled:

- Each node uses the color chosen by the user during creation/editing.

## Project Structure

- `index.html` - app markup and toolbar/modals
- `mindmap.css` - styling
- `mindmap.js` - app logic and interactions

## Run Locally

No build step is required.

1. Open `index.html` directly in a browser.
2. Or serve the folder with a static server (recommended for consistency):
   - `python3 -m http.server 8000`
   - open `http://localhost:8000`

## Controls

- `+ Add Node` - adds a new root node
- `Auto Align` - reflows the tree layout
- `Auto Color by Level` - toggles level-based coloring
- `Save as JSON` - exports current map
- `Load from JSON` - imports a saved map
- Search box - highlights matching nodes

## Node Interactions

- Left mouse drag on node: move node
- Left mouse drag on empty canvas: pan view
- Mouse wheel over canvas: zoom in/out
- Double-click node title: inline text edit
- Right-click node: open context menu
- `Edit` button: open edit modal
- `Add` button: add child node

## Keyboard

- `Esc` - closes open modal/context menu

## Data Format

Saved JSON includes:

- `version`
- `timestamp`
- `autoColorByHierarchy` (toggle state)
- `nodes[]` with node position, hierarchy, text, description, collapse state, and user-selected color

## Notes

- Node colors are always preserved in data.
- Auto-color mode only changes render behavior while enabled.
