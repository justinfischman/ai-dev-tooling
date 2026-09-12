# Plan: Normalize Visual Consistency Across 3 New Slides

## Context

Slides 5, 7, 9 of "Informix Exfiltration.pptx" (slide19.xml, slide20.xml, slide21.xml) were
redesigned in parallel. Because each agent worked independently, shared structural elements
diverged: badges have different corner styles, card borders use different colors/widths, bottom
panel backgrounds are inconsistent, and one badge uses the wrong color. This plan normalizes
all three slides to a common visual language without changing content or layout structure.

---

## Common Design Standard

| Element | Standard |
|---------|----------|
| Card/panel background | EBEBEB fill, white (FFFFFF) border w=25400 |
| Section badges | `roundRect` prst, `adj=16667`, FD5108 orange fill, white 11pt bold Arial |
| SubtitleBar | FD5108 orange fill, `normAutofit`, lIns/rIns=91440, tIns/bIns=45720 |
| Divider line | FD5108 thin horizontal bar, full width |
| Vertical divider | Optional — keep on slide20 where it exists |

---

## Inconsistencies Found

| Issue | Slide 19 | Slide 20 | Slide 21 | Fix |
|-------|----------|----------|----------|-----|
| Badge geometry | No standalone badges | `roundRect` ✓ | `rect` ✗ | slide21: rect → roundRect |
| RollbackBadge fill | N/A | FD5108 ✓ | `000000` (black) ✗ | slide21: 000000 → FD5108 |
| Card border | white w=28575 | gray D0D0D0 w=9525 | white w=25400 ✓ | slide19: w→25400; slide20: color+w |
| Bottom panel bg | EBEBEB ✓ | noFill ✗ | EBEBEB ✓ | slide20: add EBEBEB + border |
| SubtitleBar autofit | normAutofit ✓ | `spAutofit` ✗ | missing ✗ | slide20: fix; slide21: add |
| SubtitleBar insets | 137160/68580 (non-std) | N/A | 91440/45720 ✓ | slide19: normalize to standard |
| Standalone badges | Missing ✗ | present ✓ | present ✓ | slide19: add 2 badge shapes |

---

## Per-Slide Changes

### slide21.xml — 3 changes (simplest)

1. **VVBadge (id=10):** `prstGeom prst="rect"` → `prst="roundRect"` + add `<a:gd name="adj" fmla="val 16667"/>`
2. **RollbackBadge (id=12):** same rect→roundRect; change fill `000000` → `FD5108`
3. **SubtitleBar (id=3):** add `<a:normAutofit/>` inside existing `<a:bodyPr>`

### slide20.xml — 6 changes (moderate)

1. **Subtitle (id=3):** change `spAutofit` → `normAutofit`; insets already absent — add lIns=91440 rIns=91440 tIns=45720 bIns=45720 to bodyPr *(Do NOT add orange fill — DimensionBanner (id=4) below it already serves as the orange subtitle band; making id=3 orange too would create two stacked orange bars)*
2. **Card1BG (id=5):** border → `<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>` w=25400 (was D0D0D0 w=9525)
3. **Card2BG (id=9):** same border fix
4. **Card3BG (id=12):** same border fix
5. **VVContent (id=18):** noFill → EBEBEB fill; add white border `<a:ln w="25400"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln>`
6. **RollbackContent (id=19):** same as VVContent

*Note: VVBadge (id=16) and RollbackBadge (id=17) are already roundRect and FD5108 — no change needed. Verify adj=16667 is present.*

### slide19.xml — 8 changes (most work)

**A. Normalize existing shapes:**

1. **CardA_BG (id=20), CardB_BG (id=30), CardC_BG (id=50), CardD_BG (id=60):** border width 28575 → 25400 (color already white — just update `w` attribute)
2. **SubtitleBar (id=10):** normalize bodyPr insets: lIns=137160→91440, rIns=137160→91440, tIns=68580→45720, bIns=68580→45720

**B. Add VVBadge shape (new id=70):**
```xml
<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="70" name="VVBadge"/>
    <p:cNvSpPr txBox="1"/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm>
      <a:off x="155448" y="3099600"/>
      <a:ext cx="2249800" cy="228600"/>
    </a:xfrm>
    <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 16667"/></a:avLst></a:prstGeom>
    <a:solidFill><a:srgbClr val="FD5108"/></a:solidFill>
    <a:ln><a:noFill/></a:ln>
  </p:spPr>
  <p:txBody>
    <a:bodyPr anchor="ctr" lIns="91440" rIns="91440" tIns="45720" bIns="45720"/>
    <a:lstStyle/>
    <a:p>
      <a:pPr algn="l"><a:buNone/></a:pPr>
      <a:r>
        <a:rPr lang="en-US" sz="1100" b="1" dirty="0">
          <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
          <a:latin typeface="Arial"/>
        </a:rPr>
        <a:t>VERIFY &amp; VALIDATE</a:t>
      </a:r>
    </a:p>
  </p:txBody>
</p:sp>
```

**C. Add RollbackBadge shape (new id=71):**
Same XML as VVBadge but: `x="6096000"`, `id="71"`, `name="RollbackBadge"`, text=`ROLLBACK`

**D. Shift bottom row shapes down by 274320 EMU** (to make room for badges):

| Shape | Old y | New y |
|-------|-------|-------|
| CardC_BG (id=50) | 3053880 | 3328200 |
| CardC_Accent (id=51) | 3053880 | 3328200 |
| CardC_Text (id=52) | 3081960 | 3356280 |
| CardD_BG (id=60) | 3053880 | 3328200 |
| CardD_Accent (id=61) | 3053880 | 3328200 |
| CardD_Text (id=62) | 3081960 | 3356280 |

*Safe-area check: card bottom = 3328200 + 1920240 = 5248440 EMU (5.74") — within 6675720 (7.30") ✓*

**E. Remove redundant header paragraphs from shifted text boxes:**
- CardC_Text (id=52): remove the first `<a:p>` containing "VERIFY & VALIDATE" (badge now provides that label)
- CardD_Text (id=62): remove the first `<a:p>` containing "ROLLBACK"

---

## Files to Modify

- `/Users/justinfischman/Documents/client-work/Walmart/informix_unpacked/ppt/slides/slide19.xml`
- `/Users/justinfischman/Documents/client-work/Walmart/informix_unpacked/ppt/slides/slide20.xml`
- `/Users/justinfischman/Documents/client-work/Walmart/informix_unpacked/ppt/slides/slide21.xml`

---

## Execution

### Step 1 — 3 parallel agents (one per XML file)

Each agent:
1. Reads COMMON_UPDATES.md first
2. Reads its target slide XML
3. Makes only the changes listed above for that slide
4. Does NOT pack — XML edit only

### Step 2 — Pack (after all 3 agents complete)

```bash
cd /Users/justinfischman/Documents/client-work/Walmart/informix_unpacked
zip -r "../Informix Exfiltration.pptx" . -x "*.DS_Store"
```

---

## Verification

After packing, open `Informix Exfiltration.pptx` and check:
- [ ] Slides 5, 7, 9 all have orange section badges with rounded corners
- [ ] RollbackBadge on slide 9 is orange (not black)
- [ ] All card backgrounds have white (not gray) borders
- [ ] Bottom panels on slide 7 (Externs) have gray EBEBEB background
- [ ] Slide 5 (SPs) has VVBadge and RollbackBadge shapes above the bottom row cards
- [ ] No shape overflows the slide safe area
