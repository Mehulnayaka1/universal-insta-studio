# Universal Insta Studio

A universal, browser-editable **4:5 (`1080×1350`) Instagram Post & Carousel Studio** with:

- **Multi-Post Workspace (`localStorage`)**: Create, switch, rename, duplicate, and delete multiple posts/carousels without losing work.
- **Dynamic Slide Editor**: Add, duplicate, reorder, or delete slides (works for 1-slide posts or multi-slide carousels), edit account handle/location, typography, photo zoom/crop, and export `1080×1350` PNGs.
- **Shareable Templates (`.json`)**: Built-in starter templates (*Sakha Fellowship Journey*, *Single Feature Post*, *Event Flyer*, *Blank Carousel*), **Save as Template**, and **Export / Import `.json`** to share or reuse templates anywhere.
- **✨ Ref Match + Ref Vault**: Upload, drag-and-drop, or paste (`Ctrl+V`) any reference post image to automatically extract its palette, contrast-safe accent, font pairing, and layout—plus save older images into your **Ref Vault** or apply **Style Library** / **`DESIGN.md`** specs.
- **Git Pull & Auto-Reload**: Run `python3 studio_server.py` to enable **Pull & Reload** (`git pull --rebase --autostash origin main`) and live **Auto-Reload** when files update.

## Quick Start

```bash
python3 studio_server.py
```

Then open `http://localhost:8181/index.html` (or open `index.html` directly in any browser for standalone offline use).
