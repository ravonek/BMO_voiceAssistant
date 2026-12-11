"""Build web media from the supplied photos, MOV and earlier website draft."""

import argparse
import base64
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
import subprocess
from zipfile import ZipFile

from PIL import Image, ImageOps


class Photos(HTMLParser):
    def __init__(self):
        super().__init__()
        self.photos = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        source = attrs.get("src", "")
        if tag == "img" and source.startswith("data:image/webp;base64,"):
            self.photos[attrs.get("alt", "")] = base64.b64decode(source.split(",", 1)[1])


def photo(image, name, size, quality=83):
    image.thumbnail(size, Image.Resampling.LANCZOS)
    image.save(dest / name, "WEBP", quality=quality, method=6)


parser = argparse.ArgumentParser()
parser.add_argument("downloads", type=Path)
args = parser.parse_args()
dest = Path(__file__).resolve().parents[1] / "public/media"
dest.mkdir(parents=True, exist_ok=True)
front = ImageOps.exif_transpose(Image.open(args.downloads / "IMG_5958.JPG")).convert("RGB")
angle = ImageOps.exif_transpose(Image.open(args.downloads / "IMG_5959.JPG")).convert("RGB")
w, h = front.size
hero = front.crop((0, round(h * .12), round(w * .965), round(h * .86)))
photo(hero.copy(), "hero.webp", (1320, 1560), 88)
photo(hero.copy(), "hero-small.webp", (710, 870), 83)
photo(front, "prototype-front.webp", (1120, 1420))
photo(angle, "prototype-angle.webp", (1050, 1290))
draft = Photos()
draft.feed((args.downloads / "BMO_Website_V2_Final.html").read_text())
(dest / "pi.webp").write_bytes(draft.photos["Raspberry Pi, DSI cable and active cooling"])
with ZipFile(args.downloads / "BMO_English_Learning_Original_Design.pptx") as deck:
    for index, filename in [(2, "inside.webp"), (3, "faceplate.webp")]:
        original = Image.open(BytesIO(deck.read(f"ppt/media/image-3-{index}.png")))
        photo(original.convert("RGB"), filename, (1100, 1280))

movie = args.downloads / "IMG_5961.MOV"
filters = ("scale=720:-2:in_color_matrix=bt2020:out_color_matrix=bt709:"
           "in_primaries=bt2020:out_primaries=bt709:in_transfer=arib-std-b67:"
           "out_transfer=bt709,format=yuv420p,fps=30")
subprocess.run([
    "ffmpeg", "-v", "error", "-y", "-i", str(movie),
    "-map", "0:v:0", "-map", "0:a:1?", "-map_metadata", "-1",
    "-vf", filters, "-c:v", "libx264", "-crf", "24", "-preset", "fast",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(dest / "prototype.mp4"),
], check=True)
poster = subprocess.check_output([
    "ffmpeg", "-v", "error", "-ss", "1.2", "-i", str(dest / "prototype.mp4"),
    "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "pipe:1",
])
photo(Image.open(BytesIO(poster)), "video-poster.webp", (720, 1280), 85)
