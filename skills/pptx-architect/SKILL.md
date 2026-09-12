---
name: pptx-architect
description: "Universal PowerPoint Architect — deep spatial, narrative, and formatting intelligence for any .pptx file. Use when building, redesigning, or surgically improving a presentation. Handles entity identification, spatial/geometric layout analysis, content classification, screenshot-based verification, and narrative flow. Wraps document-skills:pptx for mechanics. Activate for any @-referenced .pptx file or when the user mentions deck, slides, or presentation."
---

# Universal PowerPoint Architect

This skill provides analysis and design intelligence. It calls `document-skills:pptx` for all mechanics (unpacking XML, editing, packing, rendering). Use this skill to decide *what* to build and *why* before touching anything.

---

## Quick Setup

**Templates are at:** `~/.claude/pptx-templates/`  
**Catalog (layouts, colors, when to use each):** `~/.claude/pptx-templates/CATALOG.md`  
**Common errors, fixes, heuristics:** `~/.claude/pptx-templates/COMMON_UPDATES.md` ← **read this first on any edit or audit pass**

```
~/.claude/pptx-templates/
├── CATALOG.md                        ← Layout/color reference for all three
├── COMMON_UPDATES.md                 ← Common errors, fixes, heuristics — read before editing
├── PwC_ppt_template.potx             ← PRIMARY — 99 slides, 75 layouts (default base)
├── Slide Template.pptx               ← 25 slides, 14 layouts — minimal/generic
└── GenAI_RFP_Template_Slides.pptx   ← 27 slides, 43 layouts — AI/tech/RFP
```

**Starting a new deck:**
1. Always start from `PwC_ppt_template.potx` — it is the default base
2. Read `COMMON_UPDATES.md` for recurring issues before writing any XML
3. Browse all three templates in `CATALOG.md` for the best layout per slide
4. `cp "~/.claude/pptx-templates/PwC_ppt_template.potx" ./my-deck.pptx`
5. `python3 scripts/thumbnail.py my-deck.pptx` → view available layouts
6. `python3 scripts/office/unpack.py my-deck.pptx unpacked/` → begin editing

---

## Design Identity (Default Standards)

**The PwC template is the primary design authority.** When in doubt about any visual decision, default to PwC conventions. Layout structures can come from any template; everything else comes from PwC.

### Colors — use PwC palette by default
| Token | Hex | Use |
|-------|-----|-----|
| `accent1` | `FD5108` | Primary brand color — callouts, highlights, key metrics, icons |
| `accent2` | `FE7C39` | Secondary — supporting charts, secondary icons |
| `accent3` | `FFAA72` | Tertiary — subtle fills, background accents |
| `accent4` | `A1A8B3` | Steel gray — muted labels, dividers |
| `lt2` | `EBEBEB` | Light gray — alt row fills, card backgrounds |
| `dk1` | `000000` | Body text |
| `lt1` | `FFFFFF` | Background |

Override to another template's palette only when explicitly requested or when the output deck is based on that template.

### Fonts — Georgia + Arial (PwC standard)
| Element | Font | Size | Weight |
|---------|------|------|--------|
| Slide title | Georgia | 36–44pt | Bold |
| Section header | Georgia | 28–32pt | Bold |
| Insight headline | Georgia | 28–36pt | Bold |
| Body text | Arial | 14–16pt | Regular |
| Table headers | Arial | 12–13pt | Bold |
| Captions / labels | Arial | 10–12pt | Regular |
| Metric number | Georgia | 48–72pt | Bold |
| Metric label | Arial | 12–14pt | Regular |

### Icons — color with PwC accent1 (`FD5108`) by default
```javascript
const iconData = await iconToBase64Png(FaChartBar, "#FD5108", 256);
```
Use `accent2` (`FE7C39`) for secondary icons on the same slide to avoid repetition. Use `accent4` (`A1A8B3`) for decorative/utility icons that should not draw attention.

### Title Pages — always use PwC layouts
Prefer in order:
1. `Title Slide` — full-page, dark background, large title
2. `Title Slide Image` — title over a photo
3. `Section Header` / `Section Header 2` / `Section Header 3` — between chapters

