"""Typeset a single-sided US Letter dessert menu from the TV data and local photos."""

import argparse
import json
import re
import subprocess
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

import pymupdf
from PIL import Image
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
INK = "#12364A"
BRICK = "#782E24"
PAPER = "#E8E0C0"
OCHRE = "#E4AC55"
BROWN = "#38251B"
RULE = "#8C9B9E"
HEIGHT = letter[1]
CUP_NAMES = ("Belgian Chocolate Strawberry Cup", "Dubai Chocolate Strawberry Cup")


def read_screen(number):
    # Each TV data file sets the same browser global. Load them independently.
    source = (
        "global.window = {}; require(process.argv[1]); "
        "console.log(JSON.stringify(window.LAKESIDE_MENU));"
    )
    result = subprocess.check_output(
        ["node", "-e", source, f"./screen{number}-data.js"], cwd=ROOT, text=True
    )
    return json.loads(result)


def register_fonts(directory):
    if directory is None:
        base = Path("/usr/share/fonts/truetype")
        directory = next(
            (base / d for d in ("liberation", "liberation2")
             if (base / d / "LiberationSerif-BoldItalic.ttf").is_file()), None
        )
    if directory is None:
        raise SystemExit("Install Liberation fonts or pass --font-dir PATH.")
    for role, face in {
        "headline": "Serif-BoldItalic", "serif": "Serif-Bold",
        "sans": "Sans-Regular", "bold": "Sans-Bold", "contact": "Mono-Bold",
    }.items():
        pdfmetrics.registerFont(TTFont(role, str(directory / f"Liberation{face}.ttf")))


def sentence_case(note):
    note = " ".join(note.split()).lower()
    for name in ("Oreo", "Biscoff", "Nutella", "Dutch", "French", "Mediterranean"):
        note = re.sub(rf"\b{name.lower()}\b", name, note)
    return note[:1].upper() + note[1:]


class MenuPage:
    """Print layout primitives use points measured from the upper-left corner."""

    def __init__(self, pdf):
        self.pdf = pdf

    def text(self, x, y, value, font="sans", size=11, color=INK, align="left"):
        self.pdf.setFont(font, size)
        self.pdf.setFillColor(HexColor(color))
        draw = {"left": self.pdf.drawString, "right": self.pdf.drawRightString,
                "center": self.pdf.drawCentredString}
        draw[align](x, HEIGHT - y, value)

    def label(self, x, y, value):
        label = self.pdf.beginText(x, HEIGHT - y)
        label.setFont("bold", 8.6)
        label.setCharSpace(1.25)
        label.setFillColor(HexColor(BRICK))
        label.textOut(value.upper())
        label.setCharSpace(0)
        self.pdf.drawText(label)

    def fill(self, x, y, width, height, color=PAPER):
        self.pdf.setFillColor(HexColor(color))
        self.pdf.rect(x, HEIGHT - y - height, width, height, stroke=0, fill=1)

    def line(self, left, right, y, weight=.7, color=INK, dash=None):
        self.pdf.saveState()
        self.pdf.setStrokeColor(HexColor(color))
        self.pdf.setLineWidth(weight)
        if dash:
            self.pdf.setDash(dash)
        self.pdf.line(left, HEIGHT - y, right, HEIGHT - y)
        self.pdf.restoreState()

    def description(self, left, right, y, value):
        line = ""
        for word in value.split():
            candidate = (line + " " + word).strip()
            if line and pdfmetrics.stringWidth(candidate, "sans", 10.5) > right - left:
                self.text(left, y, line, size=10.5)
                line, y = word, y + 12.7
            else:
                line = candidate
        if line:
            self.text(left, y, line, size=10.5)

    def section(self, left, right, y, title):
        self.text(left, y, title, "headline", 25)
        self.line(left, right, y + 7, .85)

    def item(self, left, right, y, item):
        name_width = pdfmetrics.stringWidth(item["name"], "serif", 13.7)
        size = min(13.7, 13.7 * (right - left - 34) / name_width)
        self.text(left, y, item["name"], "serif", size)
        self.text(right, y, item["price"], "serif", 14, BRICK, "right")

    def photo(self, path, x, y, width, height, angle):
        with Image.open(ROOT / path) as source:
            image = source.convert("RGBA")
        image = image.crop(image.getbbox())
        image.thumbnail((1050, 1500))
        scale = min(width / image.width, height / image.height)
        w, h = scale * image.width, scale * image.height
        self.pdf.saveState()
        self.pdf.translate(x + width / 2, HEIGHT - y - height / 2)
        self.pdf.rotate(angle)
        self.pdf.drawImage(ImageReader(image), -w / 2, -h / 2, w, h, mask="auto")
        self.pdf.restoreState()


