Diagrams for DocShare

Files created:
- `diagram_ascii.txt` — ASCII block diagram (monospace friendly)
- `diagram.mmd` — Mermaid flowchart (Mermaid Live / mermaid-cli)
- `diagram.dot` — Graphviz DOT (render with `dot`)

Render instructions (PowerShell):
cd C:\Users\Admin\Desktop\FTP\diagrams
npx @mermaid-js/mermaid-cli -i diagram.mmd -o diagram_mermaid.png
1) Render Graphviz DOT to PNG (requires Graphviz installed):
```powershell
cd c:\Users\Admin\Desktop\FTP\diagrams
# Render PNG
dot -Tpng diagram.dot -o diagram.png
ender SVG
dot -Tsvg diagram.dot -o diagram.svg
```

2) Render Mermaid (use `mmdc` from `@mermaid-js/mermaid-cli` or use mermaid.live):
```powershell
# Install mermaid-cli if you want to render locally (Node.js required)
npm install -g @mermaid-js/mermaid-cli
cd c:\Users\Admin\Desktop\FTP\diagrams
# Render PNG
mmdc -i diagram.mmd -o diagram_mermaid.png
# Render SVG
mmdc -i diagram.mmd -o diagram_mermaid.svg
```

3) ASCII diagram: open `diagram_ascii.txt` in a monospace editor (Consolas) or paste into Word using a monospace font.

Notes:
- On Windows, ensure Graphviz `bin` is in your PATH to use `dot`.
- If `mmdc` installation fails globally, install locally in project and run via `npx mmdc -i diagram.mmd -o diagram_mermaid.png`.

Quick checks:
```powershell
# Verify files exist
Get-ChildItem -Path c:\Users\Admin\Desktop\FTP\diagrams\*
```

If you'd like, I can also: 
- Commit these files to git and create a small `package.json` with a `render:diagrams` script
- Produce PNG/SVG renders now if Graphviz/mermaid-cli were available in this environment (they're not installed here)