### Chart Colors — PwC series palette
```javascript
chartColors: ["FD5108", "FE7C39", "FFAA72", "A1A8B3", "CBD1D6"]
```

### Layouts — draw from all three templates
The layout structure (number of columns, image placement, stat grids, etc.) can come from any template. Copy the slide XML from the source template and apply PwC colors/fonts on top. See `CATALOG.md` for the full layout inventory across all three.

---

## Full Workflow

```
0. COMMON    → Read COMMON_UPDATES.md — check known errors before touching anything
1. TEMPLATE  → Pick from catalog; copy to working dir
2. THEME     → Extract and lock the color palette
3. CENSUS    → Map every entity: tag, coordinates, content
4. ZONES     → Assign each entity to a slide zone
5. CLASSIFY  → Assign each entity a content type
6. DECIDE    → Apply format rules from Zone + Content Type
7. AUDIT     → Cross-slide alignment; snap outliers
7b. FORMAT   → Text-fit, insets, gutters, font hierarchy, autofit (Phase 5b)
8. NARRATIVE → Deck spine check; story arc; audience fit
9. PROPOSE   → Write Visual Change-log before any edits
10. EDIT     → Surgical XML edits via document-skills:pptx
11. RENDER   → Convert to slide images (soffice + pdftoppm)
12. VERIFY   → Screenshot spatial check + issue list
13. LOOP     → Fix → re-render → re-verify until clean pass
```

---

## Phase 1: Theme & Color Extraction

**Run before any edit — never introduce arbitrary hex colors.**

```bash
python3 -c "
import zipfile
with zipfile.ZipFile('presentation.pptx') as z:
    print(z.read('ppt/theme/theme1.xml').decode()[:4000])
"
```

Extract and record these tokens:

| Token | Role |
|-------|------|
| `dk1` | Primary text |
| `lt1` | Background |
| `dk2` | Secondary text / dark variant |
| `lt2` | Alt background / muted fill |
| `accent1` | Primary brand / key callouts |
| `accent2`–`accent6` | Supporting elements |

**Only use these tokens in all edits.** This ensures every addition looks native.

**Template palettes (pre-extracted):**

| Template | accent1 | accent2 | accent3 | dk2 |
|----------|---------|---------|---------|-----|
| PwC | `FD5108` (orange) | `FE7C39` | `FFAA72` | `000000` |
| GenAI RFP | `D04A02` (burnt orange) | `FFB600` (gold) | `E0301E` (red) | `000000` |
| Slide Template | `D04A02` (burnt orange) | `E0301E` (red) | `FFB200` (gold) | `7D7D7D` |

---

## Phase 2: Entity Census & Spatial Mapping

**EMU Reference:** 1 inch = 914,400 EMU. Standard 16×9 = 9,144,000 × 5,143,500 EMU (10" × 5.625")

For every slide, enumerate every element before touching anything:

```
Entity ID | XML Tag          | x (in) | y (in) | w (in) | h (in) | z-order | Content Summary
----------|------------------|--------|--------|--------|--------|---------|----------------
sp1       | <p:sp>           | 0.50   | 0.30   | 9.00   | 0.80   | 1       | "Quarterly Review" (title)
sp2       | <p:sp>           | 0.50   | 1.20   | 5.50   | 3.80   | 2       | 4 bullet points
pic1      | <p:pic>          | 6.20   | 1.20   | 3.30   | 3.80   | 3       | Team photo
gf1       | <p:graphicFrame> | 0.50   | 1.20   | 9.00   | 3.50   | 2       | Bar chart
sp3       | <p:sp>           | 0.50   | 5.10   | 9.00   | 0.35   | 4       | "Confidential" (footer)
```

**Extract all positions from a slide:**

```bash
python3 -c "
import defusedxml.minidom as md
EMU = 914400
doc = md.parse('unpacked/ppt/slides/slide1.xml')
for tag in ('sp', 'pic', 'graphicFrame', 'grpSp'):
    for el in doc.getElementsByTagNameNS('*', tag):
        nm_els = el.getElementsByTagNameNS('*', 'cNvPr')
        off_els = el.getElementsByTagNameNS('*', 'off')
        ext_els = el.getElementsByTagNameNS('*', 'ext')
        if nm_els and off_els and ext_els:
            nm = nm_els[0].getAttribute('name')
            x = int(off_els[0].getAttribute('x')) / EMU
            y = int(off_els[0].getAttribute('y')) / EMU
            w = int(ext_els[0].getAttribute('cx')) / EMU
            h = int(ext_els[0].getAttribute('cy')) / EMU
            print(f'[{tag}] {nm}: x={x:.2f}\" y={y:.2f}\" w={w:.2f}\" h={h:.2f}\"')
"
```

