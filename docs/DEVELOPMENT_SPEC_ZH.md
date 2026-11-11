# ENTROPY / NOISE — Signal Archaeology

**完整产品与开发规格书 / Development Specification v1.0**  
日期：2026-11-11 · 状态：原型已实现（浏览器视觉引擎）；独立 ESP32 固件 / PCB 尚未实现。  
目标：一件可佩戴、独立发光、由声音驱动的生成影像首饰。视觉核心是「具有损坏历史的数字物质」，不是频谱仪、RGB 彩条或标准 Glitch 滤镜。

---

## 0. 决策记录 / Executive decisions

1. **两个模式，共用同一套材料模型。** `IMAGE / DECAY` 处理用户照片；`FIELD / RECONSTRUCTION` 自主生成抽象场。
2. **同一套音频特征，共用同一份 Visual State。** 音乐改变结构性应力、侵蚀、断裂和记忆，而非简单地将音量映射成缩放。
3. **先完成视觉语言，再缩小到 ESP32。** 交付的 `index.html` 已可运行、可上传照片、读取本地音乐、申请浏览器麦克风权限、控制系统参数、导出 PNG。它不等于硬件固件。
4. **硬件研发顺序**：USB 供电桌面 ESP32 → 彩屏 + 麦克风 → 设备端照片导入 → 电池与安全供电 → 原创嘉立创 EDA 免费沉金 PCB。
5. **颜色纪律**：最多一主色 + 一强调色；默认 OXIDE 黑、骨白、锈红；ISOTOPE、ULTRAVIOLET 是有节制的备选。
6. **不做 MIDI 控制器**。设备独立声学输入、独立显示，可选上传照片但不依赖云端。

### 0.1 已完成 / 未完成

| 工作包 | 状态 | 可核查内容 |
|---|---|---|
| 视觉原型 | **已实现，浏览器** | 两种模式，确定性的多层纹理、异常断层、残影、三色主题 |
| 输入 | **已实现，浏览器** | 合成 Demo clock、本地音频 Web Audio FFT、浏览器麦克风（受权限限制） |
| 图像 | **已实现，浏览器** | 本地上传、图像预处理、按行位移、分段失真、帧导出 |
| 设备端固件 | **未完成** | 尚无经实际 ESP32 编译、烧录、测试的项目 |
| PCB/电源 | **未完成** | 尚无可生产的嘉立创 EDA 电路图、封装、Gerber |
| 电池、外壳 | **未完成** | 需要尺寸实测和完整电池安全设计 |

> **关于质量**：艺术家参考是针对结构、限制和时间语法的研究，并非复制任何人的单一作品。这一版是一个视觉系统的功能原型，不等于之前概念图的摄影级材质细节。

---

## 1. 项目定位与艺术叙事

### 1.1 核心命题

**The system remembers damage.** 声音在一个材料场上产生「应力 → 断裂 → 残留 → 恢复」的历史。

- 稳定状态：稀疏、有序、方向明确、留白丰富。
- 受力状态：局部出现扭转、裂纹、不连续的流线。
- 崩塌状态：局部结构性脱落，保留残余碎片与沉积。
- 恢复状态：裂纹衰退，原图或材料场重新可辨。

**不允许**：满屏常驻扫描线、每拍随机红蓝色差、缺乏动机的随机噪点、彩虹色相轮、与声音瞬态硬同步的整屏频闪。

### 1.2 视觉构图规则

- 只保留 **一个视觉主体**，明确前景、主结构、残余细节。
- 画面约 **25–50% 低信息密度区域**；空白也是作品的一部分。
- 控制断裂事件上限：同一画面不超过 12–14 个活跃断层；避免没有主体的叠加噪声。
- 照片模式保留主体面部/花瓣/建筑轮廓的主要结构，永远有“完整区域”作为损坏对比。
- 类似印刷 / 电子显微镜的色彩：绝大多数时间单色。每次亮色面积不超过画面 8–15%（艺术目标，不是软件硬约束）。
- 错误必须“有位置”和“有方向”，而不是每帧重新洗牌。

