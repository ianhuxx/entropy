"""Entropy / Splice. DSP, indexed image import and 240-pixel artwork."""

from math import sin

RATE = 16000
N = 1024
# 15.625 Hz/bin. Leave space near DC & Nyquist and between adjacent bands.
BANDS = ((3, 13), (16, 129), (160, 481))
PALETTES = (
    (0x08090B, 0x343033, 0x797372, 0xC0B7AA, 0xFFF0DA, 0xAD381B, 0xFF5523, 0xFFAE77),
    (0x060F0E, 0x183532, 0x406359, 0x88AF99, 0xD9F4DC, 0x567830, 0xC6F34B, 0xF0FFB1),
    (0x0C081B, 0x32274F, 0x6760A2, 0xBB98E7, 0xE5D8FF, 0xCA3164, 0xFF769F, 0x73E6EF),
)


def bands(raw, np, spectrogram):
    """Magnitude FFT of a snapshot of a free-running 12-bit DMA ring.

    A circular shift changes phase only. A conventional fixed Hann window
    would weight arbitrary samples more than others without the DMA cursor.
    Snapshot before conversion to reduce overlap with concurrent ADC writes.
    """
    samples = np.array(raw[:], dtype=np.float)
    if np.max(samples) > 4095:  # ADC reports a conversion error in bit 15
        return None
    samples -= np.mean(samples)
    mag = spectrogram(samples)
    levels = []
    for start, stop in BANDS:
        section = mag[start:stop]
        # Combine peak (pitched tones) with a width-adjusted noise estimate.
        value = (np.max(section) + np.mean(section) * (stop - start) ** 0.5) / N
        levels.append(value)
    return levels


class Reactor:
    """Separate smooth movement and fast attack envelopes for each band."""

    def __init__(self, floors):
        self.floors = floors
        self.prev = [0.0] * 3
        self.bed = [0.0] * 3
        self.peak = [0.0] * 3
        self.level = [0.0] * 3
        self.pulse = [0.0] * 3
        self.cooldown = [0] * 3
        self.phase = 0.0

    def update(self, values, ms):
        ms = max(1, min(250, ms))
        loudest = max(values)
        for i in range(3):
            # A loud, off-bin tone spills into adjacent rectangular FFT bands.
            # Do not amplify a small sidelobe into a separate full-scale hit.
            floor = max(self.floors[i], 0.06 * loudest)
            strength = max(0.0, values[i] - floor)
            self.peak[i] = max(3 * floor, self.peak[i] * (1 - ms / 1500), strength)
            target = strength / self.peak[i]
            tau = 48 if target > self.level[i] else 240
            self.level[i] += (target - self.level[i]) * ms / (ms + tau)
            self.cooldown[i] -= ms
            self.pulse[i] *= max(0.0, 1 - ms / (185, 146, 108)[i])
            # Re-arm on falling energy. A held tone keeps its motion without
            # hammering the kick/shear/spark controls on every analysis.
            if (self.cooldown[i] <= 0 and strength > 1.5 * floor
                    and strength > 1.45 * self.prev[i]
                    and strength > 1.55 * self.bed[i]):
                self.pulse[i] = min(1.0, target * 1.35)
                self.cooldown[i] = (145, 112, 86)[i]
            self.bed[i] += (strength - self.bed[i]) * ms / (ms + 360)
            self.prev[i] = strength
        self.phase = (self.phase + ms * (0.013 + self.level[0] * 0.019
                                        + self.pulse[1] * 0.065)) % 256