---

## Phase 3: Zone Classification

Zone determines size, weight, and spacing. Every entity gets one zone.

| Zone | Y Range (16×9) | X Range | Typical Role |
|------|----------------|---------|--------------|
| **Eyebrow** | 0"–0.5" | any | Section label, deck title, slide number |
| **Title** | 0.2"–1.2" | any | Slide headline, key assertion |
| **Hero** | 1.0"–4.5" | 0"–10" | Primary content — body, image, chart |
| **Sidebar** | 1.0"–4.5" | >5.5" | Secondary content |
| **Footer** | >4.7" | any | Disclaimers, page marks |
| **Full-bleed** | 0"–5.625" | 0"–10" | Background image or wash |

**Cross-slide rule:** The same zone must share coordinates across all slides. Audit and snap any outliers before editing content.

---

## Phase 4: Content Classification & Format Decision

Zone + Content Type together drive every formatting decision.

| Type | Font Size | Weight | Color | Alignment |
|------|-----------|--------|-------|-----------|
| **Insight Headline** | 28–36pt | Bold | accent1 | Left or center |
| **Metric Callout** | 48–72pt number / 12–14pt label | Bold number | accent1 / muted | Center |
| **Narrative Body** | 14–16pt | Regular; bold headers | dk1 | Left |
| **Supporting Detail** | 10–12pt | Regular | dk1 at 60% opacity | Left |
| **Section Label** | 10–12pt | Bold / spaced caps | accent2 | Left |
| **Quote / Testimonial** | 18–22pt | Italic | dk2 | Center or indented |
| **Table / Grid** | 11–13pt | Bold headers | dk1 | Left |
| **Process / Timeline** | 12–14pt | Bold step numbers | accent1 | Left |
| **Image Caption** | 10pt | Regular | dk1 at 60% | Center |
| **Stat Block** | 48–72pt / 12pt context | Bold stat | dk1 | Center |

**Scaling rule:** A Metric Callout in Hero zone → 60–72pt. Same type in a Sidebar → 36–48pt.

---

## Phase 5: Alignment, Spacing & Visual Polish

**Snap rules (enforce before content edits):**

1. **Title baseline**: Title boxes must share the same `x`, `w`, `y` across all slides. Tolerance ±1pt (1,270 EMU).
2. **Column left edge**: All body elements in a column share the same `x`. Tolerance ±3pt (38,100 EMU).
3. **Vertical rhythm**: Measure gap between first sibling pair; enforce on all subsequent pairs (±5pt).
4. **Margin symmetry**: Left = right margin. Minimum 0.5" from all edges.
5. **Grid snap**: Coordinates not on 0.05" increments are accidental. Snap to nearest 0.1".

**EMU quick reference:**

| Inches | EMU |
|--------|-----|
| 0.1" | 91,440 |
| 0.25" | 228,600 |
| 0.5" | 457,200 |
| 1.0" | 914,400 |
| 2pt border | 25,400 |
| 2.25pt border | 28,575 |
| 3pt border | 38,100 |

**Background-Match Border Trick** — card separation without visible lines:
```xml
<a:ln w="28575">
  <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>  <!-- match lt1 exactly -->
</a:ln>
```

**Zebra-stripe tables:**
- Odd rows: `lt1` at 100%
- Even rows: `accent1` at 5% opacity → `<a:schemeClr val="accent1"><a:lumMod val="5000"/></a:schemeClr>`
- Remove all vertical borders: `<a:ln><a:noFill/></a:ln>`

**Semantic bolding** — bold 1–3 "impact words" per line only:
```xml
<a:r><a:rPr b="0"/><a:t>Revenue grew </a:t></a:r>
<a:r><a:rPr b="1"/><a:t>43%</a:t></a:r>
<a:r><a:rPr b="0"/><a:t> year-over-year.</a:t></a:r>
```