### 1.3 色彩 Token

| 调色板 | 背景 | 主体 | 辅色 | 故障强调 |
|---|---|---|---|---|
| OXIDE（默认） | `#090A09` | `#DCD8C8` | `#727670` | `#CF4D26` |
| ISOTOPE | `#07100E` | `#C2D2C5` | `#406256` | `#C2E652` |
| ULTRAVIOLET | `#0D0B15` | `#CEC1D9` | `#624B76` | `#E16945` |

颜色更改应采用 0.8–3 秒平滑插值；真实音量只控制结构/亮度，小概率瞬态可以短暂激活强调色。不支持音乐频率直接决定 RGB 主色的硬跳变。

---

## 2. 使用体验（交互设计）

### 2.1 上电和默认行为

- 开机 0–1 秒：短暂的 4–6 点自检 / 白色定位标记；避免玩具式启动动画。
- 默认进入最近使用的模式，若无照片进入 FIELD。
- 没有声音输入时仍然每秒低速演化；若佩戴且环境安静，画面不应死掉。
- 单击：FIELD ↔ IMAGE；长按 1.5 秒：切换主题；双击：重置断层，恢复初始图像；长按 4 秒：关机。
- 不使用触摸屏（成本和反应不确定），只保留一个侧边按钮或隐藏电容键，未来再加第二颗按键。

### 2.2 图片上传（正式硬件版）

- 设备启动配置模式 Wi-Fi AP（如 `ENTROPY-XXXX`），本地手机网页上传。无需云端账户。
- 由手机网页先裁切并缩小至 **240×240 RGB565**，发送给设备；固件存于 LittleFS 或固定 flash 资产分区。
- 默认最多保存 2–3 张图，具体数量取决于芯片的 Flash 分区大小；不存原始大尺寸照片。
- 图像与通信均在本地处理。不建议开放不设密码的配置热点；使用物理按键进入短时配置模式，并随机生成或设置 AP 密码。

### 2.3 运行模式

`FIELD`: 生成有机层理与断裂，兼具图像扫描与电子化石气质。  
`IMAGE`: 上传的照片先在预处理阶段压缩、校正灰阶和曝光，然后参与同一套断裂与恢复系统。  
`DEMO CLOCK`: 本地计算的人工测试信号，模拟 126 BPM 的 kick/snare/hat，不等于真实音频。仅用于调参数。

---

## 3. 音频 → 视觉的完整数据流

```text
INMP441 I²S microphone
  -> I²S DMA audio buffers (22,050 Hz nominal)
  -> DC removal + windowing
  -> FFT / RMS / positive spectral flux
  -> bands + adaptive normalization + onset detector
  -> two-speed smoothing / dynamic state variables
  -> structural state (stress, entropy, fracture events, memory)
  -> [IMAGE / DECAY] or [FIELD / RECONSTRUCTION]
  -> RGB565 tile buffer / LCD DMA transfer
```

### 3.1 建议 DSP 参数（ESP32-S3 原生实现目标）

- I²S mono 22,050 Hz, 32-bit slot（从麦克风有效 24-bit 数据转换为浮点 PCM，注意位对齐）。采样率也可改用 16kHz，但 16kHz 的 Nyquist 为 8kHz，无法单独分析 10kHz 频段。
- FFT: 1024 点 Hann window，hop=256 samples（11.6ms 计算节奏）；频率分辨率约 21.5Hz。
- RMS: 1024 点时窗。不要无上限使用固定阈值，否则不同音箱/佩戴环境表现差异巨大。
- 三段视觉能量（可变）: `bass=35–160 Hz`, `mid=180–2600 Hz`, `high=3500–9500 Hz`。
- Onset: 只计算正向 Spectral Flux，用最近 1–2s 的滑动均值/中位数设动态阈值，门槛 `flux > median*1.6 + small_floor`；180ms refractory / cooldown。
- 常规音量与频带：20–40ms attack、250–600ms release。强瞬态 60–160ms；视觉结构的恢复 2–6s。