def photo_palette(palette):
    """6x6x6 RGB cube plus a denser 40-step neutral ramp for ink studies."""
    for i in range(216):
        palette[i] = (i // 36 * 51 << 16) | (i // 6 % 6 * 51 << 8) | (i % 6 * 51)
    for i in range(40):
        palette[216 + i] = ((i * 255 + 19) // 39) * 0x010101


def load_bmp(stream, make_bitmap, scale=1):
    """Read one validated 240x240, BGR24, bottom-up Windows bitmap.

    A single scanline and 8-bit indexed bitmap replace a 173 kB RGB buffer.
    Refuse other formats before allocating any pixel storage.
    """
    hdr = stream.read(54)
    if (len(hdr) != 54 or hdr[:2] != b'BM'
            or hdr[10:18] != b'\x36\0\0\0\x28\0\0\0'
            or hdr[18:26] != b'\xf0\0\0\0\xf0\0\0\0'
            or hdr[26:34] != b'\1\0\x18\0\0\0\0\0'):
        raise ValueError("Expected Entropy 240x240 BGR24 BMP")
    size = 240 // scale
    bitmap = make_bitmap(size, size, 256)
    row = bytearray(720)
    for y in range(239, -1, -1):
        if stream.readinto(row) != 720:
            raise ValueError("Incomplete BMP")
        if y % scale:
            continue
        dest_y = y // scale
        # Small 2x2 ordered dither. Do not turn near-black into colored noise.
        bias = (7, 32) if dest_y & 1 else (45, 19)
        for x in range(size):
            pos = 3 * x * scale
            b, g, r = row[pos], row[pos + 1], row[pos + 2]
            if max(r, g, b) - min(r, g, b) < 20:
                index = 216 + ((r + 2 * g + b) * 39 + 510) // 1020
            else:
                d = bias[x & 1]
                index = ((r + d) // 51 * 36 + (g + d) // 51 * 6 + (b + d) // 51)
            bitmap[x, dest_y] = index
    return bitmap


# Small integer lookup, avoiding hundreds of software trig calls per frame.
S = tuple(int(127 * sin(i * 0.0245436926)) for i in range(256))
X = bytearray(32)
Y = bytearray(32)


def aperture(ink, draw, phase, bass, shear, spark):
    """A drifting topographic surface pinched into a dark central aperture."""
    for j in range(19):
        twist = phase + j * 3
        dx = 120 + S[(twist + j * 2) & 255] // 12 + (shear // 2 if j < 9 else -(shear // 2))
        dy = 120 + S[(2 * twist + 64) & 255] // 12
        base = 21 + j * 3 + bass
        for i in range(32):
            a = 8 * i
            radius = base + S[(a * 3 + twist) & 255] // 10 + S[(a * 5 - twist) & 255] // 19
            X[i] = dx + (S[(a + 64) & 255] * radius >> 7)
            Y[i] = dy + (S[a] * radius >> 7)
        color = (2, 3, 4, 3, 2, 1)[(j + phase // 12) % 6]
        if j == 4 or (spark and j == 12):
            color = 6
        draw.draw_polygon(ink, X, Y, color)


def raster(ink, draw, phase, bass, shear, spark):
    """Two overlaid scanline masses with an irregular split on the attack."""
    for i in range(70):
        y = 16 + 3 * i
        side = (i * 6 + phase) & 255
        spread = (i * (69 - i) * (81 + bass)) // 1191
        left = 120 - spread + S[side] // 9
        right = 120 + spread + S[(side + 80) & 255] // 9
        seam = 120 + (S[(i * 5 - phase) & 255] * spread >> 8)
        shift = shear if (i + phase // 8) % 11 < 5 else -shear
        left, right = left + shift, right + shift
        if left < seam - 3:
            draw.draw_line(ink, left, y, seam - 3, y, 1 + (S[side] + 127) // 64)
        if right > seam + 3:
            draw.draw_line(ink, seam + 3, y, right, y, 3 if i % 4 else 5)
        draw.draw_line(ink, seam - 1, y, seam + spark + 1, y, 6 if i % 3 else 7)


def arc(ink, draw, phase, bass, shear, spark):
    """Tensioned filaments around a small core. Bright overtones fork outward."""
    for i in range(84):
        a = (3 * i + phase) & 255
        b = (a + 25 + S[(2 * a + phase) & 255] // 6) & 255
        reach = 66 + bass + S[(5 * a + phase * 2) & 255] // 4
        x = 120 + (S[(a + 64) & 255] * reach >> 7)
        y = 120 + (S[a] * reach >> 7)
        cx = 120 + S[(b + 64) & 255] // 5 + (shear if b < 128 else -shear)
        cy = 120 + S[b] // 5
        draw.draw_line(ink, x, y, cx, cy, 1 + i % 4)
        if i % 6 == 0 or (spark and i % 3 == 0):
            draw.draw_line(ink, cx, cy, x + spark, y - spark, 6 if i % 2 else 7)
            draw.draw_line(ink, x, y, x + 3, y, 6)


FIELDS = (aperture, raster, arc)


def paint(ink, draw, field, reactor):
    ink.fill(0)
    bass = int(8 * reactor.level[0] - 12 * reactor.pulse[0])
    shear = int(12 * reactor.pulse[1] + 3 * reactor.level[1])
    spark = int(8 * reactor.pulse[2] + 3 * reactor.level[2])
    phase = int(reactor.phase)
    FIELDS[field](ink, draw, phase, bass, shear, spark)
    for i in range(3 * spark):
        x = (i * 79 + phase * 5) % 208 + 10
        y = (i * i * 23 + phase) % 224 + 8
        draw.draw_line(ink, x, y, x + i % 9 + 1, y, 4 if i % 2 else 6)


def splice(strips, reactor, scale=1):
    """Split an imported frame along horizontal fault lines, returning to rest."""
    p = int(reactor.phase)
    swell = reactor.level[0] * 4 + reactor.pulse[0] * 9
    slip = reactor.pulse[1] * 17 + reactor.level[1] * 4
    flicker = reactor.pulse[2] * 9 + reactor.level[2] * 2
    for i, strip in enumerate(strips):
        x = S[(p + i * 22) & 255] * swell / 127
        x += slip if i % 4 < 2 else -slip
        if (i + p // 7) % 3 == 0:
            x += flicker if i % 2 else -flicker
        strip.x = int(x / scale)
