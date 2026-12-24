# Walnut studio

A generator for porcelain walnuts, mazes, the moon and the planets: round maze balls carved with a single-route labyrinth, classic Chinese walnuts (文玩核桃) with natural wrinkles, and the Moon, Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune and Pluto, designed for **3D printing a master and slip-casting it in a 4- or 6-piece plaster mold with no undercuts**.

**Open the tool:** https://thircuir-gif.github.io/walnut-studio/

![The web tool with the solution view on](docs/tool.png)

![A matched pair of lion-head walnuts](docs/pair_lion.png)

## What it does

- **Grows a maze on a sphere.** Each half of the walnut gets a perfect maze, meaning exactly one path between any two points. With the default route, you enter at the rim on the top half, wind across it, pass under the rim, wind across the bottom half and exit at the rim.
- **Shapes a walnut around it.** You set roundness, lumps and irregularity, and lean. There's an optional clean rim at the seam, ready for painting: by default a flat band framed by a tiny bead, with the walnut curving softly into it, with a corridor running right beside it behind a thin wall.
- **Makes it castable.** Every surface is assigned to one of six plaster mold pieces. Groove depth is softened only where a piece couldn't release otherwise, until every face has the minimum draft toward its piece and nothing is hidden from its pull direction.
- **Moon and planets.** Real heights for the Moon, Mercury, Venus, Earth and Mars (NASA, USGS and NOAA data, see `maps/SOURCES.md`); cloud bands and storms for the giants; Saturn's rim plays its rings; Pluto's heart faces you. All at 42 mm fired, all 6-piece mold-safe.
- **More forms and surfaces.** Twenty kinds of walnut, from prince's hat and conjoined twins to butternut, plus invented worlds; mix two forms, let each seed vary the form, choose among surfaces such as a natural walnut shell with long furrows, and work by hand on one spot.
- **Natural seam.** A thin, slightly crooked ridge as on a real walnut; the flat rim for painting stays as an option.
- **Classic Chinese shapes.** 狮子头 lion head, 虎头 tiger head, 官帽 official's hat, 鸡心 chicken heart and 灯笼 lantern, with natural wrinkles or with the maze. Tip up, seam all round.
- **Matched pairs (对).** Mirror twins, or the same shape with their own wrinkles and a "How alike" slider from near-identical to the same family. Built and saved together.
- **Spare and natches.** A tapered pour funnel on the rim, placed where one piece pulls straight out; two off-centre natch spots per parting face, plus a printable natch knob.
- **One-button HD build.** In the browser, no install: a smooth print master, every face checked for draft and every pull path tested, the mold kit and a guide sheet, in one zip.
- **Smooth finish.** Where the relief has to be lowered for the mold, it is lowered over a soft, wide patch, so no jagged or hairy bits are left on the walls. A slider in the Atelier sets how wide (off to softest); every setting is re-checked for draft and pull paths.
- **Quiet interface.** Walnuts / Planets / Maze tabs; typewriter type; light or dark; Atelier (rim, body, size, mold) always open.
- **Start and end basins.** Every maze starts and ends in a flat round basin at the floor of the grooves, well away from the rim, sized separately (2–8 mm fired) and always clean for decoration. Up to 12 more stop discs can sit evenly along the route, for telling a story on the way.
- **八卦 oracle.** A route mode for divination: one start (太极) splits into yin and yang, then the Four Images, then eight trigram endings laid out in the Fu Xi circle on the lower half. Fifteen clean discs to paint, two tunnels under the rim, and the rest of the maze grows as dead ends.
  - Four layouts: 先天八卦 Fu Xi (choose your road), 后天八卦 King Wen (one road through the year in Shuo Gua order), 五行 five elements (earth at the centre), 九曲 nine stars (one road, nine stations).
  - Links between endings (circle, centre, or both), up to three extra discs on every road.
  - Paint chips: a Painted view with every disc in its five-element colour and name, a painting key on the guide sheet, and a painting_key.csv in the HD zip.
- **English / 中文.** A switch under the title; the choice is remembered. The HD kit's README comes in both languages.
- **Shows the solution.** The solution corridor can be painted in cobalt, with an animated trail running from the entry to the exit.

## Web tool (`index.html`)

Runs in any modern browser, with no install.

| Group | Controls |
|---|---|
| Walnut | shape; surface (maze or natural wrinkles); seed and *New walnut*; matched pair |
| Wrinkles | wrinkle depth (fired); wrinkle size (folds run from the base toward the tip, deeper at the base) |
| Maze | style (organic brain coral or clean lattice); corridor spacing; groove width; groove depth (fired); hand-drawn waver |
| Walnut body | roundness; lumps and irregularity; lean |
| Rim and route | clean rim on/off; flat framed top or round; flat top width, height, frame bead and the curve into the band (fired); one route with a tunnel under the rim, or two separate mazes |
| Size and mold | fired size; shrinkage %; minimum draft (6-piece mold); spare on/off, position, opening, funnel mouth and length; preview detail |