def draw_lighthouse(pdf, cx, y, scale):
    pdf.saveState()
    pdf.translate(cx - 24 * scale, HEIGHT - y)
    pdf.scale(scale, -scale)
    pdf.setStrokeColor(HexColor(INK))
    pdf.setLineWidth(1.8)
    path = pdf.beginPath()
    path.moveTo(5, 38)
    path.curveTo(11, 34, 18, 34, 24, 38)
    path.curveTo(30, 42, 37, 42, 43, 38)
    pdf.drawPath(path)
    path = pdf.beginPath()
    path.moveTo(16, 35)
    path.lineTo(20, 14)
    path.lineTo(28, 14)
    path.lineTo(32, 35)
    path.close()
    pdf.drawPath(path)
    pdf.setFillColor(HexColor(BRICK))
    pdf.rect(18, 9, 12, 5, stroke=0, fill=1)
    pdf.setFillColor(HexColor(INK))
    pdf.rect(23, 5, 2, 4, stroke=0, fill=1)
    pdf.rect(22, 24, 4, 11, stroke=0, fill=1)
    pdf.line(14, 12, 5, 8)
    pdf.line(34, 12, 43, 8)
    pdf.restoreState()


def draw_ribbon(pdf, caption):
    pdf.saveState()
    pdf.translate(507, HEIGHT - 141)
    pdf.rotate(3)
    pdf.setFillColor(HexColor(BRICK))
    for direction in (-1, 1):
        tail = pdf.beginPath()
        for idx, (px, py) in enumerate([(57, 8), (76, 8), (71, -1), (76, -10), (57, -10)]):
            (tail.moveTo if idx == 0 else tail.lineTo)(direction * px, py)
        tail.close()
        pdf.drawPath(tail, stroke=0, fill=1)
    pdf.setLineWidth(0.8)
    pdf.setFillColor(HexColor('#FFF2CD'))
    pdf.setStrokeColor(HexColor(BRICK))
    pdf.rect(-64, -12, 128, 24, fill=1, stroke=1)
    main, location = caption.split(' in ', 1)
    pdf.setFillColor(HexColor(BROWN))
    pdf.setFont('bold', 12.2)
    pdf.drawCentredString(0, 1, main)
    pdf.setFont('headline', 10.6)
    pdf.drawCentredString(0, -9, 'in ' + location)
    pdf.restoreState()