`AudioFeatures {bass, mid, high, rms, flux, onset}` 均规范化至 0..1。开发版提供动态调节和静音校准；正式版应加入稳健的噪声门和自动增益校准。

### 3.2 Visual State（共用状态）

```c
typedef struct {
    float stress;       // 0..1.3: bass-driven accumulated distortion
    float entropy;      // 0..1: high-frequency-driven erosion
    float coherence;    // 0..1: midrange-controlled structural order
    float brightness;   // 0..1: loudness, with compression
    float palette_phase;// slow palette drift, independent of direct RGB audio mapping
    Fault faults[14];   // bounded spatial events
    uint32_t seed;
} VisualState;

typedef struct {
    float x, y, direction, span, amplitude;
    float age_seconds, lifetime_seconds;
} Fault;
```

应力更新（离散形式，`dt` 秒）：

```text
stress[t+1] = clamp(stress[t] + dt * (0.47*bass*userStress - 0.065), 0, 1.3)
entropy[t+1] = clamp(entropy[t] + dt * (0.18*high*userErosion - 0.045), 0, 1.0)
onset && cooldown_elapsed -> spawn Fault(x,y,dir,span,amp,life)
fault_age += dt; amplitude *= envelope(age / lifetime)
```

这组系数是视觉原型的默认值，真正硬件环境应重新拟合。注意 browser demo 使用简化 kick/snare 触发；真实音频则提取频谱上升沿。

### 3.3 不同声音特征改变的不是“特效参数”，而是材料规律

| 来源 | 首要作用 | 第二作用 | 时间尺度 |
|---|---|---|---|
| 低频低音 / kick | 累积物质应力 | 改变裂缝伸长速度 | 0.2–2s |
| 中频 / 人声 / 和声 | 改变材料内部相干性 | 调制地形层次 | 0.5–4s |
| 高频 / hat / 噪声 | 增加材质粒度、侵蚀倾向 | 让断裂边缘散射 | 0.1–1s |
| 新 onset 事件 | 诞生有位置和方向的 Fault | 短暂高亮一条界面 | 50–150ms |
| RMS | 控制主体的可见程度 | 压缩后的亮度上限 | 100–400ms |
| 静音 | 断裂回退 + 结构生长 | 降低高亮强调色 | 2–6s |

请注意：手机/麦克风在衣服旁收音无法完美分辨 kick 和 bass；此表的“来源”是视觉意图，实际上根据频带与瞬态概率响应。

---

## 4. 视觉引擎 A — IMAGE / DECAY

### 4.1 输入与预处理

- 浏览器原型：用户上传图片，在本地缩放裁切为方形 360x360；灰阶化、对比度轻调；**不会上传到服务器**。
- 正式硬件：手机端缩到 240x240 RGB565，设备上可选运行较轻的边缘映射；不在 ESP32 上解码原始 8MP JPEG。
- 可选生成静态：亮度图 `Y = .21R + .72G + .07B`，边缘 `E=|∇Y|`，约束损伤位置与主体可辨性。

### 4.2 三个处理层

1. **Fault displacement**：每个 Fault 对邻近的扫描行或区域施加连续的位移；距离 Fault 中心越远衰减越强。事件保存同一位置，不随帧随机跳。
2. **Threshold-constrained sorting**：在特定亮度段（例如 83..208/255）选像素重排区；暗部轮廓应大多保留。浏览器 v1 用分段块源像素重采样模拟较快的错位效果，**还没有实现严格的逐片段亮度排序**；真实 v2 应将其作为独立模块。
3. **Residual feedback**：把上一帧微弱叠加到当前帧，形成信号残留。v1 用 canvas screen blend；嵌入式可采用一张缩小的 8bit 反馈掩码，避免占用完整 framebuffer。

### 4.3 图像质量守则

- 70% 时间中主体应该能辨认，除非用户主动提高 Erosion。
- 每秒最多 2 次显著新断裂；应对音频峰值作冷却。
- 不要整屏横向 glitch，全屏移动次数应是稀有事件。
- 优先出现 1–3 个强结构故障，而不是上百条噪声带。
- 保证在无声情况下 5–8 秒内恢复部分原始结构。

