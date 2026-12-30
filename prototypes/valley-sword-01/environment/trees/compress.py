"""Offline trial 15. Encode the existing premultiplied horizon sheet with Pillow 13."""
from gzip import compress
from io import BytesIO
from pathlib import Path
from PIL import Image

folder = Path(__file__).parent / "models"
sheet = Image.open(folder / "horizon.webp")
assert sheet.mode == "RGBA" and sheet.size == (480, 1728)
data = bytearray()
while True:
    # The GPU consumes only complete 4x4 BC3 blocks. Drop the DDS header
    # from each level and keep the original logical dimensions at runtime.
    buffer = BytesIO()
    sheet.save(buffer, format="DDS", pixel_format="DXT5")
    level = buffer.getvalue()[128:]
    w, h = sheet.size
    assert len(level) == ((w + 3) // 4) * ((h + 3) // 4) * 16
    data.extend(level)
    if w == h == 1:
        break
    # RGB is already premultiplied in horizon-bake.mjs. Average all four
    # channels independently, without a second multiplication by alpha.
    size = max(1, w // 2), max(1, h // 2)
    sheet = Image.merge("RGBA", [c.resize(size, Image.Resampling.BOX) for c in sheet.split()])

(folder / "horizon.bc3").write_bytes(compress(data, compresslevel=9, mtime=0))
