# Usage (from scripts/viz_book): Rscript viz_book.R -> ../../mockups/viz_book.pdf
# Reference viz book: PALETTE_SERIES (strong) vs PALETTE_SOFT (soft). Page 1 color strips, then
# bar, column, bubble, line, volcano; strong left, soft right. Synthetic data, fixed seed.
suppressPackageStartupMessages({
  library(ggplot2)
  library(patchwork)
  library(ggrepel)
})
source(file.path(Sys.getenv("HOME"), ".claude/skills/r-plot-style/scripts/theme.R"))

out <- "../../mockups/viz_book.pdf"
dir.create(dirname(out), showWarnings = FALSE, recursive = TRUE)

# ---- palettes (5 series + control + ink, so both sets compare like for like) ----
PAL <- list(
  Strong = list(
    label = "Strong | PALETTE_SERIES", series = PALETTE_SERIES[1:5],
    ctrl = COLOR_REFERENCE, ink = COLOR_BASE, down = PALETTE_SERIES[1], up = PALETTE_SERIES[2]
  ),
  Soft = list(
    label = "Soft | PALETTE_SOFT", series = PALETTE_SOFT[1:5],
    ctrl = PALETTE_SOFT[6], ink = PALETTE_SOFT[7], down = PALETTE_SOFT[1], up = PALETTE_SOFT[4]
  )
)
GROUPS <- c("Control", "Drug A", "Drug B", "Drug C", "Drug D", "Drug E")
named <- function(p) setNames(c(p$ctrl, p$series), GROUPS)

# ---- page 1: color strips ----
strip_df <- function(cols, roles) data.frame(x = seq_along(cols), col = cols, role = roles, stringsAsFactors = FALSE)
txt_col <- function(h) ifelse(colSums(col2rgb(h) * c(0.299, 0.587, 0.114)) > 150, "black", "white")
strip_plot <- function(df, title) {
  df$tc <- txt_col(df$col)
  ggplot(df, aes(x, 1, fill = col)) +
    geom_tile(width = 0.96, height = 0.96) +
    geom_text(aes(label = role, color = tc), vjust = -0.5, size = 3.3) +
    geom_text(aes(label = col, color = tc), vjust = 1.6, size = 3.0) +
    scale_fill_identity() + scale_color_identity() +
    labs(title = title) +
    theme_void(base_family = "Helvetica") +
    theme(plot.title = element_text(face = "bold", size = 11, margin = margin(b = 4)), plot.margin = margin(4, 8, 4, 8))
}
s_strong <- strip_df(
  c(COLOR_REFERENCE, PALETTE_SERIES[1:5], COLOR_BASE, PALETTE_SERIES[6:9]),
  c("Control", paste("S", 1:5), "Base", paste("S", 6:9))
)
s_soft <- strip_df(PALETTE_SOFT, c("S1 Blue", "S2 Green", "S3 Sand", "S4 Rose", "S5 Plum", "S6 Grey (ctrl)", "S7 Ink"))
page1 <- strip_plot(s_strong, "Strong | PALETTE_SERIES (+ COLOR_REFERENCE, COLOR_BASE). Charts below use Control + S1-S5.") /
  strip_plot(s_soft, "Soft | PALETTE_SOFT. Charts below use S6 as Control, S1-S5 as series, S7 for outlines.") /
  plot_spacer() +
  plot_layout(heights = c(1, 1, 1.4)) +
  plot_annotation(title = "Palette strips", theme = theme(plot.title = element_text(face = "bold", size = 14)))

# ---- data ----
set.seed(11)
d_bar <- data.frame(group = factor(GROUPS, levels = rev(GROUPS)), value = c(1.0, 2.9, 2.3, 1.7, 3.6, 1.3))
d_col <- expand.grid(group = factor(GROUPS[1:5], levels = GROUPS), time = c("0 h", "24 h", "48 h"))
d_col$value <- c(1, 1.8, 1.4, 1.1, 2.1, 1, 2.6, 1.9, 1.5, 2.9, 1, 3.3, 2.3, 1.7, 3.8)
d_bub <- data.frame(
  group = factor(rep(GROUPS[1:5], each = 7), levels = GROUPS),
  x = rnorm(35, rep(c(0, 1.2, 2.2, 0.6, 1.6), each = 7), 0.5),
  y = rnorm(35, rep(c(2, 4, 3, 5, 3.6), each = 7), 0.7),
  n = sample(10:80, 35, replace = TRUE)
)
d_line <- expand.grid(rep = 1:4, time = c(0, 6, 12, 24, 48), group = factor(GROUPS[1:5], levels = GROUPS))
slope <- c(Control = 0.01, "Drug A" = 0.06, "Drug B" = 0.045, "Drug C" = 0.03, "Drug D" = 0.075)
d_line$value <- 1 + slope[as.character(d_line$group)] * d_line$time + rnorm(nrow(d_line), 0, 0.12)
n <- 3000
d_vol <- data.frame(gene = paste0("G", seq_len(n)), log2FC = rnorm(n, 0, 0.9))
d_vol$p <- 10^-(abs(d_vol$log2FC) * runif(n, 0.8, 4.5) + rexp(n, 3))
d_vol$grp <- ifelse(d_vol$p < 0.05 & d_vol$log2FC >= 1, "Up", ifelse(d_vol$p < 0.05 & d_vol$log2FC <= -1, "Down", "NS"))
d_vol$grp <- factor(d_vol$grp, levels = c("NS", "Down", "Up"))
d_vol$mlog <- -log10(d_vol$p)
hl <- do.call(rbind, lapply(c("Down", "Up"), function(g) head(d_vol[d_vol$grp == g, ][order(-d_vol[d_vol$grp == g, ]$mlog), ], 4)))
hl$gene <- c("GENE1", "GENE2", "GENE3", "GENE4", "GENE5", "GENE6", "GENE7", "GENE8")