---

## 5. 视觉引擎 B — FIELD / RECONSTRUCTION

### 5.1 背景材料场

Gray–Scott reaction–diffusion 是一个低分辨率双通道场 `U,V`，而不是直接把振荡器画成曲线。建议 80×80 或 96×96，初始条件由确定性的 seed 控制。

```text
∂U/∂t = Du·laplacian(U) - U·V² + feed·(1-U)
∂V/∂t = Dv·laplacian(V) + U·V² - (feed+kill)·V
```

可选参数初值：`Du=.17`, `Dv=.09`, `feed=.029...035`, `kill=.058...064`，每一渲染帧运行 1–5 次模拟。边界条件、数值稳定性与浮点性能需要在目标 MCU 上测量。

### 5.2 显示结构

- 主构图不应直接显示廉价低分辨率花纹。使用材料场影响**一片定向地形/层理切片**的轮廓、截断、粒度。
- 浏览器 v1 当前使用 140 条细密层线 + reaction–diffusion 场 + fault 裂缝 + 稀疏粒子。
- 嵌入式 v2 推荐用 64–96 条主线和少量固定扫描粒子，用 marching squares 提取轮廓作为可选慢速图层。
- 保留 1 个中心主体 + 底部残留区域；不要把所有线平均铺满。

### 5.3 动态系统

- 低频提高层理的弯曲应力，但不能立即重置结构。
- 中频改变流线的横向相位或相干性，保证响应随时间积累。
- 高频只改变小区域的颗粒显著性。
- 新 Fault 生成一条有限长度有方向的破裂带，随生命周期消失。
- Scene seed 应保存在 flash 或根据启动序列生成，以便用户重现喜欢的构图。

---

## 6. 浏览器原型指南（本次交付）

文件：`index.html`、`assets/study_flower.jpg`。

1. 解压后直接双击 `index.html`：默认 `FIELD` + 静音 synthetic demo clock。
2. `IMAGE / DECAY`：切换到自带花卉 study；点 `UPLOAD IMAGE` 上传自己的照片。
3. `LOAD LOCAL AUDIO FILE`：用自己的音乐驱动 FFT；它只读取本地文件，不传输至云端。
4. `MICROPHONE`：浏览器可能要求在 HTTPS/localhost 上运行和授予权限。文件页面或非安全来源可能被拒绝。
5. 调 `Stress / Erosion / Memory / Audio response`；`EXPORT PNG` 保存当前帧，`RESET MATERIAL` 重新初始化。
6. 若电脑浏览器打开页面后图像没显示，建议在文件夹下运行 `python -m http.server 8765` 再访问 `http://localhost:8765`；浏览器麦克风建议在 localhost 环境下验证。

**局限**：v1 画布为 360×360 用于艺术设计，硬件目标为 240×240；手机网页上传到 ESP32、设备端频谱处理、TFT 彩屏渲染都还不是这份原型功能。

---

## 7. ESP32 硬件架构

### 7.1 当前只拥有一个 ESP32：如何选研发路径

**如果现有开发板是 ESP32-S3 且有 PSRAM**：可直接用于完整视觉研究和照片缓存。  
**如果是老 ESP32 DevKit/WROOM、没有 PSRAM**：可先做 I²S 麦克风 + 240x240 线层/故障像素版，必要时使用 16–32 行条带缓冲；不要假设能一次开 2 个完整 RGB565 屏幕帧。  
**如果是 ESP32-C3**：优先做音频特征和低分辨率几何渲染验证，照片渲染性能需大幅简化，推荐后续换 S3。

只凭“ESP32”无法给出可靠的最终 pin map、可用 RAM 和电池续航。不要在原 PCB 上预先焊死未知开发板的布局。

### 7.2 推荐技术栈

