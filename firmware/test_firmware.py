"""Desktop checks. Run with Python, NumPy and Pillow, never copy to the board."""

from array import array
from io import BytesIO
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
from types import SimpleNamespace as NS
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw

import entropy

# ulab defaults to float arrays. CPython NumPy infers uint16 from the array.
ULAB = NS(array=np.array, float=np.float32, max=np.max, mean=np.mean)


def spectrogram(samples):
    return abs(np.fft.fft(samples))


def tone(hz, peak=90, dc=2048):
    phase = 2 * np.pi * np.arange(entropy.N) * hz / entropy.RATE
    return array("H", np.round(dc + peak * np.sin(phase)).astype(np.uint16))


def measure(samples):
    return entropy.bands(samples, ULAB, spectrogram)


def bitmap_bytes():
    frame = Image.new("RGB", (240, 240), (40, 40, 40))
    frame.putpixel((0, 0), (255, 0, 0))
    frame.putpixel((239, 239), (0, 0, 255))
    out = BytesIO()
    frame.save(out, format="BMP")
    return out.getvalue()


class Bitmap:
    def __init__(self, width, height, colors):
        assert width == height and width in (120, 240)
        self.image = Image.new("L", (width, height))
        self.colors = colors
        self.drawing = ImageDraw.Draw(self.image)

    def fill(self, value):
        self.image.paste(value, (0, 0, 240, 240))

    def __setitem__(self, pos, index):
        assert 0 <= index < self.colors
        self.image.putpixel(pos, index)


class Draw:
    @staticmethod
    def draw_polygon(bitmap, xs, ys, value):
        assert 0 <= value < bitmap.colors
        assert max(xs) < 240 and max(ys) < 240
        bitmap.drawing.polygon(list(zip(xs, ys)), outline=value)

    @staticmethod
    def draw_line(bitmap, x1, y1, x2, y2, value):
        assert 0 <= value < bitmap.colors
        assert 0 <= min(x1, y1, x2, y2) <= max(x1, y1, x2, y2) < 240
        bitmap.drawing.line((x1, y1, x2, y2), fill=value)


