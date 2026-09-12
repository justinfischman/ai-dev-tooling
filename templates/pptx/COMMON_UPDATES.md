# PPTX Architect — Common Heuristics, Errors & Fixes

Quick reference for recurring issues when building or editing PPTX slides.
Check this file before starting any edit pass and after any format audit.

---

## 1. Text Overflow & Clipping

**What happens:** Text exceeds the shape's physical height. PowerPoint silently clips or shrinks it.

**How to detect:**
```
available_h = shape_h - tIns - bIns   (default tIns=bIns=45,720 EMU)
line_h      = font_size_pt × 12,700 × 1.15
total_text_h = Σ line_h × lines  +  Σ spcBef/spcAft
→ if total_text_h > available_h × 0.90 → overflow risk
```

**Common triggers:**
- Card bodies with 4+ bullets at 11–12pt in a shape < 1.0" tall
- Hero stats (44pt+) in shapes < 0.65" tall
- Paragraph spacing not accounted for (`a:spcBef`/`a:spcAft`)
- Wrapped lines counted as one line (a 2.0" wide shape at 11pt wraps ~55 chars/line)

**Fix priority:**
1. Size the shape correctly first
2. Add `<a:normAutofit/>` as a safety net
3. Reduce font 1–2pt if shape can't grow
4. Move detail to speaker notes

---

## 2. Autofit Misuse

**Three modes and when to use each:**

| Mode | XML | Use when |
|------|-----|----------|
| `normAutofit` | `<a:normAutofit/>` | Dense body text, bullets — shrinks text to fit fixed shape |
| `spAutoFit` | `<a:spAutoFit/>` | Headers/banners that should resize to match their text |
| `noAutofit` | `<a:noAutofit/>` | Hero stats, placeholders sized exactly — no shrinking |

**Common errors:**
- `spAutoFit` on card bodies → shape expands outside card background (background and text box decouple visually)
- `noAutofit` on dense text → silent clipping, no warning
- `spAutoFit` on subtitle bars → bar height grows and pushes card grid downward
- Missing autofit element entirely → defaults to `noAutofit` behavior in most renderers

**Fix:** Dense text shapes → `normAutofit`. Fixed-size decorative shapes → `noAutofit`.

---

## 3. Zero or Missing Insets

**What happens:** Text touches the edge of the shape — looks unprofessional and hard to read.

**Default OOXML values (applied when attributes are absent):**
- `lIns` = 91,440 EMU (0.1")
- `rIns` = 91,440 EMU (0.1")
- `tIns` = 45,720 EMU (0.05")
- `bIns` = 45,720 EMU (0.05")

**Always set explicitly** — some renderers (Google Slides, LibreOffice) do not apply OOXML defaults, so an absent attribute renders as 0.

**Standard insets by shape type:**

| Shape | lIns | rIns | tIns | bIns |
|-------|------|------|------|------|
| Card content body | 91,440 | 91,440 | 91,440 | 91,440 |
| Card header / banner | 91,440 | 91,440 | 45,720 | 45,720 |
| Badge / pill | 91,440 | 91,440 | 45,720 | 45,720 |
| Title placeholder | 457,200 | 457,200 | 91,440 | 91,440 |
| Footnote / caption | 45,720 | 45,720 | 22,860 | 22,860 |

XML form:
```xml
<a:bodyPr lIns="91440" rIns="91440" tIns="91440" bIns="91440">
```

---

## 4. Font Size Hierarchy Inversion

**What happens:** Body text or metric numbers are larger than their parent section header, making the slide feel visually disordered.

**Common inversions:**
- Card header at 13–14pt, metric callout inside card at 18–20pt → header looks subordinate
- Section label at 10pt, body text at 12pt → label disappears
- Subheader at 14pt, title at 18pt → insufficient separation

**Standard hierarchy:**

| Element | Range |
|---------|-------|
| Slide title | 24–32pt bold |
| Section / card header | 14–18pt bold |
| Subheader / label | 11–14pt bold |
| Body / bullet text | 10–13pt regular |
| Caption / footnote | 8–10pt |
| Hero stat / metric | 32–60pt bold |

**Fix:** Raise header to match or exceed its largest child. Never lower the child to avoid the fix.

---

## 5. Shapes Bleeding Past Slide Boundary

**Safe area:**
- Left: ≥ 0.2" (182,880 EMU)
- Top: ≥ 0.2" (182,880 EMU)
- Right: ≤ 9.8" (8,953,920 EMU)
- Bottom: ≤ 5.4" (4,937,760 EMU)

**How to check:**
```
right_edge  = x + w   → must be ≤ 8,953,920 EMU
bottom_edge = y + h   → must be ≤ 4,937,760 EMU
```

**Common cause:** Bottom panels sized for their content without checking the cumulative Y offset. Row 1 cards get taller → Row 2 shifts down → bottom panels overflow.

**Fix pattern when taller cards push content out of bounds:**
1. Calculate new bottom of Row 1 cards
2. Reposition divider: `divider.y = card_bottom + gap`
3. Reposition badges: `badge.y = divider.y + divider.h + gap`
4. Reposition panels: `panel.y = badge.y + badge.h + gap`
5. Set `panel.h = 4,937,760 − panel.y` (fill to safe bottom)

---

## 6. Inconsistent Gutters

**What happens:** Card/column gaps differ slightly across a row, making the grid look hand-assembled.

**Check:**
```
gap_1 = shape2.x − (shape1.x + shape1.w)
gap_2 = shape3.x − (shape2.x + shape2.w)
→ if |gap_1 − gap_2| > 45,720 EMU (0.05") → fix
```

**Recommended gutters:**

| Layout | Min gutter | Sweet spot |
|--------|-----------|------------|
| 2-column | 91,440 | 137,160–182,880 |
| 3-column | 91,440 | 91,440–137,160 |
| 4-column | 68,580 | 91,440 |

**Snap formula for N equal columns in W total width with M margin each side:**
```
col_w = (W - 2×M - (N−1)×gutter) / N
col positions: M,  M+col_w+gutter,  M+2×(col_w+gutter), ...
```
With W=9,144,000, M=182,880 (0.2"), N=3, gutter=91,440:
→ col_w = (9,144,000 − 365,760 − 182,880) / 3 = 2,865,120 EMU (3.133")

---

## 7. Over-Bolded Text

**What happens:** Entire sentences or paragraphs are bold — the eye has nowhere to rest, and the "key term" signal is lost.

**Rule:** Bold **1–3 words per line** maximum — the words that would paraphrase the statement if nothing else were readable.

**Correct:**
```xml
<a:r><a:rPr b="0"/><a:t>Migration completes in </a:t></a:r>
<a:r><a:rPr b="1"/><a:t>12 weeks</a:t></a:r>
<a:r><a:rPr b="0"/><a:t> on the critical path.</a:t></a:r>
```

**Wrong:**
```xml
<a:r><a:rPr b="1"/><a:t>Migration completes in 12 weeks on the critical path.</a:t></a:r>
```

---

## 8. spAutoFit on Card Backgrounds Decoupling

**What happens:** A text box with `spAutoFit` grows vertically beyond the background rectangle behind it. The background stays at its original height; the text overflows it visually.

**Fix:** Always pair card text boxes with `normAutofit`, not `spAutoFit`. Only use `spAutoFit` on shapes that have no background sibling (standalone banners that can grow freely).

---

## 9. Parallel-Write Race Condition (Multi-Agent Edits)

**What happens:** Two agents unpack → edit → repack the same `.pptx` file. The last agent to pack overwrites all other agents' changes.

**Prevention:**
- Unpack the `.pptx` once to a shared directory
- Each agent edits only its own slide XML file(s) — different files, no conflict
- One agent (or the orchestrator) packs at the end

**Detection:** If total slides after pack = original + 1 (not original + N), a race condition occurred.

---

## 10. Slide Layout Reference Breaks

**What happens:** A new slide XML file references a `slideLayout` rId that doesn't exist in its `_rels` file, or references a layout not present in the master.

**Symptoms:** PowerPoint shows "Repair" dialog on open; slide appears blank or unstyled.

**Fix:**
- Copy the `_rels/slideN.xml.rels` from the source slide you're duplicating
- Verify the `slideLayout` rId matches an entry in `ppt/slides/_rels/slideN.xml.rels`
- Verify `presentation.xml` sldIdLst includes the new slide's rId

---

## 11. Shape ID Collisions

**What happens:** Two shapes in the same slide have the same `id` attribute on `<p:cNvPr>`. PowerPoint may silently drop one or corrupt the file.

**Prevention:** When adding shapes, find the current max `id` in the slide XML and increment from there.

```bash
grep -o 'id="[0-9]*"' ppt/slides/slideN.xml | sort -t'"' -k2 -n | tail -1
```

---

## 12. Color Token Drift

**What happens:** An agent introduces a hardcoded hex color (e.g., `D04A02`) instead of using the deck's theme token. On theme change, hardcoded colors stay wrong.

**Rule:** Always extract theme colors first (Phase 1). Only use `<a:schemeClr val="accent1"/>` etc. in XML. Use `<a:srgbClr val="FD5108"/>` only when a literal color is required (e.g., for a shape that must stay orange regardless of theme).

**PwC deck literals (use only these):**
- Primary orange: `FD5108`
- Secondary orange: `FE7C39`
- Card background gray: `EBEBEB`
- Body text: `000000`
- White: `FFFFFF`
- Steel gray (muted): `A1A8B3`

---

## 13. Always Verify Slide Dimensions Before Building

**Do not assume a slide is standard 10" × 5.625".** Decks come in multiple sizes:

| Format | Width | Height | Width EMU | Height EMU |
|--------|-------|--------|-----------|------------|
| Standard 4:3 | 10.0" | 7.5" | 9,144,000 | 6,858,000 |
| Widescreen 16:9 (default) | 13.333" | 7.5" | 12,192,000 | 6,858,000 |
| Widescreen 16:9 (compact) | 10.0" | 5.625" | 9,144,000 | 5,143,500 |
| Custom | varies | varies | — | — |

**The Informix Exfiltration deck is 13.333" × 7.5" (12,192,000 × 6,858,000 EMU).**

**Always extract dimensions before writing any shape coordinates:**
```python
from pptx import Presentation
prs = Presentation("deck.pptx")
print(f"Width:  {prs.slide_width} EMU = {prs.slide_width/914400:.4f}\"")
print(f"Height: {prs.slide_height} EMU = {prs.slide_height/914400:.4f}\"")
```

**Safe area for 13.333" × 7.5" slide:**
- Left: ≥ 0.170" (155,448 EMU)
- Right: ≤ 12.935" (11,826,828 EMU) → usable width = 12.765" (11,671,380 EMU)
- Top: ≥ 0.200" (182,880 EMU)
- Bottom: ≤ 7.300" (6,675,720 EMU)

**Scale formula when fixing shapes built for wrong slide size:**
```
scale = target_usable_width / original_usable_width
new_x = target_left_margin + (old_x - original_left_margin) × scale
new_cx = old_cx × scale
```
Example: built for 9.6" usable (0.200"→9.800"), moving to 12.765" usable (0.170"→12.935"):
- scale = 12.765 / 9.6 = 1.32969
- new_x = 155,448 + (old_x_EMU - 182,880) × 1.32969

---

## 14. Bullet Spacing — Fill Available Space Consistently

**Problem:** Bullet lists cluster at the top of a shape, leaving dead space below. This looks unpolished, especially in tall panels.

**Rule:** When a text shape has significantly more vertical space than its text requires, distribute the surplus as `spcAft` (space after paragraph) so bullets fill the shape evenly.

**Formula:**
```
surplus_h = available_h - total_text_h
spcAft_EMU = surplus_h / num_paragraphs
spcAft_pts = spcAft_EMU / 12,700   (100 pts = 1pt in OOXML spcPts units × 100)
```

**Cap at a sensible max** — bullets shouldn't float apart to the point of looking disconnected:
- Comfortable max: ~120pt (`val="12000"`) between bullets
- Absolute max: ~200pt (`val="20000"`) — beyond this, use a different layout

**XML form** (add to every paragraph's `<a:pPr>`):
```xml
<a:pPr>
  <a:spcBef><a:spcPts val="0"/></a:spcBef>
  <a:spcAft><a:spcPts val="8000"/></a:spcAft>   <!-- 80pt after each bullet -->
</a:pPr>
```

**Consistency rule:** All bullet paragraphs in the same shape must use the same `spcAft`. All sibling shapes on the same slide (e.g., VVPanel and RollbackPanel) must also use the same `spcAft` value — they are visually paired.

**When NOT to add spacing:**
- Shape is already close to full (surplus < 10% of available height)
- Content area is intentionally compact (badge labels, card headers)
- Single-line shapes

---

## 15. Card Text Shape Must Match Card Background Dimensions

**Problem:** A card background rectangle and its text box have different `cx` values, leaving a visible gap or causing text to overflow outside the visible card.

**Rule:** Card text shapes must have the same `x` and `cx` as their parent card background (or card background minus insets for the text box). After any width adjustment to card backgrounds, always update the corresponding text shapes to match.

**Check:**
```
card_text.x  = card_bg.x  + lIns  (or card_bg.x if text box spans full card)
card_text.cx = card_bg.cx - lIns - rIns
```

**Common cause:** Multi-agent edits or width-scaling fixes that update the background shape but miss the sibling text shapes sharing the same card.

---

## Quick Capacity Reference

"Will my text fit?" — common shape heights and line counts at typical font sizes:

| Shape height | Available (default insets) | 10pt lines | 11pt lines | 12pt lines | 14pt lines |
|-------------|---------------------------|-----------|-----------|-----------|-----------|
| 0.5" (457,200) | 366,720 | ~2.5 | ~2.3 | ~2.1 | ~1.8 |
| 0.75" (685,800) | 595,320 | ~4.1 | ~3.7 | ~3.4 | ~2.9 |
| 1.0" (914,400) | 823,920 | ~5.6 | ~5.1 | ~4.7 | ~4.0 |
| 1.25" (1,143,000) | 1,052,520 | ~7.2 | ~6.5 | ~6.0 | ~5.1 |
| 1.5" (1,371,600) | 1,281,120 | ~8.8 | ~7.9 | ~7.3 | ~6.3 |
| 2.0" (1,828,800) | 1,738,320 | ~11.9 | ~10.8 | ~9.9 | ~8.5 |
| 2.5" (2,286,000) | 2,195,520 | ~15.0 | ~13.6 | ~12.5 | ~10.7 |

*Lines = available_h_EMU ÷ (font_size_pt × 12,700 × 1.15). Assumes single-spaced paragraphs, no spcBef/spcAft.*
