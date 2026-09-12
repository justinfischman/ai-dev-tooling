# PPTX Template Catalog

Templates live at: `~/.claude/pptx-templates/`

---

## 1. PwC Corporate Template
**File:** `PwC_ppt_template.potx`  
**Type:** `.potx` (PowerPoint template — use as base for new corporate/consulting decks)  
**Slides:** 99 demo slides, **75 layouts**  
**Fonts:** Georgia (headers) + Arial (body)  
**Best for:** Consulting deliverables, client presentations, formal business decks

### Color Palette
| Token | Hex | Color |
|-------|-----|-------|
| dk1 | `000000` | Black (primary text) |
| lt1 | `FFFFFF` | White (background) |
| lt2 | `EBEBEB` | Light gray (alt background) |
| accent1 | `FD5108` | PwC Orange (primary brand) |
| accent2 | `FE7C39` | Medium orange |
| accent3 | `FFAA72` | Light orange |
| accent4 | `A1A8B3` | Steel gray |
| accent5 | `B5BCC4` | Light steel |
| accent6 | `CBD1D6` | Pale gray |

### Layout Library (75 layouts)
**Title & Opening**
- `Title Slide` — Full-page title with subtitle
- `Title Slide Image` — Title over a background photo
- `Title and Content` / `Title and Content 2–5` — Standard body layouts

**Section Dividers**
- `Section Header` / `Section Header 2` / `Section Header 3` — Between-chapter dividers

**Agenda**
- `Agenda` / `Agenda 2` / `Agenda 3` / `Agenda 4` — Various agenda formats

**Content Layouts**
- `One Content` / `One Content Subtitle`
- `Two Content` / `Two Content Subtitle` / `Two Content with Image` / `Two Content with Two Images`
- `Three Content` / `Three Content Subtitle` / `Three Content 2` / `Three Content Infographics`
- `Four Content` / `Four Content Subtitle` / `Four Content Four Images` / `Four Content Four Images Matrix` / `Four Content One Image` / `Four Content Infographics` / `Four Content Infographic`
- `Six Content` / `Six Content Subtitle` / `Six Content Six Numbers`

**Data & Charts**
- `Chart and Two Content` — Chart on left, two text blocks right
- `Data and Two Content` — Large data callout + two supporting blocks
- `Data and Four Stats` — Four metric boxes
- `Big Data` / `Big Data 2` — Oversized number + context
- `Text and Large Stat` — Narrative + hero number
- `Four Stat Boxes` / `Three Stat Boxes` — Grid of KPIs
- `One Column Chart` — Chart with title and notes

**Image & Photo**
- `Content Photo 1–5` — Various image + content combinations
- `Content With Image` / `Content With Image 2` / `Content With Image 3`
- `Three Images Stacked` / `Three Images Three Content`
- `Side Title Two Images Two Content` / `Four Content One Image`
- `Four Team Images` / `Four Team Images 2` — Speaker/bio layouts

**Quotes & Statements**
- `Quote` / `Quote with Image` / `Quote with Image Gray` / `Quote Over Image`
- `Big Statement 1–4` — Bold single-sentence impact slides

**Infographics & Processes**
- `Three Content Infographic` / `Four Content Infographic` / `Three Content Infographics` / `Four Content Infographics`
- `Intro Four Content Four Infographic Boxes`
- `Text and Sidebar` — Narrow sidebar + wide body

**Utility**
- `Title Only` — Title bar only, free canvas
- `Blank` — Fully empty
- `Conclusion 1–3` / `Conclusion 5` / `Conclusion Photo 1`

---

## 2. Slide Template (Generic)
**File:** `Slide Template.pptx`  
**Type:** `.pptx` (editable presentation, 25 demo slides)  
**Layouts:** 14 (custom-named)  
**Best for:** Starting point when you want a clean, minimal non-branded deck

### Color Palette
| Token | Hex | Color |
|-------|-----|-------|
| dk1 | `000000` | Black |
| lt1 | `FFFFFF` | White |
| dk2 | `7D7D7D` | Mid gray |
| lt2 | `DEDEDE` | Light gray |
| accent1 | `D04A02` | Burnt orange |
| accent2 | `E0301E` | Red |
| accent3 | `FFB200` | Gold |
| accent4 | `EB8C00` | Amber |
| accent5 | `D93954` | Rose |
| accent6 | `464646` | Charcoal |

### Layout Library (14 layouts)
Custom-named internal layouts (`TITLE_ONLY`, `TITLE_ONLY_1_1`, `TITLE_ONLY_2`, `TITLE_ONLY_2_1`, etc.) — use `thumbnail.py` to visualize before selecting.

---

## 3. GenAI RFP Template
**File:** `GenAI_RFP_Template_Slides.pptx`  
**Type:** `.pptx` (27 content slides, 43 layouts)  
**Best for:** AI/consulting proposals, RFP responses, technology strategy decks  
**Style:** Professional consulting, section-heavy, strong use of color dividers

### Color Palette
| Token | Hex | Color |
|-------|-----|-------|
| dk1 | `000000` | Black |
| lt1 | `FFFFFF` | White |
| lt2 | `DEDEDE` | Light gray |
| accent1 | `D04A02` | Burnt orange |
| accent2 | `FFB600` | Gold |
| accent3 | `E0301E` | Red |
| accent4 | `EB8C00` | Amber |
| accent5 | `D93954` | Rose |
| accent6 | `464646` | Charcoal |

### Layout Library (43 layouts)
**Title Slides**
- `Title Slide 1 1` / `Title Slide 2` / `Title Slide 3` / `Title Slide 4` / `Title Slide 4 1`
- `Title Slide Logo Shape Grey` / `Title Slide gray 1`

**Section Headers** (color variants)
- `Section Header Black` / `Section Header Yellow` / `Section Header Rose` / `Section Header Rose 1` / `Section Header Orange`
- `Divider Slide 3`

**Content**
- `Title and Content - Subtitle` / `Title and Content 1` / `Title and Full Content 3`
- `Two Content - Subtitle`
- `One Column Content 1` / `Content One Column Black`
- `Title & Non-bulleted text` / `Content_Slide`
- `Upskilling Title 2`
- `Call-out White w/ Photo` / `Call-out Black` / `Call-out Black w/ Photo`

**Agenda**
- `1_Agenda` / `Agenda`

**Utility**
- `Title Only` / `Blank` / `Blank No Footer` / `BLANK`
- `Plain` / `Custom Layout`
- `EC - BREADCRUMB - WHT 1 1` — breadcrumb navigation bar

---

## Choosing a Template

| Use Case | Recommended Template |
|----------|---------------------|
| Client-facing consulting deliverable | PwC Corporate |
| AI / technology strategy / RFP | GenAI RFP |
| Internal or quick-turnaround deck | Slide Template |
| Heavily visual / photo-forward | PwC (Content Photo layouts) |
| Data-heavy / KPI dashboard | PwC (Data, Stats, Big Data layouts) |
| Quote or testimonial heavy | PwC (Quote layouts) |
| Section-divided narrative | GenAI RFP (Section Headers) |
