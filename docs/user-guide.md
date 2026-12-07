# Chaos Game Lab - user guide

## 1. Getting started

**Open the app:** double-click `index.html` (or open the link your teacher gave you). It runs entirely in your browser; no
internet connection and no installation are needed. Use a current Chrome, Edge or Firefox.

If you downloaded a ZIP file, **extract it first** (right-click, "Extract all") and open `index.html` from the extracted
folder. Opening it from inside the ZIP preview does not work.

**Language:** the buttons **EN | HU** at the top right switch the whole app between English and Hungarian at any time (the pictures and
your settings stay). The app remembers your choice; the first time it uses the language of your browser.

The app has three tabs at the top:

| Tab | What it is for |
|---|---|
| **Tutorial** | Read this first. It explains the chaos game step by step, with live diagrams and "Open in lab" buttons. |
| **Polygon lab** | The classic chaos game: corners of a polygon, a jump ratio, optional extra points and rules. |
| **IFS lab** | The general version: a table of affine maps, each with a probability. |

## 2. The idea in one minute

Pick some target points. Start anywhere. Repeat many times: choose a target at random and move a fraction **r** of the way
towards it, then mark the new position. The marks do not fill the area randomly; they build up a precise pattern, a
**fractal**. The Tutorial explains why. The labs let you change every ingredient and watch the result.

## 3. The Tutorial tab

Scroll through the numbered sections. The pictures are generated live by the same program as the labs.

- **Open in lab** buttons load the matching example into the Polygon lab or the IFS lab.
- Section 7 and section 10 list **experiments** to try.
- Use the browser's scroll bar; there is nothing to configure.

## 4. The Polygon lab

### 4.1 Screen layout

