"""Post-process a guide PDF made by Chromium.

1. Chromium sometimes writes bookmark titles twice ("ContenidoContenido"):
   keep one copy.
2. Save with compressed object streams, which roughly halves the size of the
   tagged (accessible) PDF so it fits the Drive upload limit.

Usage: python3 arreglar-marcadores.py file.pdf   (needs: pip install pikepdf)
"""
import sys
import pikepdf

path = sys.argv[1]
pdf = pikepdf.open(path, allow_overwriting_input=True)
fixed = 0
with pdf.open_outline() as outline:
    stack = list(outline.root)
    while stack:
        item = stack.pop()
        title = item.title or ""
        half = len(title) // 2
        if title and len(title) % 2 == 0 and title[:half] == title[half:]:
            item.title = title[:half]
            fixed += 1
        stack.extend(item.children)
pdf.save(path, object_stream_mode=pikepdf.ObjectStreamMode.generate, compress_streams=True, recompress_flate=True)
print(f"{fixed} marcadores corregidos")