def draw_footer(page):
    pdf = page.pdf
    page.fill(21, 731, 570, 41)
    page.line(21, 591, 731, .9)
    page.text(32, 747, "5003 Lakeshore Dr., Sylvan Lake AB T4S 1R3", "bold", 11.5)
    page.text(578, 747, "Call (780) 849-2577 for pickup or delivery", "bold", 11.5, INK, "right")
    contacts = [(48, "lakeside.convenience"), (197, "Lakeside Convenience"),
                (346, "lakeside.sylvanlake")]
    for x, handle in contacts:
        page.text(x, 764, handle, "contact", 10.4)

    # Vector Instagram, Facebook, TikTok and DoorDash marks.
    pdf.setStrokeColor(HexColor(INK))
    pdf.setFillColor(HexColor(INK))
    pdf.setLineWidth(1)
    pdf.roundRect(33, HEIGHT - 765.1, 9.5, 9.5, 2.6, stroke=1, fill=0)
    pdf.circle(37.75, HEIGHT - 760.35, 2.35, stroke=1, fill=0)
    pdf.circle(40.6, HEIGHT - 757.6, 0.65, stroke=0, fill=1)
    pdf.circle(186.75, HEIGHT - 760.6, 5.35, stroke=0, fill=1)
    page.text(187, 766.4, 'f', 'bold', 12.2, PAPER, 'center')
    pdf.saveState()
    pdf.translate(330.5, HEIGHT - 765)
    pdf.scale(0.52, 0.52)
    path = pdf.beginPath()
    path.moveTo(12, 20)
    path.lineTo(16, 20)
    path.curveTo(16.4, 16.8, 18.4, 15, 21, 14.8)
    path.lineTo(21, 11)
    path.curveTo(18.8, 11, 17.3, 11.8, 16, 12.7)
    path.lineTo(16, 6)
    path.curveTo(16, -2.7, 2, -3.3, 2, 5.7)
    path.curveTo(2, 10.1, 6.3, 13.2, 10, 12.3)
    path.lineTo(10, 8.4)
    path.curveTo(4.6, 9.4, 4.5, 2.8, 8.6, 3.2)
    path.curveTo(11, 3.2, 12, 4.6, 12, 6.5)
    path.close()
    pdf.setFillColor(HexColor(INK))
    pdf.drawPath(path, fill=1, stroke=0)
    pdf.restoreState()
    pdf.saveState()
    pdf.translate(483, HEIGHT - 765)
    pdf.scale(0.84, 0.84)
    pdf.scale(0.56, 0.56)
    path = pdf.beginPath()
    path.moveTo(0, 24)
    path.lineTo(29, 24)
    path.curveTo(45, 24, 49, 0, 31, 0)
    path.lineTo(22, 0)
    path.lineTo(13.4, 8.3)
    path.lineTo(30, 8.3)
    path.curveTo(35, 8.3, 35.5, 15, 30.2, 15)
    path.lineTo(9, 15)
    path.close()
    pdf.setFillColor(HexColor('#000000'))
    pdf.drawPath(path, stroke=0, fill=1)
    pdf.restoreState()
    page.text(578, 765, 'DoorDash', 'bold', 14.8, INK, 'right')


def draw_header(page, brand, waffles, dubai_cup):
    page.fill(21, 20, 570, 100)
    draw_lighthouse(page.pdf, 52, 27, .68)
    page.text(76, 55, brand, "headline", 32)
    page.text(38, 104, "Dessert Menu", "headline", 54)
    page.pdf.setFillColor(HexColor(OCHRE))
    page.pdf.ellipse(408, HEIGHT - 111, 561, HEIGHT - 27, stroke=0, fill=1)
    page.photo(waffles[0]["image"], 408, 30, 50, 80, 10)
    page.photo(waffles[1]["image"], 481, 24, 84, 91, -5)
    page.photo(dubai_cup["image"], 435, 40, 80, 75, 3)
    page.line(21, 591, 119, 2)
    page.line(21, 591, 122.2, .55)


