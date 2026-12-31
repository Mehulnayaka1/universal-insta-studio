# Sakha Design Reference Library & Agent Integration Guide

Curated local graphic design style profiles (ready to paste or upload into the **✨ Ref Match → DESIGN.md** tab of `sakha_insta_carousel.html`, or drop into your coding agent workspace) plus setup links for external design reference libraries and MCP servers.

---

## 1\. Ready-to-Use Style Profiles (Self-Learning Design Library Format)

### Profile A: Editorial Magazine Overlay

- **Background:** `#141312`  
- **Accent:** `#e09f5a`  
- **Text:** `#faf7f2`  
- **Font:** `Playfair Display`  
- **Layout:** Full-bleed editorial overlay  
- **Avoid:** Cluttered borders or small unreadable body text over bright photo regions.

### Profile B: Indie Zine Polaroid

- **Background:** `#f1e8da`  
- **Accent:** `#9e472a`  
- **Text:** `#241d17`  
- **Font:** `Cormorant Garamond`  
- **Layout:** Framed polaroid card with botanical accent  
- **Avoid:** Over-saturated neon colors or glossy corporate drop shadows.

### Profile C: Swiss Clean Minimal

- **Background:** `#fafaf8`  
- **Accent:** `#1d4ed8`  
- **Text:** `#141413`  
- **Font:** `Inter`  
- **Layout:** Clean framed polaroid card (no floral accents)  
- **Avoid:** Decorative flourishes, script fonts, or uneven padding.

### Profile D: Sage Community Journal

- **Background:** `#eef3ea`  
- **Accent:** `#2f5d3a`  
- **Text:** `#1b261d`  
- **Font:** `Lora`  
- **Layout:** Photo top with quote bottom  
- **Avoid:** Harsh dark shadows or high-contrast pure black borders.

### Profile E: Noir Gallery Monochrome

- **Background:** `#171717`  
- **Accent:** `#d4af37`  
- **Text:** `#f5f5f4`  
- **Font:** `Cormorant Garamond`  
- **Layout:** Dark framed polaroid card  
- **Avoid:** Light-background multiply illustrations without dark-mode adaptation.

---

## 2\. External Design Reference Systems & Local IDE / MCP Setup

Because live MCP servers and GitHub repositories run in a local coding environment (such as Antigravity IDE, Cursor, or Claude Code) rather than inside a standalone browser HTML file, use these alongside `sakha_insta_carousel.html`:

1. **Graphic Design, Posters & Visual Styles (Local Agent Skills)**  
   - **DesignX:** `https://github.com/Aixio-AI/DesignX` — Searchable library of 36,306 design templates across 163 categories (posters, social posts, slides, web).  
   - **Self-Learning Design Library:** `https://github.com/Anic888/self-learning-design-library` — Local Markdown-based graphic designer style profiles with exact hex codes, typography specs, and "avoid" rules. Any `.md` profile from this repo can be uploaded directly into `sakha_insta_carousel.html` under **✨ Ref Match → DESIGN.md**.  
2. **Drop-In Brand Style Files (`DESIGN.md`)**  
   - **Awesome DESIGN.md:** `https://github.com/VoltAgent/awesome-design-md` — Copy any brand's `DESIGN.md` and paste/upload it directly into **✨ Ref Match → DESIGN.md** in `sakha_insta_carousel.html` to restyle the carousel immediately.  
   - **Refero Styles:** `https://refero.design` — Convert real website aesthetics into Markdown design specs compatible with the **DESIGN.md** parser.  
3. **Web & UI Style References (Live MCP Servers for Local IDE)**  
   - **A1 Gallery MCP:** `https://a1.gallery/mcp` — Connect in your IDE's MCP config to pull measured web design tokens.  
   - **Mobbin MCP:** Connect in your IDE's MCP config to search real mobile/web UI patterns.