| 责任 | 方案 |
|---|---|
| MCU | **目标** ESP32-S3 8MB PSRAM + 足够 Flash（N8R8 等组合；以模块标签为准） |
| 音频 | INMP441 I²S MEMS，板载数字采样；注意使用 3.3V 信号 |
| DSP | Espressif `esp-dsp` FFT / IIR / window，或先用 Arduino FFT 验证 |
| 显示 | 1.3″ ST7789 240×240 SPI IPS 彩屏；取决于你买的具体屏幕模组尺寸与 pinout |
| 绘图 | LovyanGFX SPI DMA + 部分行缓冲 / tile buffer；有 PSRAM 后可更复杂 |
| 数据 | NVS（设置），LittleFS（缩小后的照片） |
| 图像上传 | 按键触发短时 Wi-Fi AP + 本地网页图片处理、发送 RGB565 |
| 电源 | USB 供电验证后，再做保护电池、充电芯片与稳压，外壳避免皮肤接触电池/焊点 |

示例数据流：

```text
INMP441 ---I²S---> ESP32-S3 ---SPI DMA---> ST7789 240x240
                            |
                            +--- USB / OTA configuration
                            +--- Wi-Fi AP (only when configuring)
                            +--- NVS / LittleFS
                            +--- physical button: mode / sleep
LiPo (protected) -> charger + load-sharing / power-path + regulator -> 3.3V
```

### 7.3 PCB 机械架构（待尺寸实测）

- 暂定 **42 × 68 mm** 椭圆角长条裸黑 PCB，1.0–1.2mm 厚、两层、沉金；长边朝下，中央显示屏，顶部电子元件、底部金色微型数据标识。
- 正面展示已验证安全的低压元件、走线和金色装饰；不需要把整个 PCB 金属化。
- 背面 3D 打印**薄保护底盖**隔离电池、锋利焊点和皮肤；顶部吊环应使用受力结构，不能直接让 PCB 电镀孔磨损链条。
- 麦克风开孔避免被衣服完全覆盖；不要让充电 USB 插座长期承受吊坠拉力。
- 完整外形必须在实物屏幕到手后确定（不同 1.3″ TFT breakout PCB 可能远宽于裸面板）。

### 7.4 供电安全

首轮只用 ESP32 开发板 USB 供电；USB 数据、TFT 和麦克风验证之后再接锂电池。最终选**带保护的电池**，按电池数据手册调整充电电流；小容量 200–350mAh 电池不能默认用 1A TP4056 方案。需要过充/过放、合适稳压、短路保护与热评估。皮肤接触侧须完整绝缘；充电时取下吊坠。

---

## 8. MCU 性能与内存预算

| 缓冲 | 字节数（目标） | 备注 |
|---|---:|---|
| 240×240 RGB565 1 完整帧 | 115,200 | 无 PSRAM 可改为条带缓冲 |
| 双帧 RGB565 | 230,400 | 不要在无 PSRAM 的 WROOM 上假定可用 |
| 96×96 U/V / 浮点 2 通道 | 73,728 | 可尝试 8/16-bit 定点节省资源 |
| 96×96 U/V + next 两份 | 147,456 | 四个 float32 矩阵，较大 |
| 1024点 float32 FFT + window | ~8,192+ | 还需中间数组和栈 |
| 单张 240×240 RGB565 照片 | 115,200 | 存 Flash/LittleFS，必要时按行读取 |
| 240×16 RGB565 条带缓冲 | 7,680 | 无 PSRAM 的关键 fallback |

**性能指标是目标，不是实测承诺**：在 240×240 上先实现 12–18fps，无明显画面撕裂，然后再向 20–30fps 优化。Mic FFT 至少 15Hz 更新，渲染循环不阻塞音频 DMA。不要把手机浏览器的 GPU 效果与 MCU 的性能混同。

---

## 9. 建议代码模块和接口

```text
firmware/
  main/
    app_main.c              // init, task setup
    audio_i2s.c             // DMA, mono PCM, clock
    dsp_features.c          // FFT, bands, onset
    visual_state.c          // stress, entropy, faults
    renderer_field.c        // reaction-diffusion, structure generation
    renderer_image.c        // prepared 240x240 photo, faults, feedback
    lcd_st7789.c            // tile drawing / transfer
    storage.c               // NVS, LittleFS
    web_config.c            // AP + JPEG client converter / RGB565 upload
    power.c                 // wake, idle, battery protection hooks
  assets/
    palette.h
    sample.rgb565
  partitions.csv
```

