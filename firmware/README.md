# Embedded firmware target (not yet implemented)

This directory deliberately contains **no pretend ESP32 firmware**. The shipped application is browser-executed. Develop a real device implementation using `docs/DEVELOPMENT_SPEC_ZH.md` §7–12, targeting ESP32-S3 + INMP441 + ST7789.

Recommended order: verify I²S audio acquisition -> compute band/onset parameters -> render stable FIELD at 240×240 -> implement IMAGE preprocessed RGB565 -> local WiFi upload -> add protected battery/power path -> design and order coupon-eligible PCB.

A pin map must be selected only after confirming the exact ESP32 developer board and physical display breakout. No LiPo charger schematics are provided because battery safety and component-specific current ratings need hardware verification.