---

## Phase 5b: Format Quality & Text-Fit Verification

**Run on every slide before packing.** Format failures are invisible in XML but visible in PowerPoint — a shape that looks correct in XML may clip text, crowd content, or break the visual grid at render time.

---

### Text-to-Shape Fit (Most Critical Check)

PowerPoint does not reflow text outside its shape bounds. If total text height exceeds available shape height, text is clipped or autofit shrinks it to unreadable sizes. Calculate this before writing any text shape.

**Formula:**
```
available_h = shape_h_EMU - tIns_EMU - bIns_EMU
line_h_EMU  = font_size_pt × 12,700 × line_spacing_factor   (default factor = 1.15)
total_text_h = Σ(line_h × lines_in_paragraph) + Σ(spcBef + spcAft per paragraph)
```

- `tIns` / `bIns` defaults: **45,720 EMU** each (0.05") if not set in `a:bodyPr`
- `lIns` / `rIns` defaults: **91,440 EMU** each (0.1") — reduce usable width accordingly
- Rule: if `total_text_h > available_h × 0.90`, the shape is at overflow risk → fix it

**Font size → line height reference:**

| Font Size | Line Height EMU (×1.15) | Lines per inch |
|-----------|------------------------|----------------|
| 8pt  | 116,840 | 7.8 |
| 9pt  | 131,445 | 7.0 |
| 10pt | 146,050 | 6.3 |
| 11pt | 160,655 | 5.7 |
| 12pt | 175,260 | 5.2 |
| 13pt | 189,865 | 4.8 |
| 14pt | 204,470 | 4.5 |
| 16pt | 233,680 | 3.9 |
| 18pt | 262,890 | 3.6 |
| 20pt | 292,100 | 3.2 |
| 24pt | 350,520 | 2.6 |
| 28pt | 408,940 | 2.2 |
| 32pt | 467,360 | 1.9 |
| 36pt | 525,780 | 1.7 |
| 44pt | 642,620 | 1.4 |

**Shape capacity planning (quick check):**
```python
shape_h_in   = shape_h_EMU / 914400
available_in = shape_h_in - (tIns_EMU / 914400) - (bIns_EMU / 914400)
line_h_in    = (font_size_pt / 72) * line_spacing_factor   # e.g. 11pt → 0.176"
max_lines    = available_in / line_h_in
```

Example: 1.2" tall card, default insets, 11pt text → available = 1.1" → max ~6.25 lines.

**Fix options when shape is too small:**
1. Reduce font size 1–2pt
2. Increase shape height (adjust siblings/gutters accordingly)
3. Trim content — move detail to notes
4. Add `<a:normAutofit/>` as a safety net (never as the primary fix)

---

### Internal Padding (Inset) Standards

Set explicitly on every text shape's `<a:bodyPr>`. Zero inset = text touching the edge = always wrong.

| Shape Type | lIns | rIns | tIns | bIns |
|------------|------|------|------|------|
| Card body / content area | 91,440 | 91,440 | 91,440 | 91,440 |
| Card header / banner bar | 91,440 | 91,440 | 45,720 | 45,720 |
| Badge / pill label | 91,440 | 91,440 | 45,720 | 45,720 |
| Title placeholder | 457,200 | 457,200 | 91,440 | 91,440 |
| Footnote / caption | 45,720 | 45,720 | 22,860 | 22,860 |

XML form:
```xml
<a:bodyPr lIns="91440" rIns="91440" tIns="91440" bIns="91440">
```

---

### Gutter & Gap Consistency

**Column gutters:** `gap = next.x − (this.x + this.w)`. All gutters in a row must be equal ± 45,720 EMU (0.05").

**Row gaps:** `gap = next.y − (this.y + this.h)`. All gaps in a column must be equal ± 45,720 EMU.

**Minimum gutter:** 91,440 EMU (0.1") between any two shapes. Closer than this looks merged.

| Layout | Column Gutter | Row Gap |
|--------|---------------|---------|
| 2-column | 0.15"–0.2" (137,160–182,880) | 0.1"–0.15" |
| 3-column | 0.1"–0.15" (91,440–137,160) | 0.1" |
| 4-column | 0.075"–0.1" (68,580–91,440) | 0.1" |

---

### Slide Margin Enforcement

Safe area: left/top ≥ 0.2" **(182,880 EMU)**, right ≤ 9.8" **(8,953,920 EMU)**, bottom ≤ 5.4" **(4,937,760 EMU)**.

Any shape outside this will be clipped or fall off-slide. Nudge inward to fix.

---

### Font Size Hierarchy

No body text may be ≥ its parent header size. Enforce this order on every slide:

| Element | Range | Min | Max |
|---------|-------|-----|-----|
| Slide title | 24–32pt | 20pt | 40pt |
| Card / section header | 13–18pt bold | 11pt | 22pt |
| Subheader / label | 11–14pt bold | 10pt | 16pt |
| Body / bullet text | 10–13pt | 9pt | 14pt |
| Caption / footnote | 8–10pt | 8pt | 11pt |
| Hero stat / metric | 32–60pt bold | 24pt | 72pt |

If any body run is ≥ its header: reduce body or increase header. Never let supporting detail compete visually with structure.

---

### Autofit Policy

| Shape type | Setting |
|------------|---------|
| Dense text body (bullets, paragraphs) | `<a:normAutofit/>` — safe shrink fallback |
| Fixed header / banner / badge | `<a:spAutoFit/>` or no autofit + exact sizing |
| Hero stat / large number | No autofit — size shape to fit exactly |
| Title placeholder | Inherit from master — do not override |

Add inside `<a:bodyPr ...>`:
```xml
<a:bodyPr ...>
  <a:normAutofit/>   <!-- shrinks text if shape is too small -->
</a:bodyPr>
```

---

### Semantic Bolding Rules

- Bold **1–3 key words or phrases** per line — the terms that paraphrase the statement
- Never bold an entire sentence or paragraph
- Bold should feel editorial: a reader skimming only the bold text should get the main point

```xml
<!-- Correct -->
<a:r><a:rPr b="0"/><a:t>Migration completes in </a:t></a:r>
<a:r><a:rPr b="1"/><a:t>12 weeks</a:t></a:r>
<a:r><a:rPr b="0"/><a:t> on the critical path.</a:t></a:r>

<!-- Wrong — entire sentence bolded -->
<a:r><a:rPr b="1"/><a:t>Migration completes in 12 weeks on the critical path.</a:t></a:r>
```

---

### Bullet Spacing — Fill Available Space

When a text panel has significantly more vertical space than its text occupies, distribute the surplus as `spcAft` so bullets fill the shape evenly rather than clustering at the top.

```
surplus_h   = available_h - total_text_h
spcAft_EMU  = surplus_h / num_paragraphs
spcAft_pts  = spcAft_EMU / 12,700
```

- Cap `spcAft` at ~120pt (`val="12000"`) for comfortable reading; 200pt (`val="20000"`) absolute max
- Apply the **same value** to every bullet paragraph in the shape
- Apply the **same value** across sibling panels (VVPanel + RollbackPanel must match)
- Do not add spacing to compact shapes (headers, badges, single-line labels)

```xml
<a:pPr>
  <a:spcBef><a:spcPts val="0"/></a:spcBef>
  <a:spcAft><a:spcPts val="8000"/></a:spcAft>
</a:pPr>
```

### Card Text Shape Must Match Card Background

After any width or position change to a card background, verify its sibling text shapes match:
```
text_shape.x  = card_bg.x  (or + lIns if text box is inset)
text_shape.cx = card_bg.cx (or - lIns - rIns)
```
Mismatched cx is the most common cause of card text visually overflowing the card.

### Format Audit Checklist (run before every pack)

```
[ ] Every text shape: total_text_h < available_h × 0.90
[ ] No shape has 0 inset on any side
[ ] All card body shapes: inset ≥ 91,440 EMU on all four sides
[ ] Card text shape cx matches card background cx (minus insets)
[ ] Column gutters consistent across all columns (± 0.05")
[ ] Row gaps consistent down all rows (± 0.05")
[ ] No shape bleeds past slide safe area (check actual slide dimensions first)
[ ] Font size hierarchy intact — no body text ≥ its parent header
[ ] Bold limited to 1–3 key words per line (not full paragraphs)
[ ] Dense text shapes have <a:normAutofit/> set
[ ] Hero/stat shapes sized to content (no autofit)
[ ] Bullet panels: spcAft set to fill available space evenly (consistent across siblings)
[ ] Title placeholder left at master default (not overridden)
[ ] Slide dimensions verified before any coordinate work (see COMMON_UPDATES #13)
```

---

## Phase 6: Narrative & Audience Intelligence

**Cross-slide analysis (run on full deck):**

1. Extract title + first body line of every slide (the "spine").
2. Identify the Main Thread — the single argument each slide advances.
3. Check: does Slide N's conclusion set up Slide N+1's premise? Flag logic jumps.
4. Identify tone breaks (data → testimonial without transition).
5. Flag repeated layouts (same structure 3+ slides in a row).

**Story arc:**

| Position | Expected | Flag if |
|----------|----------|---------|
| Slides 1–2 | Problem or opportunity | Opens with agenda |
| Slides 3–4 | Stakes / why it matters | No emotional hook |
| Middle | Evidence + solution | Evidence without conclusion |
| Last 2 | Outcome + single CTA | Multiple competing CTAs |

**Audience scaling:**

| Mode | Reduction | Title | Body | Data |
|------|-----------|-------|------|------|
| Executive | –60% | Single Insight Headline | Max 3 bullets ≤8 words | Move to notes |
| Technical | 0% | Descriptive, precise | Tables, detail | On slide |
| Investor | –40% | Metric-forward | 3–5 proof points | Big numbers |
| General | –20% | Action-oriented | Plain language | Annotated |

---

## Phase 7: Screenshot-Based Spatial Verification

After rendering, perform geometric verification — not just visual impression.

**Coordinate mapping at 150 DPI:**
- 1 inch = 150 pixels → 10"×5.625" slide = 1500×844 pixels
- Entity at x=0.5", y=1.2" → pixel (75, 180)
- Entity at x=6.2", y=3.0" → pixel (930, 450)

**When examining a screenshot:**
1. Overlay a mental 1" grid (every 150px).
2. Identify each visible element by position.
3. Convert pixel position to inches → match to Phase 2 census table.
4. Any mismatch → trace to `<a:off>` in XML, correct, re-render.

**Checklist (every slide image):**
```
[ ] Title baseline consistent across all slides (±5px)
[ ] Body left edge consistent within column across slides (±5px)
[ ] No element past slide boundary (right ≤ 1500px)
[ ] Equal gaps between siblings — measure pixel distances
[ ] No overlapping bounding boxes
[ ] Bold titles dominate body text visually
[ ] All text passes squint contrast test
[ ] Images not distorted (aspect ratio preserved)
[ ] Footer clear of body content
[ ] All 4 edges ≥ 75px margin (0.5")
[ ] Decorative lines not broken by 2-line title wraps
[ ] No leftover placeholder text
[ ] Icons/shapes contrast against their background
```

---

## PowerPoint Object Reference

### Shapes (p:sp with prstGeom)

**Basic Geometry**
```
rect, roundRect, round1Rect, round2SameRect, round2DiagRect
snip1Rect, snip2SameRect, snip2DiagRect, snipRoundRect
ellipse, triangle, rtTriangle, parallelogram, trapezoid
diamond, pentagon, hexagon, heptagon, octagon, decagon, dodecagon
```

**Arrows & Chevrons**
```
rightArrow, leftArrow, upArrow, downArrow
leftRightArrow, upDownArrow, quadArrow
bentArrow, bentUpArrow, uturnArrow, circularArrow
leftCircularArrow, leftRightCircularArrow, swooshArrow
stripedRightArrow, notchedRightArrow, homePlate, chevron
rightArrowCallout, leftArrowCallout, upArrowCallout, downArrowCallout
leftRightArrowCallout, quadArrowCallout
curvedRightArrow, curvedLeftArrow, curvedUpArrow, curvedDownArrow
```

**Stars & Banners**
```
star4, star5, star6, star7, star8, star10, star12, star16, star24, star32
ribbon, ribbon2, ellipseRibbon, ellipseRibbon2
horizontalScroll, verticalScroll
wave, doubleWave, irregularSeal1, irregularSeal2
```

**Callouts**
```
wedgeRectCallout, wedgeRoundRectCallout, wedgeEllipseCallout
cloudCallout, borderCallout1, borderCallout2, borderCallout3
accentCallout1, accentCallout2, accentCallout3
accentBorderCallout1, accentBorderCallout2, accentBorderCallout3
```

**Flowchart Shapes**
```
flowChartProcess, flowChartDecision, flowChartInputOutput
flowChartPredefinedProcess, flowChartInternalStorage
flowChartDocument, flowChartMultidocument, flowChartTerminator
flowChartPreparation, flowChartManualInput, flowChartManualOperation
flowChartConnector, flowChartOffpageConnector, flowChartPunchedCard
flowChartPunchedTape, flowChartSummingJunction, flowChartOr
flowChartCollate, flowChartSort, flowChartExtract, flowChartMerge
flowChartOnlineStorage, flowChartMagneticDisk, flowChartMagneticDrum
flowChartMagneticTape, flowChartDisplay, flowChartDelay
flowChartAlternateProcess
```

**Misc**
```
line, lineInv, straightConnector1
bevel, cube, can, donut, pie, chord, arc, blockArc, frame
halfFrame, corner, diagStripe, plus, plaque
foldedCorner, smileyFace, moon, sun, heart, lightningBolt, cloud
funnel, gear6, gear9, teardrop
noSmoking, leftBracket, rightBracket, leftBrace, rightBrace
doubleWave, wave, plaqueTabs, squareTabs, cornerTabs
mathPlus, mathMinus, mathMultiply, mathDivide, mathEqual, mathNotEqual
```

### PptxGenJS Shape Constants
```javascript
pres.shapes.RECTANGLE          // rect
pres.shapes.ROUNDED_RECTANGLE  // roundRect
pres.shapes.OVAL               // ellipse
pres.shapes.LINE               // line
pres.shapes.RIGHT_ARROW        // rightArrow
pres.shapes.LEFT_ARROW         // leftArrow
pres.shapes.UP_ARROW           // upArrow
pres.shapes.DOWN_ARROW         // downArrow
pres.shapes.PENTAGON           // pentagon
pres.shapes.HEXAGON            // hexagon
pres.shapes.DIAMOND            // diamond
pres.shapes.TRIANGLE           // triangle
pres.shapes.RIGHT_TRIANGLE     // rtTriangle
pres.shapes.CHEVRON            // chevron
pres.shapes.STAR_5_POINT       // star5
pres.shapes.CLOUD              // cloud
pres.shapes.HEART              // heart
pres.shapes.LIGHTNING_BOLT     // lightningBolt
pres.shapes.DONUT              // donut
pres.shapes.FUNNEL             // funnel
pres.shapes.FLOWCHART_PROCESS  // flowChartProcess
pres.shapes.FLOWCHART_DECISION // flowChartDecision
// ... see pptxgenjs.md for full list
```

### Charts (p:graphicFrame)
```javascript
pres.charts.BAR       // Vertical bars (barDir: 'col') or horizontal (barDir: 'bar')
pres.charts.BAR3D     // 3D bar chart
pres.charts.LINE      // Line chart (lineSmooth: true for curves)
pres.charts.AREA      // Area/filled line
pres.charts.PIE       // Pie chart
pres.charts.PIE3D     // 3D pie
pres.charts.DOUGHNUT  // Donut chart
pres.charts.SCATTER   // X/Y scatter plot
pres.charts.BUBBLE    // Bubble chart (3 data dimensions)
pres.charts.RADAR     // Spider/radar chart
```

**Chart styling for modern look (PwC palette):**
```javascript
{
  chartColors: ["FD5108", "FE7C39", "FFAA72", "A1A8B3", "CBD1D6"],
  chartArea: { fill: { color: "FFFFFF" }, roundedCorners: true },
  catAxisLabelColor: "64748B",
  valAxisLabelColor: "64748B",
  valGridLine: { color: "E2E8F0", size: 0.5 },
  catGridLine: { style: "none" },
  showValue: true,
  dataLabelPosition: "outEnd",
}
```

### Tables (p:graphicFrame via addTable)
```javascript
slide.addTable(rows, {
  x, y, w, h,
  colW: [2, 3, 3],          // Per-column widths
  rowH: [0.5, 0.4, 0.4],   // Per-row heights
  border: { pt: 1, color: "DEDEDE" },
  fill: { color: "FFFFFF" },
  // Cell-level: { text, options: { bold, fill, color, align, colspan, rowspan } }
});
```

### Images (p:pic)
```javascript
slide.addImage({
  path: "file.png",          // or data: "image/png;base64,..."
  x, y, w, h,
  rounding: true,            // Circular crop
  transparency: 0–100,
  rotate: 0–359,
  sizing: { type: 'cover' | 'contain' | 'crop', w, h },
});
```

### Text (p:sp with text)
```javascript
slide.addText("Simple", { x, y, w, h, fontSize, bold, color, align });
slide.addText([
  { text: "Bold word", options: { bold: true } },
  { text: " normal word" }
], { x, y, w, h });

// Bullets
slide.addText([
  { text: "Item 1", options: { bullet: true, breakLine: true } },
  { text: "Item 2", options: { bullet: true } },
], { x, y, w, h });
```

### Connectors & Lines
```javascript
// Straight line
slide.addShape(pres.shapes.LINE, {
  x, y, w: 4, h: 0,
  line: { color: "464646", width: 1.5, dashType: "solid" | "dash" | "dot" }
});

// Arrow line
slide.addShape(pres.shapes.LINE, {
  x, y, w: 3, h: 0,
  line: { color: "D04A02", width: 2, endArrowType: "arrow" }
});
```

### Shape Fill Options
```javascript
// Solid
fill: { color: "D04A02" }

// Transparent
fill: { color: "D04A02", transparency: 80 }  // 80% transparent

// No fill (outline only)
fill: { type: "none" }

// Gradient: not natively supported — use a gradient PNG as background image
```

### Borders / Lines on Shapes
```javascript
line: { color: "000000", width: 1.5, dashType: "solid" }
line: { type: "none" }  // No border
```

### Shadows
```javascript
shadow: {
  type: "outer",       // or "inner"
  color: "000000",     // NO # prefix, NO 8-char opacity encoding
  opacity: 0.15,       // 0.0–1.0
  blur: 6,             // 0–100pt
  offset: 3,           // Must be non-negative
  angle: 135           // 135 = bottom-right; 270 = upward
}
```

### Speaker Notes
```javascript
slide.addNotes("Speaker note text here.");
```

### Slide Backgrounds
```javascript
slide.background = { color: "1E2761" };            // Solid
slide.background = { path: "bg.jpg" };             // Image
slide.background = { data: "image/png;base64,..." }; // Base64
```

### Icons (react-icons → PNG)
```javascript
const { FaChartBar } = require("react-icons/fa");
// Default: PwC accent1. Use accent2 (FE7C39) for secondary icons on same slide.
const iconData = await iconToBase64Png(FaChartBar, "#FD5108", 256);
slide.addImage({ data: iconData, x: 1, y: 1, w: 0.5, h: 0.5 });
```
Full icon setup in `pptxgenjs.md`.

---

## Visual Change-log (Required Before Editing)

Write this before any XML edits:

```
Slide 2:
- sp1 (title): snap x from 0.521" → 0.500" (off-grid)
- sp2 (body): font 12pt → 14pt (too small for Hero zone, Narrative Body type)
- sp3: reclassify as Metric Callout → 48pt, color → accent1

Slide 3:
- pic1: correct w from 3.30" → 3.47" (aspect ratio distorted)
- sp2 gap: 0.18" vs 0.30" standard → normalize to 0.30"

Cross-slide:
- Title y: slides 1,3 = 0.30", slide 2 = 0.35" → snap slide 2 to 0.30"
```

---

## Calling document-skills:pptx

All mechanics are handled by `document-skills:pptx`:
- **Unpack/pack/clean**: editing.md workflow
- **Create from scratch**: pptxgenjs.md workflow
- **Render to images**: QA section (soffice + pdftoppm)
- **Content extraction**: `python3 -m markitdown presentation.pptx`
- **All XML edits**: Edit tool directly on unpacked slide files — never sed, never Python string replacement
