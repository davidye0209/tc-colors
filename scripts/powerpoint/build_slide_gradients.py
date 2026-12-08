#!/usr/bin/env python3
"""Generate 16:9 dithered slide gradient PNGs and an HTML style guide from colorbook colors."""

from pathlib import Path
import numpy as np
from PIL import Image

W, H = 2000, 1125
OUT_DIR = Path("powerpoint")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def hex_to_lin(hex_str: str) -> np.ndarray:
    h = hex_str.lstrip("#")
    srgb = np.array([int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float64)
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def lin_to_srgb_u8(lin: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    lin = np.clip(lin, 0.0, 1.0)
    srgb = np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * (lin ** (1.0 / 2.4)) - 0.055)
    # Triangular-PDF dither (~1 LSB) eliminates 8-bit radial banding
    dither = (rng.random(srgb.shape) + rng.random(srgb.shape) - 1.0) / 255.0
    return np.clip(np.round((srgb + dither) * 255.0), 0, 255).astype(np.uint8)


def radial_weight(xx: np.ndarray, yy: np.ndarray, cx: float, cy: float, rx: float, ry: float, power: float = 1.8) -> np.ndarray:
    d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    t = np.clip(1.0 - d, 0.0, 1.0)
    # Smoothstep + power curve for soft, natural light falloff
    s = t * t * (3.0 - 2.0 * t)
    return s ** power


def render_slide(base_hex: str, tr_hex: str, br_hex: str, out_path: Path, seed: int = 42) -> None:
    rng = np.random.default_rng(seed)
    x = np.linspace(0.0, 1.0, W, dtype=np.float64)[None, :]
    y = np.linspace(0.0, 1.0, H, dtype=np.float64)[:, None]

    w_tr = radial_weight(x, y, cx=0.97, cy=0.10, rx=0.52, ry=0.62, power=1.25)
    w_br = radial_weight(x, y, cx=0.82, cy=0.83, rx=0.72, ry=0.85, power=1.15)

    c_base = hex_to_lin(base_hex)
    c_tr = hex_to_lin(tr_hex)
    c_br = hex_to_lin(br_hex)

    # Layer top-right glow over base, then bottom-right glow over that
    canvas = np.broadcast_to(c_base, (H, W, 3)).copy()
    canvas = canvas * (1.0 - w_tr[..., None]) + c_tr * w_tr[..., None]
    canvas = canvas * (1.0 - w_br[..., None]) + c_br * w_br[..., None]

    img = Image.fromarray(lin_to_srgb_u8(canvas, rng), mode="RGB")
    img.save(out_path, format="PNG", optimize=True)
    print(f"wrote {out_path} ({W}x{H})")


render_slide("#422256", "#4A4B9D", "#6450A1", OUT_DIR / "slide-bg-dark.png", seed=101)
render_slide("#EAEEF1", "#D4E5EF", "#DCC7E1", OUT_DIR / "slide-bg-light.png", seed=202)

HTML = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>中日传统色 · 幻灯片渐变与配色方案</title>
<style>
  :root {
    /* Dark Theme (凝夜紫) */
    --dark-base: #422256;       /* 凝夜紫 */
    --dark-glow-tr: #4A4B9D;    /* 延维 */
    --dark-glow-br: #6450A1;    /* 桔梗色 (和田) */
    --dark-text: #FFFFFF;       /* 白色 (和田) */
    --dark-muted: #D4E5EF;      /* 月白 */
    --dark-accent: #AED0EE;     /* 碧落 */
    --dark-surface: rgba(74, 75, 157, 0.24);
    --dark-border: rgba(212, 229, 239, 0.20);

    /* Light Theme (浅云月白) */
    --light-base: #EAEEF1;      /* 浅云 */
    --light-glow-tr: #D4E5EF;   /* 月白 */
    --light-glow-br: #DCC7E1;   /* 昌荣 */
    --light-text: #1E2732;      /* 瑾瑜 */
    --light-muted: #6A5B6D;     /* 鸦雏 */
    --light-accent: #4A4B9D;    /* 延维 */
    --light-surface: rgba(255, 255, 255, 0.68);
    --light-border: rgba(220, 199, 225, 0.60);
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 32px 60px;
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", system-ui, sans-serif;
    background: #F5F2EA;
    color: #1E2732;
    line-height: 1.5;
  }
  h1 { font-size: 20px; margin: 0 0 6px; }
  .subtitle { color: #6A5B6D; font-size: 13px; margin: 0 0 24px; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(520px, 1fr));
    gap: 28px;
  }
  .section-card {
    background: #FFFFFF;
    border: 1px solid rgba(30, 39, 50, 0.10);
    border-radius: 14px;
    padding: 20px;
    box-shadow: 0 4px 18px rgba(30, 39, 50, 0.05);
  }
  .section-card h2 { font-size: 16px; margin: 0 0 12px; display: flex; align-items: center; justify-content: space-between; }
  .tag { font-size: 11px; font-weight: 500; padding: 2px 8px; border-radius: 999px; background: #EAEEF1; color: #1E2732; }

  /* 16:9 Live Slide Preview */
  .slide {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    border-radius: 10px;
    overflow: hidden;
    padding: 7% 7.5%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 0 8px 28px rgba(18, 38, 79, 0.14);
  }
  .slide-dark {
    background:
      radial-gradient(72% 85% at 82% 83%, #6450A1 0%, rgba(100, 80, 161, 0.58) 40%, rgba(100, 80, 161, 0) 86%),
      radial-gradient(52% 62% at 97% 10%, #4A4B9D 0%, rgba(74, 75, 157, 0.52) 42%, rgba(74, 75, 157, 0) 82%),
      #422256;
    color: var(--dark-text);
  }
  .slide-light {
    background:
      radial-gradient(72% 85% at 82% 83%, #DCC7E1 0%, rgba(220, 199, 225, 0.62) 42%, rgba(220, 199, 225, 0) 88%),
      radial-gradient(52% 62% at 97% 10%, #D4E5EF 0%, rgba(212, 229, 239, 0.56) 42%, rgba(212, 229, 239, 0) 82%),
      #EAEEF1;
    color: var(--light-text);
    border: 1px solid rgba(30, 39, 50, 0.08);
  }

  .slide-eyebrow {
    display: inline-block;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 4px 10px;
    border-radius: 999px;
    font-weight: 600;
    width: fit-content;
  }
  .slide-dark .slide-eyebrow {
    background: rgba(174, 208, 238, 0.16);
    color: var(--dark-accent);
    border: 1px solid rgba(174, 208, 238, 0.28);
  }
  .slide-light .slide-eyebrow {
    background: rgba(74, 75, 157, 0.10);
    color: var(--light-accent);
    border: 1px solid rgba(74, 75, 157, 0.22);
  }

  .slide h3 {
    font-size: clamp(18px, 2.4vw, 26px);
    margin: 10px 0 6px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .slide p.lead {
    margin: 0;
    font-size: clamp(12px, 1.3vw, 14px);
    max-width: 72%;
  }
  .slide-dark p.lead { color: var(--dark-muted); }
  .slide-light p.lead { color: var(--light-muted); }

  .slide-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-top: 14px;
  }
  .mini-card {
    padding: 12px 14px;
    border-radius: 8px;
    backdrop-filter: blur(8px);
  }
  .slide-dark .mini-card {
    background: var(--dark-surface);
    border: 1px solid var(--dark-border);
  }
  .slide-light .mini-card {
    background: var(--light-surface);
    border: 1px solid var(--light-border);
  }
  .mini-card b { display: block; font-size: 12px; margin-bottom: 3px; }
  .mini-card span { font-size: 11px; opacity: 0.82; display: block; }

  .slide-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
  }
  .slide-dark .slide-footer { color: rgba(212, 229, 239, 0.72); }
  .slide-light .slide-footer { color: var(--light-muted); }

  /* Swatch Table */
  .swatches {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 14px 0 10px;
  }
  .sw {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 9px;
    border-radius: 8px;
    background: #F9F8F5;
    border: 1px solid rgba(30, 39, 50, 0.08);
    font-size: 11px;
  }
  .sw-chip {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    flex-shrink: 0;
    border: 1px solid rgba(0, 0, 0, 0.10);
  }
  .sw strong { display: block; font-size: 12px; }
  .sw small { color: #6A5B6D; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 10px; }

  pre {
    margin: 10px 0 0;
    padding: 12px;
    border-radius: 8px;
    background: #1E2732;
    color: #EAEEF1;
    font-size: 11px;
    line-height: 1.45;
    overflow-x: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
</style>
</head>
<body>
  <h1>中日传统色 · 幻灯片渐变与配色方案</h1>
  <p class="subtitle">基于原图色彩位置（OKLab 最邻近匹配）重构的双层径向渐变与文本/卡片样式；配套 2000×1125 无色带 PNG：<code>slide-bg-dark.png</code>、<code>slide-bg-light.png</code></p>

  <div class="grid">
    <!-- DARK -->
    <div class="section-card">
      <h2>暗色主题 · 凝夜紫 × 延维 × 桔梗 <span class="tag">Dark Slide</span></h2>
      <div class="slide slide-dark">
        <div>
          <span class="slide-eyebrow">传统色系 · 暗色母版</span>
          <h3>以凝夜紫为底，借延维与桔梗起光</h3>
          <p class="lead">左侧沉稳守静，右上以延维微亮过渡，底部自中下延展至右下桔梗紫辉；文字采用白色与月白，对比度均达 WCAG AA/AAA。</p>
        </div>
        <div class="slide-cards">
          <div class="mini-card"><b>主底色 · 凝夜紫</b><span>#422256 (ΔE 0.053)</span></div>
          <div class="mini-card"><b>右上光 · 延维</b><span>#4A4B9D (ΔE 0.017)</span></div>
          <div class="mini-card"><b>右下光 · 桔梗色</b><span>#6450A1 (ΔE 0.052)</span></div>
        </div>
        <div class="slide-footer">
          <span>中日传统色 · 配色事典</span>
          <span>3</span>
        </div>
      </div>

      <div class="swatches">
        <div class="sw"><span class="sw-chip" style="background:#422256"></span><div><strong>凝夜紫 · 底色</strong><small>#422256 · 中国传统色</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#4A4B9D"></span><div><strong>延维 · 右上光</strong><small>#4A4B9D · 中国传统色</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#6450A1"></span><div><strong>桔梗色 · 底部辉光</strong><small>#6450A1 · 和田三造</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#FFFFFF"></span><div><strong>白色 · 主文字</strong><small>#FFFFFF · 对比度 ≥ 6.5:1</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#D4E5EF"></span><div><strong>月白 · 次文字</strong><small>#D4E5EF · 对比度 ≥ 5.0:1</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#AED0EE"></span><div><strong>碧落 · 点缀色</strong><small>#AED0EE · 标签/高亮</small></div></div>
      </div>

      <pre>/* CSS 暗色渐变背景 */
background:
  radial-gradient(72% 85% at 82% 83%, #6450A1 0%, rgba(100,80,161,.58) 40%, transparent 86%),
  radial-gradient(52% 62% at 97% 10%, #4A4B9D 0%, rgba(74,75,157,.52)  42%, transparent 82%),
  #422256;</pre>
    </div>

    <!-- LIGHT -->
    <div class="section-card">
      <h2>浅色主题 · 浅云 × 月白 × 昌荣 <span class="tag">Light Slide</span></h2>
      <div class="slide slide-light">
        <div>
          <span class="slide-eyebrow">传统色系 · 浅色母版</span>
          <h3>浅云素底，月白微蓝与昌荣淡紫相映</h3>
          <p class="lead">保留原浅色版式的通透呼吸感，以瑾瑜为正文主墨色、鸦雏为次级说明与页码，兼顾阅读舒适度与品牌紫色调。</p>
        </div>
        <div class="slide-cards">
          <div class="mini-card"><b>主底色 · 浅云</b><span>#EAEEF1 (ΔE 0.022)</span></div>
          <div class="mini-card"><b>右上光 · 月白</b><span>#D4E5EF (ΔE 0.026)</span></div>
          <div class="mini-card"><b>右下光 · 昌荣</b><span>#DCC7E1 (ΔE 0.036)</span></div>
        </div>
        <div class="slide-footer">
          <span>中日传统色 · 配色事典</span>
          <span>3</span>
        </div>
      </div>

      <div class="swatches">
        <div class="sw"><span class="sw-chip" style="background:#EAEEF1"></span><div><strong>浅云 · 底色</strong><small>#EAEEF1 · 中国传统色</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#D4E5EF"></span><div><strong>月白 · 右上光</strong><small>#D4E5EF · 中国传统色</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#DCC7E1"></span><div><strong>昌荣 · 右下光</strong><small>#DCC7E1 · 中国传统色</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#1E2732"></span><div><strong>瑾瑜 · 主文字</strong><small>#1E2732 · 对比度 ≥ 9.5:1</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#6A5B6D"></span><div><strong>鸦雏 · 次文字</strong><small>#6A5B6D · 主题品牌紫</small></div></div>
        <div class="sw"><span class="sw-chip" style="background:#4A4B9D"></span><div><strong>延维 · 点缀色</strong><small>#4A4B9D · 对比度 6.5:1</small></div></div>
      </div>

      <pre>/* CSS 浅色渐变背景 */
background:
  radial-gradient(72% 85% at 82% 83%, #DCC7E1 0%, rgba(220,199,225,.62) 42%, transparent 88%),
  radial-gradient(52% 62% at 97% 10%, #D4E5EF 0%, rgba(212,229,239,.56) 42%, transparent 82%),
  #EAEEF1;</pre>
    </div>
  </div>
</body>
</html>
"""

(OUT_DIR / "slide-gradients.html").write_text(HTML, encoding="utf-8")
print(f"wrote {OUT_DIR / 'slide-gradients.html'}")