class TestPendant(unittest.TestCase):
    def test_adc(self):
        for i, hz in enumerate((93.75, 1000, 6125)):
            samples = tone(hz)
            levels = measure(samples)
            self.assertGreater(levels[i], 36)
            self.assertLess(sum(levels) - levels[i], 1)
            shifted = samples[157:] + samples[:157]
            np.testing.assert_allclose(measure(shifted), levels, atol=.001)
            np.testing.assert_allclose(measure(tone(hz, dc=1234)), levels, atol=.001)
        self.assertEqual(sum(measure(tone(0))), 0)
        samples[0] = 0x8000
        self.assertIsNone(measure(samples))

    def test_attacks(self):
        for band, hz in enumerate((82, 1025, 5030)):
            model = entropy.Reactor((3, 4, 5))
            for _ in range(10):
                model.update(measure(tone(0)), 50)
            self.assertEqual(sum(model.pulse), 0)
            model.update(measure(tone(hz)), 50)
            self.assertGreater(model.pulse[band], 0.9)
            self.assertEqual(sum(model.pulse) - model.pulse[band], 0)
            for _ in range(50):
                model.update(measure(tone(hz)), 50)
            self.assertGreater(model.level[band], 0.95)
            self.assertLess(sum(model.pulse), .01)
            for _ in range(20):
                model.update([0] * 3, 50)
            model.update(measure(tone(hz)), 50)
            self.assertGreater(model.pulse[band], .9)

    def test_loud_bass_and_simultaneous_attack(self):
        model = entropy.Reactor((3, 4, 5))
        model.update(measure(tone(75, 800)), 40)
        self.assertGreater(model.pulse[0], .9)
        self.assertEqual(model.pulse[1:], [0, 0])
        model.update([260, 210, 190], 40)
        self.assertGreater(min(model.pulse[1:]), .9)

    def test_bmp(self):
        source = bitmap_bytes()
        palette = [0] * 256
        entropy.photo_palette(palette)
        photo = entropy.load_bmp(BytesIO(source), Bitmap).image
        self.assertEqual(palette[photo.getpixel((0, 0))], 0xFF0000)
        self.assertEqual(palette[photo.getpixel((239, 239))], 0x0000FF)
        small = entropy.load_bmp(BytesIO(source), Bitmap, scale=2).image
        self.assertEqual(small.size, (120, 120))
        self.assertEqual(palette[small.getpixel((0, 0))], 0xFF0000)
        for bad in (source[:-1], source[:24], b"XX" + source[2:],
                    source[:28] + b"\x20" + source[29:]):
            with self.assertRaises(ValueError):
                entropy.load_bmp(BytesIO(bad), Bitmap)

    @unittest.skipUnless(shutil.which("node") and
                         (Path(__file__).resolve().parents[1] / "pendant.js").is_file(),
                         "Needs the browser exporter and Node.js")
    def test_browser_to_pendant(self):
        js = """
            const { encode } = require('./pendant.js');
            const pixels = new Uint8Array(240 * 240 * 4);
            for (let i = 0; i < 240 * 240; i++) {
                const y = Math.floor(i / 240);
                pixels[4 * i + (y < 80 ? 0 : y < 160 ? 1 : 2)] = 255;
                pixels[4 * i + 3] = 255;
            }
            process.stdout.write(encode(pixels));
        """
        data = subprocess.check_output(["node", "-e", js],
                                       cwd=Path(__file__).resolve().parents[1])
        self.assertEqual(len(data), 54 + 240 * 240 * 3)
        palette = [0] * 256
        entropy.photo_palette(palette)
        for scale in (1, 2):
            frame = entropy.load_bmp(BytesIO(data), Bitmap, scale).image
            for y, color in ((0, 0xFF0000), (110, 0x00FF00), (238, 0x0000FF)):
                self.assertEqual(palette[frame.getpixel((52, y // scale))], color)

    def test_art_bounds(self):
        ink = Bitmap(240, 240, 8)
        for field in entropy.FIELDS:
            for phase in range(256):
                for bass in (-12, 8):
                    field(ink, Draw, phase, bass, 15, 11)
        model = entropy.Reactor((3, 4, 5))
        strips = [NS() for _ in range(12)]
        entropy.splice(strips, model)
        self.assertTrue(all(s.x == 0 for s in strips))
        model.update([90, 70, 60], 50)
        entropy.splice(strips, model)
        self.assertLess(min(s.x for s in strips), 0)
        self.assertGreater(max(s.x for s in strips), 0)

    def test_code_entrypoint(self):
        # Exercise actual control flow against stubs. This is not a device test.
        class Done(Exception):
            pass

        class Screen:
            root_group = None

            def __init__(self):
                self.history = []

            def refresh(self):
                self.history.append((len(self.root_group), self.root_group[0].pixel_shader[6]))
                if len(self.history) >= 5:
                    raise Done()

        def events():
            yield None
            for start, length in ((100, 100), (300, 120), (600, 80), (950, 830)):
                yield NS(pressed=True, timestamp=start)
                yield NS(pressed=False, timestamp=start + length)
                yield None

        def readinto(raw, loop):
            self.assertTrue(loop)
            raw[:] = tone(82)

        for has_image, heap in ((False, 130000), (True, 130000), (True, 65000)):
            screen = Screen()
            board = NS(**{"GP%d" % i: i for i in (2, 3, 4, 5, 15, 26)})
            modules = {
                "analogbufio": NS(BufferedIn=lambda *a, **kw: NS(readinto=readinto)),
                "bitmaptools": Draw, "board": board,
                "busdisplay": NS(BusDisplay=lambda *a, **kw: screen),
                "busio": NS(SPI=lambda *a, **kw: None),
                "displayio": NS(release_displays=lambda: None, Group=lambda **kw: [],
                                Bitmap=Bitmap, TileGrid=lambda image, **kw: NS(**kw),
                                Palette=lambda n: [0] * n),
                "fourwire": NS(FourWire=lambda *a, **kw: None),
                "keypad": NS(Keys=lambda *a, **kw: NS(events=NS(get=events().__next__))),
                "ulab": NS(numpy=ULAB), "ulab.utils": NS(spectrogram=spectrogram),
            }
            source = Path(__file__).with_name("code.py")
            real_open = open

            def fake_open(path, *args, **kwargs):
                if path == "/entropy.bmp":
                    if has_image:
                        return BytesIO(bitmap_bytes())
                    raise FileNotFoundError("Test of missing artwork")
                return real_open(path, *args, **kwargs)

            with patch.dict(sys.modules, modules), patch("builtins.open", fake_open), \
                    patch("gc.mem_free", return_value=heap, create=True), \
                    self.assertRaises(Done):
                runpy.run_path(str(source))
            self.assertEqual([n for n, _ in screen.history],
                             [12, 1, 1, 1, 1] if has_image else [1] * 5)
            self.assertEqual(screen.history[-1][1], entropy.PALETTES[1][6])


def preview(path):
    ink = Bitmap(240, 240, 8)
    plate = Image.new("RGB", (720, 480))
    model = entropy.Reactor((3, 4, 5))
    for j in range(2):
        if j:
            model.update([90, 55, 29], 80)
        model.phase = 31.0
        for i in range(3):
            entropy.paint(ink, Draw, i, model)
            rgb = ink.image.convert("P")
            rgb.putpalette([(color >> shift) & 255 for color in entropy.PALETTES[0]
                            for shift in (16, 8, 0)])
            plate.paste(rgb.convert("RGB"), (240 * i, 240 * j))
    plate.save(path)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--preview":
        preview(sys.argv[2])
    else:
        unittest.main()