推荐调度：`audio_task` DMA 高优先级 -> `feature_queue` → `visual_task` 30Hz 更新 material state → `render_task` 12–25Hz 条带绘图。访问共享 state 采用双缓冲快照或轻量互斥；不能让 Wi-Fi 配置堵住音频采样。

### 9.1 单元测试场景

1. 只有规律 kick：局部断裂长大，但 8 小节后不会占满整屏；滤波后色彩基本稳定。
2. 只有 hi-hat：颗粒增多，但不会每拍出现整屏撕裂。
3. 连续 pad：主结构逐渐演变，没有闪烁。
4. 无声 10 秒：所有可恢复 Fault 都消失；不会卡死。
5. 突发尖峰：最大瞬态冷却有效，同一秒内不会无节制出现 10 条断裂。
6. 切换模式：视觉状态可选择延续；不出现原始图像意外残留。
7. 上传 240×240 图片：文件尺寸、格式、边界检查正确；拒绝异常大小和格式，flash 不越界。
8. 待机/低电：恢复不丢配置，不在低压状态频繁重启。

---

## 10. 中国采购预算 / BOM

这是**开发原型的采购预算**，不是逐一核对的淘宝实时订单。人民币；假设你已经拥有 ESP32 和 USB 数据线，免费 PCB 资格待审核。

| 部件 | 推荐搜索词 / 选择依据 | 数量 | 目标价（元） |
|---|---|---:|---:|
| 彩色屏幕 | `1.3寸 ST7789 IPS 240x240 SPI TFT 模块`，核对裸屏/转接板尺寸与供电 | 1 | 15–35 |
| 音频麦克风 | `INMP441 I2S 麦克风模块`，3.3V | 1 | 5–15 |
| 控制按键 | `3×4 贴片轻触开关` | 1–2 | 1–4 |
| 开关、排针、小电阻 | 首版杜邦线和基础阻容包 | 1批 | 4–12 |
| 原型供电 | 既有 ESP32 USB 线 | 1 | 0 |
| 3D 外壳测试样件 | PETG/PLA，固定支架，螺丝 | 1 | 5–15 |
| 原创裸 PCB（后期） | 嘉立创 EDA 2–4 层免费沉金券 | 1款×5片 | 0，资格与运费另计 |
| **第一阶段材料目标** | **已有 ESP32、只做 USB 彩屏桌面原型** | | **¥30–81** |
| 带保护 LiPo | `3.7V 250–350mAh 带保护 聚合物电池`，核对尺寸 | 1 | 12–30 |
| 电池充电 / power path | 支持小电流、低压保护、稳压，非直接套用 1A 充电板 | 1套 | 10–30 |
| 开关、插座、JST | 适配实际 PCB | 1批 | 4–12 |
| 3D 背盖和链条 | 受力吊环、皮肤隔离 | 1套 | 8–25 |
| **电池佩戴阶段新增** | | | **¥34–97** |
| **总目标（已有 ESP32）** | **不含跨境运费、工具、PCB 改版、税** | | **¥64–178** |

如现有板无 PSRAM 且性能不足，换 ESP32-S3 N8R8 开发板预算另加约 ¥20–50。美国收货成本可能受拼单转运、运费和税费显著影响。实际制作建议至少另留 ¥40–100 的余量。

---

## 11. 嘉立创免费沉金 PCB 规则与落地

用户提供的 2026 年嘉立创页面及当前官方券中心明确说明：