- **Left panel:** all settings.
- **Centre:** the picture. Mouse wheel = zoom (towards the mouse pointer), drag = move. The line under the picture shows the progress and the zoom.
  Zooming recomputes the fractal itself, so it stays sharp; see [Zooming](#zooming) below. **Reset view** brings back the full picture.
- **Toolbar above the picture:** switch between *Fractal* and *Step-by-step*, *Reset view*, *Save PNG*.

### 4.2 Preset

The drop-down lists ready-made examples in groups: *Classic*, *Polygons + extra points*, *Restriction rules* and, once you
have saved some, *My presets*. Choosing one fills in all controls and shows a short description. As soon as you change any
control, the drop-down shows **- custom -**.

| Button | What it does |
|---|---|
| **Save as...** | Saves the current settings as your own preset (you type a name). |
| **Delete** | Deletes the selected preset of yours (built-in presets cannot be deleted). |
| **Export** | Downloads all your presets as a `.json` file (`my-chaos-presets.json`; `my-ifs-presets.json` in the IFS lab), to keep or to give to someone. |
| **Import** | Loads presets from such a file. Imported presets are added to yours. |

Your presets are stored **in this browser**. If you use another browser or another computer, or the browser's data is
cleared, they are gone, so **Export** the ones you want to keep.

### 4.3 Game settings

| Control | Meaning |
|---|---|
| **Vertices n** | Number of corners of the polygon (3 to 12). Vertex 0 is at the top; the others are numbered counter-clockwise. |
| **Jump r** | The fraction of the distance travelled towards the chosen target. 0.5 = half-way. The slider covers 0.05 to 0.95; the number box accepts 0.01 to 0.99. |
| **1/2, 1/3, 2/3, 0.618** | Quick values for r. |
| **Touch** | Sets r so that neighbouring copies of the picture *just touch* for the current n (for example 0.5 for a triangle, 0.618 for a pentagon). |
| **Rotation** | Rotates the polygon (degrees). |
| **side midpoints** | Adds the midpoint of every side as an extra target. |
| **centre** | Adds the centre of the polygon as an extra target. |

### 4.4 Restriction rule

Each checkbox forbids one vertex *relative to the previously chosen one*:

- **same**: the same vertex twice in a row is forbidden.
- **+1**: the next vertex counter-clockwise after the previous one is forbidden.
- **+2**, **+3**, ...: the vertex two, three, ... places after the previous one is forbidden.

Extra targets (midpoints, centre) are never restricted. If your rules forbid *everything* after some vertex, a red message
appears and the rule is ignored at that vertex. Try the presets in the *Restriction rules* group first.

### Zooming

Wheel = zoom, drag = move, *Reset view* = back to the whole picture (you can zoom out to half of that, and in to about x10^12).

- **Polygon lab:** the fractal itself is recomputed at every zoom step, so the detail stays sharp, **as long as no restriction rule is
  ticked**. With rules, zooming only enlarges the dots, so the picture gets grainy (choose more *Points*), and the status line says
  *deep zoom needs no restriction rules*.
- **IFS lab:** always recomputed. The status line shows the zoom factor and *deep zoom: N parts* (how many small copies are being
  drawn). *detail limited at this depth* means that the maps overlap so much (the fern at very deep zoom) that the program stopped
  splitting the picture; the result is still correct, but less detailed.
- While you zoom or drag the picture is recomputed after each step; a short flicker is normal.

### 4.5 Display settings

| Control | Meaning |
|---|---|
| **Points** | How many jumps are computed: 1, 5 or 20 million. More points give a smoother picture but take longer. |
| **Colour by** | *density*: colour shows how often a spot was visited. *last vertex chosen*: colour shows which vertex was chosen last, which reveals the self-similar copies. *vertex two steps back*: colour by the choice before the last one; it splits each copy into smaller coloured copies. |
| **Colour map** | viridis, magma, fire, ice, rainbow, mono. |
| **Gamma** | Below 1 makes faint areas brighter; above 1 makes them darker. |
| **Brightness** | Overall brightness. |

Display settings change the picture instantly; *Points* and *Colour by* recompute it.

### 4.6 The facts box

Shows the number of targets **m**, the copy scale **s = 1 - r**, and the **similarity dimension** `ln m / ln(1/s)`:

- It is exact only when the copies do not overlap.
- If the copies overlap or tile the area, the box says the shape is filled (D = 2).
- With restriction rules the number of copies changes, so no dimension is shown.

### 4.7 Step-by-step mode

Click **Step-by-step** above the picture to watch the game one jump at a time.

| Control | Meaning |
|---|---|
| **Play / Pause** | Runs the game automatically. |
| **Step** | One jump. |
| **+10** | Ten jumps. |
| **Reset** | Starts again. |
| **speed menu** | Jumps per second (1 to 2000). |
| **Show marks** | Vertex discs with numbers, the polygon outline and the last jump (dashed line towards the chosen vertex, white line for the move). Switch it **off** for a clean picture. |

The status line explains the last jump. The start point is arbitrary; the first jumps just bring it into the pattern.
Mouse wheel and drag work here too.

### 4.8 View as IFS

The button at the bottom of the left panel writes the current game as a table of affine maps and opens it in the IFS lab.
It does not work while restriction rules are active (an IFS cannot express them).

## 5. The IFS lab

An **iterated function system** is a set of maps. In each step one map is chosen at random (with its probability p) and
applied to the current point:

```
x' = a*x + b*y + e
y' = c*x + d*y + f
```

`a, b, c, d` stretch, rotate and shear; `e, f` shift.

### 5.1 Maps table

- Each row is one map; edit any number directly. The picture updates immediately.
- **+ Add map** adds a row (up to 12). The **x** button at the end of a row removes it (at least one map must remain).
- The round button (**&#9679;**) next to the x **switches a map off and on** without deleting it. A switched-off map (hollow button, dimmed row) stays
  in the table with all its numbers but is left out of the picture, so you can see what it contributes: switch it off, look, switch it on again.
  The other maps keep their colours and the probabilities of the remaining maps are rescaled. In the Show maps overlay a switched-off map is a faint
  dashed outline without grips; in step-by-step mode it is never chosen. The facts box says how many maps are off, and a warning appears if all of
  them are. The switch is saved with your presets.
- The coloured dot in front of a row is the colour of that map in the picture.
- **automatic probabilities**: the probabilities are computed as `p proportional to |a*d - b*c|` (the area scaling of each map).
  The p column is locked and shows the computed values. A map with zero area (like the fern's stem) still gets 1 % of the weight.
- If you type probabilities yourself and they do not add up to 1, they are rescaled; the facts box tells you the sum.

### 5.2 Warnings

A map must **shrink** distances (be *contractive*). If the largest stretch factor of a map is 1 or more, the app warns you
(for example "Map 2 is not contractive ... 1.12"). The picture may then spread out, flicker or not settle. This is a useful
experiment, not an error.

### 5.3 Show maps

When **Show maps** is on, the picture shows

- a dashed white box: the bounding box of the whole picture;
- one coloured, numbered parallelogram per map: the image of that box under the map.

Because the picture is made of the parts that the maps produce, each parallelogram contains a small copy of the whole picture.
This is the most important diagram for understanding an IFS.

**Dragging the boxes.** With **Show maps** on (fractal mode) every box has four grips, and the table follows as you drag:

- drag inside a box (or its coloured dot) to **move** it;
- drag the **red** corner to change where the x direction goes (stretch, shear, rotate);
- drag the **green** corner to change where the y direction goes;
- drag the **white** corner to **rotate and scale** the whole box with its shape kept.

The picture is recomputed when you release the mouse. Dragging on empty canvas still moves the view; the wheel zooms.
Turn **Show maps** off to get the plain picture without grips. The grips are not available in step-by-step mode, and the preset drop-down
shows **- custom -** after you drag. A tip line under the picture repeats these instructions.

**Zooming is real.** The wheel zooms into the fractal itself, not into a pixel picture: each copy is recomputed, so detail stays sharp
up to about x10^12. For heavily overlapping systems (such as the fern) the status line may say *detail limited at this depth*.

### 5.4 Display settings

The same as in the Polygon lab (*Points*, *Colour by* with *last map used* / *map used two steps back*, *Colour map*, *Gamma*,
*Brightness*).

### 5.5 Step-by-step mode

Like in the Polygon lab, plus:

- **start x, y**: where the walk starts (orange ring, labelled **P0 (start)**). Try a start far from the picture, for example
  (3, 3), and watch the first jumps pull the point in.
- The first 12 points are labelled P1, P2, ...
- A **log** below the picture lists the last 8 jumps: the chosen map, the point before and after.
- **Show marks** hides the labels, the start ring, the last-jump line and the axes. **Show maps** is separate and hides or shows
  the parallelograms.

### 5.6 Presets

Same buttons as in the Polygon lab. Built-in presets: Sierpinski triangle, Sierpinski carpet, Koch curve, Heighway dragon,
Levy C curve, Barnsley fern, fractal tree, maple leaf and spiral. Your own presets are stored separately from the Polygon lab's.

## 6. Saving a picture

Click **Save PNG**. The file is `chaos-game.png` (Polygon lab) or `ifs.png` (IFS lab), 800 x 800 pixels, and it contains
**exactly what you see on the canvas**, including the current zoom.

- **With explanations:** leave *Show maps* / *Show marks* on. (With *Show maps* on, the box grips are part of the picture, too.)
- **Pure result:** switch off **Show maps** (IFS lab) and, in step mode, **Show marks**, then click Save PNG.
  Note that **Show maps is on by default in the IFS lab**, so switch it off before saving a clean picture.
- Zoom and drag first to frame the picture the way you want it. In step-by-step mode the view is zoomed out so that the start
  point and first jumps fit; zoom in to frame the finished shape.

Browsers save the file in the usual download folder.

## 7. Tips and experiments

1. Triangle, drag **r** slowly from 0.3 to 0.8: filled, then the Sierpinski triangle, then dust.
2. Use **Touch** when you change **n** to see the polygon fractals appear.
3. Colour by *vertex two steps back* to see the structure inside each copy.
4. Zoom deep into any picture with the mouse wheel; if it looks the same, it is self-similar. (The IFS lab and restriction-free polygon games zoom
   into the real fractal, so detail stays sharp; games with restriction rules just get grainy: choose *20 million* points.)
5. In the IFS lab open the fern and switch its maps off one at a time with the round button: you see which part of the plant each map draws.
   Then switch **Show maps** on and change a single number to see what it controls.
   Better still, drag a box by its green corner and watch the numbers b and d change.
6. Set an **a** value to 1.1 and read the warning.
7. In the Polygon lab, set up a game and click **View as IFS**: the polygon game *is* an IFS.

## 8. Troubleshooting

| Problem | What to do |
|---|---|
| The page is blank or the picture never appears | Use a current Chrome, Edge or Firefox. Reload the page. If you opened it from a ZIP, extract the ZIP first. |
| The picture is grainy | Increase **Points**, or lower the zoom. |
| The picture is very dim (for example Koch curve, pentagon with rules) | Increase **Brightness** or lower **Gamma**. |
| The picture is empty or a single line | Your rules or maps may confine the walk to a line or a point. Untick rules, or check the maps table and the warnings. |
| The computer feels slow | Use **1 million** points. |
| My presets disappeared | They are stored per browser. Use **Export** regularly and **Import** to restore. If the browser blocks saving, the status line says so. |
| **Import** says the file is not valid | Use a file created by **Export**. |
| Some text is in the wrong language | Click **EN** or **HU** again at the top right. Names you typed yourself (your presets) are not translated. |
| The picture flickers while I move the mouse wheel | That is normal; it is recomputed after each zoom step. |
| I cannot drag the boxes | Switch **Show maps** on and use *Fractal* mode (not step-by-step). Dragging on empty canvas moves the picture instead. |
| *detail limited at this depth* appears | Zoom out a little, or accept the lower detail (see Zooming). |
| Zooming in the Polygon lab gives a grainy picture | A restriction rule is ticked. Untick it for a sharp zoom, or use more **Points**. |

## 9. Glossary

- **Chaos game**: the random jumping game described above.
- **Fractal**: a shape with detail at every scale, often self-similar.
- **Self-similar**: made of smaller copies of itself.
- **Similarity dimension**: `ln m / ln(1/s)` for m copies scaled by s.
- **IFS**: iterated function system, a set of maps applied at random.
- **Affine map**: a stretch/rotation/shear plus a shift.
- **Contractive**: shrinks distances; required for the IFS picture to settle.
- **Attractor**: the picture that the walk converges to.
- **Deep zoom**: zooming by recomputing the small copies of the fractal instead of enlarging pixels.
- **Density**: how often a spot of the picture was visited.
