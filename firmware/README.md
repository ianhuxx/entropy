# Entropy on RP2040-Zero

The pendant runs three original procedural drawings and an optional image mode. The microphone drives them directly. The browser is only needed to prepare an image. No accounts, radio link, SD card or recorded audio are involved.

**Prototype status.** Desktop tests cover the algorithm, graphics bounds, BMP reader and control flow. The display, sound response, free memory, current draw and frame timing still need a physical bench test. This is interpreted CircuitPython source. The generic board runtime is a separate download.

## Bench setup

Use a Waveshare RP2040-Zero with 2 MB flash, an analog MAX4466 breakout and a 240 × 240 ST7789 seven-pin SPI breakout with a permanently selected controller. Use a module designed for 3.3 V, with an onboard backlight limiter and the light on by default when BLK is open. Check the actual seller drawing and pin labels before wiring. Pin order varies.

| Module signal | RP2040-Zero |
| --- | --- |
| LCD GND, mic GND, button return | GND |
| LCD VCC, mic VCC | 3V3 |
| LCD SCL / SCK | GP2 |
| LCD SDA / DIN / MOSI | GP3 |
| LCD RES / RST | GP4 |
| LCD DC | GP5 |
| LCD BLK | Leave open on the specified default-on module |
| Mic OUT | GP26 / ADC0 |
| Momentary button | GP15 to GND, internal pull-up |

Use only USB power through the Zero for this version. Keep the display on its own SPI bus. The mic must have a biased analog output within the 3.3 V ADC range. A digital threshold sensor, I2S microphone or 5 V output requires different hardware. With the power disconnected, check continuity to every module pad and check for shorts between the supply and ground. Inspect the rear mic opening and USB clearance.

## Install

1. Back up any files already on the board. Download the [Waveshare RP2040-Zero CircuitPython 11.0.0 UF2](https://circuitpython.org/board/waveshare_rp2040_zero/). Choose the board-specific UF2. The project uses built-in modules only.
2. With peripherals verified, hold BOOT while connecting a USB **data** cable to the Zero, then release. Copy the UF2 to the RPI-RP2 drive. Wait for the CIRCUITPY drive to appear.
3. Copy `entropy.py` to the root of CIRCUITPY, then copy `code.py` last. Copy just those two source files. The tests use desktop libraries.
4. Eject the drive after writes finish. The program normally restarts after a file change. Press RESET to restart if needed. Inspect USB serial for any traceback. Start with the procedural modes before adding a photo.

## Play

- **Tap and release** to cycle through Aperture, Raster, Arc and the optional Splice image. Bass pinches and swells the surface, mids shear it, and high-frequency attacks throw fragments.
- **Hold at least 0.7 seconds and release** to cycle through Oxide, Isotope and Prism. In photo mode this returns to Aperture with the new colors. Changes stay in RAM.
- **Add artwork** by exporting a frame from the browser's pendant view. Copy it to `CIRCUITPY/entropy.bmp`, replacing any earlier frame. Wait for the write to finish and eject. With a supported image, the pendant boots directly into Splice. Tap to reach the procedural modes. Remove the file to start in Aperture.
- The import format is 240 × 240 pixels, bottom-up, uncompressed BGR24 Windows BMP, 40-byte DIB header, pixels beginning at byte 54. The firmware dithers it into an indexed palette with a fine grayscale ramp, then moves 12 strips with the music. Expect some color changes. A missing, incompatible, truncated or too-large-for-RAM image is skipped with a serial message.

## First checks and calibration

1. Set `DIAGNOSTICS = True` in `code.py` for a bench test. A gray bar near the top turns orange when samples approach either ADC rail. The three bars below it show lows, mids and highs. Serial output reports ADC range, band estimates and free heap. No waveforms are exported.
2. If the image is offset, check `ROW_START` at 0 and 80. Set `ROTATION` in 90-degree steps to orient the actual module. Use `BGR` if red and blue swap and `INVERT` for reversed polarity. A lit blank screen warrants checking RES, DC, MOSI and SCK labels, then trying `SPI_HZ = 8000000`. A dark panel may require a different BLK circuit. Check its schematic before connecting anything.
3. Look for a quiet ADC near half-scale. Test speech, a bass track and a clap. If the clipping bar stays on, reduce the MAX4466 gain. If the signal barely moves, check the mic port and gain. Set each `FLOORS` entry just above the corresponding quiet-room reading. These are band estimates on a 12-bit ADC scale. They do not measure dB. Restore `DIAGNOSTICS = False`.
4. Verify button action, photo orientation, color and reset behavior. Run the assembled unit on the bench long enough to check temperature, power stability, cable retention and motion before considering wear. Some USB power banks shut down at low draw.

## Implementation and limits

The RP2040 ADC continuously updates a 1,024-sample ring in RAM at a nominal 16 kHz. The application snapshots its last 64 ms, removes DC and computes FFT magnitudes. A circular shift preserves magnitudes, so the code does not need a DMA cursor. A conversion error skips that frame. Slow envelopes set size and density. Relative increases across a short and a long baseline trigger separate pulses with cooldowns. Bin centers span roughly 47–188 Hz, 250–2,000 Hz and 2,500–7,500 Hz.

The response is an estimate. Aliasing, room noise and spectral leakage can move more than one band. The snapshot can overlap a DMA write and short hits may be missed if a display update takes longer than the capture window. A full RGB565 frame sends 115,200 bytes, taking at least 38.4 ms at the requested 24 MHz even before drawing and analysis. No measured frame rate or battery life is claimed.

The drawing layer uses 28,800 bytes. The optional indexed image uses another 57,600 bytes plus its palette and sprites. If the free heap would drop below 36,000 bytes, the loader retries with a 120 x 120 image scaled to fill the display. That fallback uses 14,400 bytes for pixels. If memory is still tight it skips the image. This margin is provisional until board testing.

### Desktop validation

From the repository root with Python, NumPy and Pillow installed, run

```sh
python -B firmware/test_firmware.py -v
```

The test substitutes NumPy for the device FFT and stubs hardware APIs. If Node.js and the browser exporter are available it also sends a real exported BMP through both firmware import paths. It exercises rotated buffers, DC offset, synthetic band isolation, attack recovery, simultaneous signals, BMP validation, drawing bounds and button transitions. To render a desktop comparison of the three fields at rest and on a hit, run

```sh
python -B firmware/test_firmware.py --preview fields.png
```

### Hardware and runtime references

- [RP2040-Zero board reference](https://www.waveshare.com/rp2040-zero.htm) and [CircuitPython pin aliases](https://github.com/adafruit/circuitpython/blob/11.0.0/ports/raspberrypi/boards/waveshare_rp2040_zero/pins.c)
- [Analog buffer semantics](https://docs.circuitpython.org/en/latest/shared-bindings/analogbufio/) and [RP2040 looped DMA implementation](https://github.com/adafruit/circuitpython/blob/11.0.0/ports/raspberrypi/common-hal/analogbufio/BufferedIn.c)
- [FFT magnitude helper](https://docs.circuitpython.org/en/latest/shared-bindings/ulab/utils/) and [key timestamps](https://docs.circuitpython.org/en/latest/shared-bindings/keypad/)
- [FourWire chip select options](https://docs.circuitpython.org/en/latest/shared-bindings/fourwire/), [BusDisplay](https://docs.circuitpython.org/en/latest/shared-bindings/busdisplay/) and [ST7789 controller reference implementation](https://github.com/adafruit/Adafruit_CircuitPython_ST7789/blob/main/adafruit_st7789.py)
