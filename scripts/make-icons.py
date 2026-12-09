"""Gera os PNGs dos ícones a partir dos SVGs (só é preciso rodar se mudar o desenho).

    pip install playwright && playwright install chromium
    python3 scripts/make-icons.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
icons = root / "public" / "icons"

JOBS = [  # (svg, saída, tamanho, fundo transparente?)
    (icons / "icon.svg", icons / "icon-192.png", 192, True),
    (icons / "icon.svg", icons / "icon-512.png", 512, True),
    (root / "icons-src" / "icon-maskable.svg", icons / "icon-maskable-512.png", 512, False),
    (root / "icons-src" / "icon-maskable.svg", icons / "apple-touch-icon.png", 180, False),
]

with sync_playwright() as p:
    browser = p.chromium.launch()
    for svg, out, size, transparent in JOBS:
        page = browser.new_page(viewport={"width": size, "height": size})
        page.set_content(
            f"<style>html,body{{margin:0;background:transparent}}img{{display:block;width:{size}px;height:{size}px}}</style>"
            f"<img src='data:image/svg+xml;utf8,{svg.read_text().replace('#', '%23').replace(chr(10), '')}'>"
        )
        page.screenshot(path=str(out), omit_background=transparent)
        page.close()
        print("ok", out.relative_to(root))
    browser.close()