def draw_cups_and_scoops(page, cups, scoops):
    page.section(27, 293, 152, "Strawberry Cups")
    for cup, y in zip(cups, (183, 234), strict=True):
        page.item(27, 293, y, cup)
        page.description(27, 293, y + 16, sentence_case(cup["note"]))

    page.section(317, 585, 152, scoops["name"])
    draw_ribbon(page.pdf, scoops["caption"])
    for index, scoop in enumerate(scoops["sizes"]):
        x = 317 + (index // 2) * 139
        y = 183 + (index % 2) * 22
        page.text(x, y, scoop["name"], "serif", 13)
        page.text(x + 125, y, scoop["price"], "serif", 13.7, BRICK, "right")
    page.line(317, 585, 214, .5, RULE, [2, 2])
    for index, addon in enumerate(scoops["addons"]):
        y = 232 + index * 19
        page.text(317, y, addon["name"], size=11.3)
        page.text(585, y, addon["price"], "serif", 12.5, BRICK, "right")


def draw_waffles(page, waffles, choices):
    for category, (left, right) in zip(waffles, [(27, 293), (317, 585)], strict=True):
        page.section(left, right, 296, category["name"])
        for index, (item, y) in enumerate(zip(category["options"], (326, 371, 416, 468), strict=True)):
            inset = 0
            if index == 3:
                page.fill(left - 2, 450, right - left + 4, 54)
                inset = 6
            page.item(left + inset, right - inset, y, item)
            page.description(left + inset, right - inset, y + 15, sentence_case(item["note"]))
            if index < 2:
                page.line(left, right, y + 32, .5, RULE, [2, 2])

    page.label(27, 519, "Choices for both build-your-own waffles")
    page.line(27, 585, 527)
    page.text(27, 544, choices["sauceHeading"], "serif", 14)
    page.text(317, 544, choices["toppingHeading"], "serif", 14)
    sauces = [
        name + "*" if name in choices["recommendedSauces"] else name
        for name in choices["sauces"]
    ]
    for left, right, options in [(27, 293, sauces), (317, 585, choices["toppings"])]:
        page.description(left, right, 560, " · ".join(options[:3]))
        page.description(left, right, 574, " · ".join(options[3:]))
    page.text(27, 589, "* " + choices["recommendationLabel"], "headline", 10, BRICK)


def draw_drinks(page, drinks):
    page.section(27, 585, 619, drinks["name"])
    prices = list(zip((280, 323), drinks["sizes"], strict=True))
    for x, size in prices:
        page.text(x, 619, size["name"], "bold", 9.6, align="right")
    by_name = {item["name"]: item for item in drinks["items"]}
    for name, y in [("Hot Chocolate", 646), ("French Vanilla Cappuccino", 679),
                    ("Mocha Latte Cappuccino", 699)]:
        item = by_name[name]
        page.text(27, y, name, "serif", 13.4)
        if name == "Hot Chocolate":
            page.text(27, y + 13, sentence_case(item["note"].strip("()")), size=10)
        for x, size in prices:
            page.text(x, y, item["prices"][size["key"]], "serif", 13, BRICK, "right")

    sahlab = by_name["Sahlab"]
    page.fill(348, 634, 237, 82)
    page.text(358, 655, sahlab["name"], "headline", 19)
    page.text(575, 654, sahlab["prices"]["large"], "serif", 14, BRICK, "right")
    page.description(358, 575, 673, "Warm Mediterranean milk drink with cinnamon, coconut and pistachio topping.")
    page.text(358, 704, "Perfect for Winter and Ice Fishing!", "headline", 10.8)


def build(destination, font_dir):
    register_fonts(font_dir)
    screen = read_screen(1)
    food = screen["screen1"]
    waffles = read_screen(2)["screen2"]
    cups_by_name = {cup["name"]: cup for cup in food["cups"]}
    cups = [cups_by_name[name] for name in CUP_NAMES]

    raw = BytesIO()
    pdf = canvas.Canvas(raw, pagesize=letter, pageCompression=1, invariant=1)
    pdf.setTitle(screen["brand"] + " — Dessert Menu")
    pdf.setAuthor(screen["brand"])
    pdf.setSubject("Single-sided US Letter menu")
    pdf.setViewerPreference("PrintScaling", "None")
    pdf.setViewerPreference("Duplex", "Simplex")
    page = MenuPage(pdf)
    draw_header(page, screen["brand"], waffles["waffles"], cups_by_name["Dubai Chocolate Strawberry Cup"])
    draw_cups_and_scoops(page, cups, food["scoops"])
    draw_waffles(page, waffles["waffles"], waffles["customization"])
    draw_drinks(page, food["drinks"])
    draw_footer(page)
    pdf.showPage()
    pdf.save()

    destination.parent.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(stream=raw.getvalue(), filetype="pdf") as doc:
        doc.rewrite_images(dpi_threshold=380, dpi_target=335, quality=92)
        pdf_bytes = doc.tobytes(garbage=4, deflate=True, no_new_id=True)
    with NamedTemporaryFile(dir=destination.parent, delete=False) as tmp:
        temp_path = Path(tmp.name)
    try:
        temp_path.write_bytes(pdf_bytes)
        temp_path.replace(destination)
    finally:
        temp_path.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "output/lakeside-dessert-menu.pdf")
    parser.add_argument("--font-dir", type=Path, help="Directory containing the Liberation TTF files")
    args = parser.parse_args()
    build(args.output, args.font_dir)
    print(f"Saved {args.output}")
