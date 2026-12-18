# Walnut maze studio

A generator for walnut-shaped porcelain objects carved with a single-route labyrinth, designed for **3D printing a master and slip-casting it in a 4- or 6-piece plaster mold with no undercuts**.

**Open the tool:** https://thircuir-gif.github.io/walnut-studio/

![The web tool with the solution view on](docs/tool.png)

## What it does

- **Grows a maze on a sphere.** Each half of the walnut gets a perfect maze, meaning exactly one path between any two points. With the default route, you enter at the rim on the top half, wind across it, pass under the rim, wind across the bottom half and exit at the rim.
- **Shapes a walnut around it.** You set roundness, lumps and irregularity, and lean. There's an optional clean, round rim at the seam, ready for painting, with a corridor running right beside it behind a thin wall.
- **Makes it castable.** Every surface is assigned to one plaster mold piece (4 or 6). Groove depth is softened only where a piece couldn't release otherwise, until every face has the minimum draft toward its piece and nothing is hidden from its pull direction.
- **Shows the solution.** The solution corridor can be painted in cobalt, with an animated trail running from the entry to the exit.

## Web tool (`index.html`)

Runs in any modern browser, with no install.

| Group | Controls |
|---|---|
| Maze | seed and *New maze*; style (organic brain coral or clean lattice); corridor spacing; groove width; groove depth (fired); hand-drawn waver |
| Walnut body | roundness; lumps and irregularity; lean |
| Rim and route | clean round rim on/off; rim width and height (fired); one route with a tunnel under the rim, or two separate mazes |
| Size and mold | fired size; shrinkage %; 4 or 6 mold pieces; minimum draft; preview detail |

- **Live update.** Dragging a slider reshapes the walnut immediately as a quick preview. When you let go, it is rebuilt in full detail and made mold-safe in the background.
- **Views.** Porcelain, Solution (painted corridor plus animated trail), and Mold pieces (one colour per plaster piece).
- **Stats.** Fired size, groove depth kept, minimum draft, a mold-safe badge and the number of route steps.
- **Saving.**
  - **Design file (.json)** feeds the production script below.
  - **Preview STL** is a lighter mesh for a quick look in a slicer.

To run it locally, open `index.html` in a browser. It loads three.js from a CDN.

## Production script (`production/walnut_maze_production.py`)

Rebuilds a design at full resolution with the complete checks, and writes everything needed to print the master and make the mold.

```bash
pip install -r production/requirements.txt
python production/walnut_maze_production.py walnut_maze_design_seed7_organic_6pc_45mm.json
```

It takes about 5–7 minutes and 3–4 GB of memory. Output folder:

| File | What it is |
|---|---|
| `*_SMOOTH.stl` | Smooth print master (mm, Z up, resting on Z = 0), about 2–3 million triangles, so no visible polygons |
| `*_mold_pieces.obj` / `.mtl` | Colour-coded mesh, one group per plaster piece, named by pull direction |
| `piece_*.stl` | Each piece's surface patch on its own |
| `*_parting_lines.obj` | Parting lines as line segments, same coordinates as the master |
| `*_mold_guide.png` | Each piece seen along its pull direction, plus size, draft and entry/tunnel/exit positions |
| `*_preview.png` | Porcelain preview |

Checks it runs and reports:
- The minimum draft of every face toward its own piece.
- That each piece is a single connected region.
- An undercut test: 200,000 rays cast along the pull directions, with none allowed to hit the master.

![Example mold guide](docs/example_mold_guide.png)

The browser's "groove depth kept" figure is a little optimistic, because the browser skips the full ray test. Trust the production script's number for what you'll cast.

## Mold logic in short

- **6 pieces:** pulls along ±X, ±Y and ±Z (four sides plus top and bottom). The rim lies in the four side pieces and releases sideways.
- **4 pieces:** top and bottom halves split on the rim, plus two side pieces. At the two places where the rim turns, no piece pulls straight out, so the walnut gets small shoulders there and a faint crease on the rim crest to mark the parting line. Expect more softening than with 6 pieces.
- **Draft:** minimum 3° by default (adjustable).
- **Tunnel:** the passage under the rim is an undercut by nature. The master leaves the two groove ends meeting the rim at the same spot, and you carve the short tunnel by hand at leather-hard. The guide sheet gives its angle.
- **Pour hole:** none is modelled. Add the spare in the mold.

## Repository layout

```
index.html                 web tool
src/core.js                generator: maze, body, rim, grooves, mold-safe softening, STL/design export
src/app.js                 page: controls, live preview, 3D view, solution animation, saving
production/                full-resolution build script and its requirements
docs/                      screenshots and an example guide sheet
```

## GitHub Pages

The tool runs from the repository root. In **Settings → Pages**, set *Build and deployment → Source* to **Deploy from a branch**, branch **main**, folder **/ (root)**.