- 每月可选取两张券，但券的**具体类别和适用条件**需看账号和当月说明。
- 如果上个月没有达到 `PCB实付 ≥20 元` 且已发货条件，**只能领取 EDA 专用券**，不能假定可领通用券。
- 沉金有 **2–4层 EDA 专用券**选项。免费沉金板外露沉金面积不得超过整板面积的 **20%**。
- 领取后 **30 天有效**。开源文件、返单、拆单行为不支持免费打样；不要直接提交现成开源 Gerber，也不要将同一产品恶意拆单。
- 黑色阻焊、非矩形轮廓、1.0/1.2mm 厚度、V-cut、邮费、SMT、工艺和交货地区是否免费：**必须在当次订单页面确认**。免费沉金不意味着自动免费 SMT 和海外运费。
- 若美术图案是裸金金属，按裸露焊盘/图案 **合并实际面积** 统计，不要将镀金线路当作可以无限制雕刻的金箔。

**建议流程**：先原型验证 → 原创嘉立创 EDA 电路图/PCB → 厚度/镀金设计检查 → ERC/DRC → 根据实物部件核对占位和开孔 → 获取优惠券 → 校对订单资格与报价 → 下单。只有当所有制造参数和券被接受，才可认为本次订单“免费”。

注意免费券机制每月可变动；官方入口：https://www.jlc.com/coupons

---

## 12. 分阶段计划与验收标准

| 阶段 | 输入 | 交付 | Gate（通过标准） |
|---|---|---|---|
| P0 视觉方向 | 本次浏览器原型 | 2 个 mode + palettes + PNG | 两模式清晰区分但材料语言一致；静音不死画 |
| P1 美术打磨 | 用户真实音乐 / 自选照片 | 5 套固定 demo 音频及截图对照 | 默认 10 秒内不出现整屏随机噪音；图像主体大多数时间可识别 |
| P2 音频板测 | ESP32 + INMP441 | 串口音频特征 | 不丢采样，onset 稳定，近场环境噪音可调校 |
| P3 彩屏板测 | MCU + ST7789 | FIELD 本地渲染 | 240x240 >=12fps 且无严重阻塞音频 |
| P4 图片模式 | 上传手机网页 + flash | 图片存储和变形 | 240x240 上传可靠，失败时能回滚 |
| P5 佩戴设计 | 电池 + 保护 + 结构 | 原创 PCB + 3D 壳 | 供电/温升/机械/穿戴安全验证完成 |
| P6 生产试样 | 嘉立创 coupon 订单 | 5 片 PCB 样板 | DRC 通过、工艺满足、焊接不返工 |

**性能测量建议**：记录 `ms_fft`, `ms_sim`, `ms_render`, `ms_spi`, FPS, peak free heap, PSRAM free, battery voltage，以及实际的 30 分钟连续运行温升。未经实测不要承诺 30fps 或 6 小时续航。

---

## 13. 参考与来源

- Espressif `esp-dsp`：https://github.com/espressif/esp-dsp
- Espressif I²S：https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/i2s.html
- ESP32-S3 官方规格：https://www.espressif.com/sites/default/files/documentation/esp32-s3_datasheet_en.pdf
- LovyanGFX：https://github.com/lovyan03/LovyanGFX
- ESP-IDF 文件系统与 LittleFS：https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-guides/file-system-considerations.html
- 嘉立创优惠券中心：https://www.jlc.com/coupons
- 艺术参考（视觉方法，而非复刻）：Rosa Menkman、Ryoji Ikeda、Kim Asendorf、Ryoichi Kurokawa、Takeshi Murata。

---

## 14. 未来版本候选（不纳入当前交付）

- 空间传感器 BMA400/LIS3DH：运动与视觉相互作用，和 SEA 装置共享硬件。
- SDR 与电磁感应输入：做更接近 QUANTUM VJ 的电子噪声捕获装置。
- 音乐节拍/小节概率估计：统计 onset 与 BPM，不需要精准识别歌曲拍号。
- 帧回放记录：录制 30 秒 Visual State 参数序列而非 30 秒原始视频；生成可以重现的视觉物件。
- 多样式图片输入：摄影、文字、扫描材料、建筑、织物。对不同内容做主体保护映射。

**最终原则**：不要为了新硬件或更强视觉特效破坏视觉系统的纪律。小小的屏幕需要更少、更清晰、能记住过去的视觉事件。