- **Live update.** Dragging a slider reshapes the walnut immediately as a quick preview. When you let go, it is rebuilt in full detail and made mold-safe in the background.
- **Views.** Porcelain, Solution (painted corridor plus animated trail), and Mold pieces (one colour per plaster piece).
- **Stats.** Fired size, groove depth kept, minimum draft, a mold-safe badge and the number of route steps.
- **Undo, redo and library.** Ctrl/Cmd+Z works too. *Save to library* keeps a design with a thumbnail, in this browser only.
- **Saving.**
  - **Build HD (print + mold kit)** makes one zip: the smooth master STL (about 1.9 million triangles, Z up, resting on Z = 0), the colour-coded OBJ of the mold pieces, one STL per piece, the parting lines, the spare, natch positions (CSV) and a printable natch knob, a guide sheet (with the solution route for mazes and numbered natch spots), a preview, the design file and a README with the checks. Every face of the smooth master is checked for draft and a pull is tested out of every face; where anything fails, the relief is softened locally and checked again. It runs in a background worker so the page stays usable. About 1–2 minutes, a pair about twice that.
  - **Design file (.json)** feeds the production script below (round maze walnuts only).
  - **Preview STL** is a lighter mesh for a quick look in a slicer.

To run it locally, open `index.html` in a browser. It loads three.js and fflate from a CDN.

## Production script (`production/walnut_maze_production.py`)

The HD button does the same job in the browser. The script stays for round maze walnuts if you prefer Python. It rebuilds a design at full resolution with the complete checks, and writes everything needed to print the master and make the mold.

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

The live preview's "depth kept" figure is for the preview mesh. The HD build's README gives the figure for the smooth master you'll cast.

## Mold logic in short

- **6 pieces:** pulls along ±X, ±Y and ±Z (four sides plus top and bottom). The rim lies in the four side pieces and releases sideways.
- **Draft:** minimum 3° by default (adjustable).
- **Tunnel:** the passage under the rim is an undercut by nature. The master leaves the two groove ends meeting the rim at the same spot, and you carve the short tunnel by hand at leather-hard. The guide sheet gives its angle.
- **Spare:** modelled on the rim, along the pull of the piece that holds it, so its walls have 5° draft.
- **Natches:** two per parting face, off-centre so the pieces only go together one way, 12 mm (fired) out from the parting line. Set the printed knob's anchor into the first piece you pour; the next piece forms the socket.

## Repository layout

```
index.html                 web tool
src/i18n.js                English / 中文 text for the page
src/core.js                generator: maze, classic shapes, natural wrinkles, rim, mold-safe softening (draft and pull test), STL/design export
src/hd.js                  HD build: smooth subdivision, softening on the smooth master, full checks, mold kit files
src/app.js                 page: controls, live preview, 3D view, solution animation, saving
production/                full-resolution build script and its requirements
docs/                      screenshots and an example guide sheet
```

## GitHub Pages

The tool runs from the repository root. In **Settings → Pages**, set *Build and deployment → Source* to **Deploy from a branch**, branch **main**, folder **/ (root)**.

## 中文简介

**核桃工作室**：为注浆瓷生成核桃造型。可以做迷宫球，也可以做经典文玩核桃（狮子头、虎头、官帽、鸡心、灯笼），表面为天然纹路或迷宫。程序会自动柔化纹路，保证 6 块石膏模都能顺利脱模（默认拔模角 3°）。

- **边：** 默认是平顶边带，两侧有细细的边框，核桃表面柔和地过渡到边上，方便彩绘。
- **配对（对）：** 镜像对，或同形但纹路各不相同（可调相似程度）。
- **注浆口与定位榫：** 注浆口做在边上；每个分模面两个定位榫，并附可打印的定位榫。
- **一键高清：** 在浏览器里生成光滑打印母模、各块模、分模线和说明图，打包成一个 zip；README 为中英双语。
- **语言：** 标题下方的按钮可在 English / 中文 之间切换。

- **月球与行星：** 月球、水星、金星、地球、火星使用真实高程数据；木星、土星、天王星、海王星和冥王星按规则生成；土星的边化作土星环。

- **起点与终点：** 迷宫的起点和终点是与沟槽同深的平底圆池，远离边，大小可分别调整，池底始终干净，便于装饰。路线上还可以均匀加入最多 12 个途中圆池，用来讲故事。
- **八卦卦象：** 一种占卜路线：从太极起点分为阴阳，再分四象，最后到达八个卦象终点，按伏羲先天八卦排列在下半部。共十五个可绘制的干净圆池，边下两条隧道，其余为死路。
  - 四种布局：先天八卦（选择你的路）、后天八卦（按《说卦》顺序贯穿一年的一条路）、五行（土居中央）、九曲（一条路，九个驿站）。
  - 终点之间可加连线（环、中，或两者），每条路上可再加最多三个圆池。
  - 彩绘：“彩绘”视图按五行颜色显示每个圆池及其名称，指导图上有彩绘图例，HD 压缩包里附 painting_key.csv。

- **表面顺滑：** 为了脱模而降低浮雕的地方，会在一片柔和宽阔的区域内降低，墙面上不再留下锯齿或毛刺。工作室里的滑块控制范围（关到最顺滑），每种设置都会重新检查拔模角和脱模路径。

在线使用：https://thircuir-gif.github.io/walnut-studio/