# ---- charts ----
ttl <- function(p, lab) p + labs(title = lab) + theme(plot.title = element_text(face = "bold", size = 11, hjust = 0), plot.margin = margin(8, 12, 8, 12))

c_bar <- function(p) {
  ggplot(d_bar, aes(value, group, fill = group)) +
    geom_col(width = 0.7) +
    scale_fill_manual(values = named(p)) +
    scale_x_continuous(expand = expansion(mult = c(0, 0.05))) +
    theme_dy() + theme(legend.position = "none") +
    labs(x = "Response (A.U.)", y = NULL)
}
c_col <- function(p) {
  ggplot(d_col, aes(time, value, fill = group)) +
    geom_col(position = position_dodge(width = 0.8), width = 0.72) +
    scale_fill_manual(values = named(p)) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.05))) +
    guides(fill = guide_pure_circles(nrow = 2)) +
    theme_dy() + labs(x = "Timepoint", y = "Response (A.U.)")
}
c_bub <- function(p) {
  ggplot(d_bub, aes(x, y, color = group, size = n)) +
    geom_point(alpha = 0.85) +
    scale_color_manual(values = named(p)) +
    scale_size_area(max_size = 9, breaks = c(20, 50, 80)) +
    guides(color = guide_pure_circles(nrow = 2), size = guide_legend(nrow = 1, order = 2)) +
    theme_dy() + labs(x = "Enrichment", y = "Score", size = "n") + theme(legend.title = element_text(size = rel(0.9)))
}
c_line <- function(p) {
  ggplot(d_line, aes(time, value, color = group, group = group)) +
    stat_line_sd(linewidth = 0.9, point_size = 3.2) +
    scale_color_manual(values = named(p)) +
    guides(color = guide_pure_circles(nrow = 2)) +
    theme_dy() + labs(x = "Timepoint (Hours)", y = expression(Log[2]~"Normalized Response"))
}
c_vol <- function(p) {
  cols <- c(NS = p$ctrl, Down = p$down, Up = p$up)
  ggplot(d_vol, aes(log2FC, mlog, color = grp)) +
    geom_point(aes(size = grp, alpha = grp)) +
    geom_vline(xintercept = c(-1, 1), linetype = "dashed", color = p$ctrl, linewidth = 0.5, lineend = "round") +
    geom_hline(yintercept = -log10(0.05), linetype = "dashed", color = p$ctrl, linewidth = 0.5, lineend = "round") +
    geom_point(data = hl, aes(fill = grp), shape = 21, color = p$ink, stroke = 0.9, size = 4.2, show.legend = FALSE) +
    scale_fill_manual(values = cols) +
    geom_text_repel(data = hl, aes(label = gene), color = p$ink, size = 3.2, show.legend = FALSE, seed = 1, max.overlaps = Inf) +
    scale_color_manual(values = cols) +
    scale_size_manual(values = c(NS = 1.5, Down = 3.2, Up = 3.2)) +
    scale_alpha_manual(values = c(NS = 0.35, Down = 0.9, Up = 0.9)) +
    guides(color = guide_pure_circles(size = 3.5), size = "none", alpha = "none") +
    theme_volcano() +
    labs(x = expression(Log[2]~"Fold Change"), y = expression(-Log[10]~italic(P)~"value"), color = NULL)
}

page <- function(fn, title) {
  (ttl(fn(PAL$Strong), PAL$Strong$label) | ttl(fn(PAL$Soft), PAL$Soft$label)) +
    plot_annotation(title = title, theme = theme(plot.title = element_text(face = "bold", size = 14)))
}

pages <- list(
  page1,
  page(c_bar, "Bar chart (horizontal)"),
  page(c_col, "Column chart (grouped)"),
  page(c_bub, "Bubble chart"),
  page(c_line, "Line chart (mean ± SD)"),
  page(c_vol, "Volcano with highlighted dots (ink ring)")
)

pdf(out, width = 11.7, height = 5.9, onefile = TRUE, bg = "white")
for (pg in pages) print(pg)
invisible(dev.off())
cat("wrote", out, "\n")
