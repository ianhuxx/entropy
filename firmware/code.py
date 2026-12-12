"""Entropy / Splice. CircuitPython 11.0.0 on a Waveshare RP2040-Zero."""

import gc
import time
from array import array

import analogbufio
import bitmaptools
import board
import busdisplay
import busio
import displayio
import fourwire
import keypad
from ulab import numpy as np
from ulab.utils import spectrogram

import entropy

# Splice carrier. 7-pin ST7789, dedicated SPI, no chip select or BL control.
CLOCK, MOSI, RESET, DC = board.GP2, board.GP3, board.GP4, board.GP5
MIC, BUTTON = board.GP26, board.GP15
SPI_HZ = 24000000
ROTATION = 0       # degrees clockwise in multiples of 90
ROW_START = 0      # try 80 for the alternate 240x320 RAM crop
BGR = False        # swap if red and blue are reversed
INVERT = True      # set False for panels using normal polarity
FLOORS = (3.0, 4.0, 5.0)  # low/mid/high FFT estimates, 12-bit ADC scale
DIAGNOSTICS = False
PHOTO = "/entropy.bmp"


def make_panel():
    # Clear an existing display on soft reload, including an active serial REPL.
    displayio.release_displays()
    spi = busio.SPI(CLOCK, MOSI=MOSI)
    bus = fourwire.FourWire(spi, command=DC, reset=RESET, chip_select=None, baudrate=SPI_HZ)
    # BusDisplay init packets are command, parameter count (+ delay flag),
    # parameters, then optional delay in ms. ST7789 16-bit/pixel, RGB order.
    seq = bytes((
        0x01, 0x80, 150,             # software reset
        0x11, 0x80, 150,             # exit sleep
        0x3A, 0x81, 0x55, 10,        # RGB565
        0x36, 1, 0x08 if BGR else 0,
        0x21 if INVERT else 0x20, 0,
        0x13, 0x80, 20,              # normal mode
        0x29, 0x80, 100,             # display on
    ))
    return busdisplay.BusDisplay(bus, seq, width=240, height=240, rotation=ROTATION,
                                 rowstart=ROW_START, auto_refresh=False)


def load_photo(path, scale):
    group = displayio.Group(scale=scale)
    with open(path, "rb") as stream:
        image = entropy.load_bmp(stream, displayio.Bitmap, scale)
    colors = displayio.Palette(256)
    entropy.photo_palette(colors)
    for i in range(12):
        group.append(displayio.TileGrid(image, pixel_shader=colors,
                                       tile_width=240 // scale, tile_height=20 // scale,
                                       default_tile=i, y=20 * i // scale))
    return group


def check_input(ink, values, peak):
    ink.fill(0)
    for i in range(3):
        y = 65 + i * 48
        bitmaptools.fill_region(ink, 10, y, 230, y + 16, 1)
        w = min(220, int(values[i] * 2))
        if w:
            bitmaptools.fill_region(ink, 10, y, 10 + w, y + 16, 4 + i)
    bitmaptools.fill_region(ink, 10, 10, 230, 26, 6 if peak else 2)


def main():
    panel = make_panel()
    raw = array('H', [0] * entropy.N)
    model = entropy.Reactor(FLOORS)
    # Allocate the drawing surface first so the procedural modes always exist.
    ink = displayio.Bitmap(240, 240, 8)
    palette = displayio.Palette(8)
    drawing = displayio.Group()
    drawing.append(displayio.TileGrid(ink, pixel_shader=palette))
    keys = keypad.Keys((BUTTON,), value_when_pressed=False, pull=True,
                       interval=0.012, debounce_threshold=2, max_events=8)
    mic = analogbufio.BufferedIn(MIC, sample_rate=entropy.RATE)
    photo = None
    if not DIAGNOSTICS:
        for scale in (1, 2):
            gc.collect()
            # Preserve room for the FFT and display. Large contiguous blocks
            # can still fail if the heap is fragmented, so retry at half size.
            if gc.mem_free() < 36000 + 57600 // (scale * scale):
                continue
            try:
                photo = load_photo(PHOTO, scale)
            except (OSError, ValueError) as error:
                print("Photo skipped:", error)
                break
            except MemoryError:
                continue
            gc.collect()
            if gc.mem_free() >= 36000:
                print("Photo size:", 240 // scale)
                break
            photo = None
        else:
            print("Photo skipped: low memory")
        gc.collect()

    mode = len(entropy.FIELDS) if photo is not None else 0
    modes = len(entropy.FIELDS) + int(photo is not None)
    color = 0
    down = None
    change = True
    mic.readinto(raw, loop=True)  # 12-bit, 64 ms rotating RAM buffer
    time.sleep(0.08)
    previous = time.monotonic_ns()
    last_print = previous
    while True:
        now = time.monotonic_ns()
        values = entropy.bands(raw, np, spectrogram)
        if values is None:
            values = (0, 0, 0)
        model.update(values, (now - previous) // 1000000)
        previous = now
        event = keys.events.get()
        while event is not None:
            if event.pressed:
                down = event.timestamp
            elif down is not None:
                held_ms = (event.timestamp - down) & 0x1FFFFFFF
                if held_ms >= 700:
                    color = (color + 1) % len(entropy.PALETTES)
                    if mode == len(entropy.FIELDS):
                        mode = 0
                else:
                    mode = (mode + 1) % modes
                down = None
                change = True
            event = keys.events.get()

        if change:
            for i, rgb in enumerate(entropy.PALETTES[color]):
                palette[i] = rgb
            target = photo if mode == len(entropy.FIELDS) else drawing
            if panel.root_group is not target:
                panel.root_group = target
            change = False

        if DIAGNOSTICS:
            lo, hi = min(raw), max(raw)
            check_input(ink, values, lo < 20 or hi > 4075)
            if now - last_print > 250000000:
                print("ADC range", lo, hi, "bands", values, "heap", gc.mem_free())
                last_print = now
        elif mode == len(entropy.FIELDS):
            entropy.splice(photo, model, scale)
        else:
            entropy.paint(ink, bitmaptools, mode, model)
        panel.refresh()


main()
