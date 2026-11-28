import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// M1.UI-TOKENS: garante que a base visual v3 (lab) está em globals.css.
const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

const block = (header: RegExp): string => {
  const match = header.exec(css);
  if (!match) throw new Error(`bloco não encontrado: ${header}`);
  let depth = 0;
  for (let i = css.indexOf("{", match.index); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(match.index, i + 1);
  }
  throw new Error(`bloco sem fechamento: ${header}`);
};

const root = block(/^:root\s*\{/m);
const themeInline = block(/^@theme inline\s*\{/m);
const themeStatic = block(/^@theme static\s*\{/m);

const decl = (scope: string, name: string): string | undefined =>
  new RegExp(`${name.replace(/-/g, "\\-")}\\s*:\\s*([^;]+);`).exec(scope)?.[1].trim();

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const COLORS: Record<string, string> = {
  ink: "#1A1C23",
  "ink-2": "#4A4D57",
  "ink-3": "#6B6E78",
  purple: "#907AD6",
  "purple-d": "#7A62C7",
  "purple-50": "#F3F0FC",
  "purple-100": "#E7E1F8",
  coral: "#F28482",
  "coral-d": "#E5605E",
  "coral-50": "#FEF1F0",
  green: "#2E9E6A",
  "green-50": "#EAF7F0",
  amber: "#C9831A",
  "amber-50": "#FFF6E6",
  red: "#D64545",
  "red-50": "#FDEEEE",
};

describe("tokens v3 em globals.css", () => {
  it.each(Object.entries(COLORS))("cor %s = %s e vira utility de cor", (name, hex) => {
    expect(decl(root, `--${name}`)?.toUpperCase()).toBe(hex);
    expect(decl(themeInline, `--color-${name}`)).toBe(`var(--${name})`);
  });

  it("hairline existe como cor", () => {
    expect(decl(root, "--hair")).toBe("rgba(60, 60, 67, 0.13)");
    expect(decl(themeInline, "--color-hair")).toBe("var(--hair)");
  });

  it("cores de gráfico: série 1 roxa, série 2 coral e escala sequencial roxa de 7 passos", () => {
    expect(decl(root, "--chart-1")?.toUpperCase()).toBe("#7A62C7");
    expect(decl(root, "--chart-2")?.toUpperCase()).toBe("#E5605E");
    const seq = [1, 2, 3, 4, 5, 6, 7].map((i) => decl(root, `--chart-seq-${i}`));
    expect(seq.every((c) => c && /^#[0-9A-F]{6}$/i.test(c))).toBe(true);
    const lum = seq.map((c) => luminance(c as string));
    expect([...lum].sort((a, b) => b - a)).toEqual(lum); // do claro ao escuro
    for (let i = 1; i <= 7; i++) {
      expect(decl(themeInline, `--color-chart-seq-${i}`)).toBe(`var(--chart-seq-${i})`);
    }
  });

  it("raios, sombras e curvas do lab", () => {
    const radii = { chip: "12px", card: "18px", panel: "24px", tile: "26px", hero: "32px" };
    for (const [k, v] of Object.entries(radii)) expect(decl(themeStatic, `--radius-${k}`)).toBe(v);
    for (const k of ["soft", "lift", "float", "glass"]) {
      expect(decl(themeStatic, `--shadow-${k}`)).toBeTruthy();
    }
    for (const k of ["standard", "sheet", "pop"]) {
      expect(decl(themeStatic, `--ease-${k}`)).toMatch(/^cubic-bezier\(/);
    }
  });

  it("papéis shadcn continuam existindo e seguem o v3", () => {
    expect(decl(root, "--primary")?.toUpperCase()).toBe("#907AD6");
    for (const k of [
      "background", "foreground", "card", "popover", "primary", "secondary", "muted",
      "muted-foreground", "accent", "destructive", "border", "input", "ring", "sidebar",
    ]) {
      expect(decl(root, `--${k}`), `--${k} em :root`).toBeTruthy();
      expect(decl(themeInline, `--color-${k}`), `--color-${k} em @theme`).toBe(`var(--${k})`);
    }
    for (const k of ["sm", "md", "lg", "xl"]) {
      expect(decl(themeInline, `--radius-${k}`), `--radius-${k}`).toBeTruthy();
    }
  });

  // Thyago reabriu em 2026-11-21 a decisão de 30/10: texto secundário passa a AA (o lab usava #8A8D96, 3,15:1).
  it("texto secundário (muted-foreground) é igual ao --ink-3 e passa AA (≥ 4,5:1) no fundo, cartão e muted", () => {
    const fg = decl(root, "--muted-foreground") as string;
    expect(fg).toBe(decl(root, "--ink-3"));
    for (const bg of ["#FAF9F6", "#FFFFFF", decl(root, "--tile-2") as string]) {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // Thyago, 2026-11-22: cor de estado usada como texto tem tom próprio que passa AA; fundos e botões seguem com a cor do lab.
  it("tons de texto das cores de estado passam AA (≥ 4,5:1) no fundo, cartão, tile-2 e no próprio -50", () => {
    for (const [ink, tint] of [["green-ink", "green-50"], ["amber-ink", "amber-50"], ["red-ink", "red-50"], ["coral-ink", "coral-50"], ["purple-ink", "purple-50"]]) {
      const fg = decl(root, `--${ink}`) as string;
      expect(decl(themeInline, `--color-${ink}`), `--color-${ink} em @theme`).toBe(`var(--${ink})`);
      for (const bg of ["#FAF9F6", "#FFFFFF", decl(root, "--tile-2") as string, decl(root, `--${tint}`) as string]) {
        expect(contrast(fg, bg), `${ink} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("botões e destaque usam as cores do lab", () => {
    expect(decl(root, "--action")).toBe("#907AD6");
    expect(decl(root, "--action-coral")).toBe("#F28482");
  });
});

describe("fonte", () => {
  it("--font-sans aponta para Poppins (variável do layout), não para Geist", () => {
    const sans = decl(themeInline, "--font-sans");
    expect(sans).toMatch(/^var\(--font-poppins\)/);
    expect(css).not.toMatch(/--font-geist/);
    const layout = readFileSync(resolve(process.cwd(), "src/app/app-document.tsx"), "utf8");
    expect(layout).toMatch(/variable:\s*"--font-poppins"/);
  });
});

describe("vidro", () => {
  const glass = block(/^@utility glass\s*\{/m);
  const strong = block(/^@utility glass-strong\s*\{/m);

  it("@utility glass tem material, desfoque, borda de luz e brilho", () => {
    expect(glass).toMatch(/backdrop-filter:\s*var\(--glass-blur, var\(--mat-blur\)\)/);
    expect(glass).toMatch(/&::before/);
    expect(glass).toMatch(/&::after/);
    expect(decl(root, "--mat-blur")).toBe("saturate(180%) blur(28px)");
    expect(decl(root, "--mat")).toBe("rgba(255, 255, 255, 0.6)");
  });

  it("glass tem fallback sem backdrop-filter e com prefers-reduced-transparency", () => {
    expect(glass).toMatch(/@supports not \(\(backdrop-filter: blur\(1px\)\)/);
    expect(glass).toMatch(/@media \(prefers-reduced-transparency: reduce\)/);
  });

  it("@utility glass-strong usa material espesso sobre a mesma base", () => {
    expect(strong).toMatch(/--glass-bg:\s*var\(--mat-strong\)/);
    expect(strong).toMatch(/--glass-blur:\s*var\(--mat-blur-strong\)/);
    expect(strong).toMatch(/@apply glass;/);
    expect(decl(root, "--mat-blur-strong")).toBe("saturate(180%) blur(30px)");
  });
});

describe("movimento", () => {
  it("respeita prefers-reduced-motion globalmente", () => {
    expect(block(/^@media \(prefers-reduced-motion: reduce\)\s*\{/m)).toMatch(/animation-duration:\s*0\.01ms/);
  });
});
