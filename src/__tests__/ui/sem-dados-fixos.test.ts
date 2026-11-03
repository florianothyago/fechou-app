import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Orquestrador, 2026-11-03: telas não podem trocar dado real por dado fixo do lab
// (nem desviar o caminho em teste), senão a captura engana a comparação lab × app.
const ROOTS = ["src/features", "src/components"].map((p) => join(process.cwd(), p));

const fontes = (dir: string): string[] =>
  readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return nome === "__tests__" ? [] : fontes(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome) ? [caminho] : [];
  });

// Nomes de pessoas usados nas capturas do lab. Código de tela não deve conter nome de pessoa.
const NOMES_DO_LAB =
  /['"`>][^'"`<]*\b(Rose|Bruna|Camila|Sofia Andrade|Fernanda Lima|Luana Ribeiro|Carla Mendes|Débora Souza|Helena Vaz|Ana Ribeiro|Gabi Fontes|Elisa Torres)\b/;

const REGRAS: [string, RegExp][] = [
  ["desvio por ambiente de teste", /\bisTest\b|process\.env\.VITEST|NODE_ENV\s*===?\s*['"]test['"]/],
  ["constante de dados do lab", /\b[A-Z][A-Z0-9_]*_LAB\b|\bLAB_[A-Z0-9_]+\b/],
  ["data fixa do lab", /['"]2026-10-2[0-9]['"]|['"]Qua, 28 out['"]/],
  ["nome de pessoa do lab", NOMES_DO_LAB],
  // Valor em reais escrito no código da tela (o valor vem do servidor e passa por formatBRL/Money).
  ["valor em reais fixo", /R\$\s?\d/],
  // Botão que só avisa "faria tal coisa" em vez de agir.
  ["ação de mentira (toast.info)", /toast\.info\(/],
];

// Ilustração de percentuais da régua e opções fixas de gorjeta (não são valores de atendimento).
const EXCECOES = [/Num serviço de R\$ \d+/, /label: 'R\$ \d+'/];

describe("telas sem dados fixos do lab", () => {
  const achados: string[] = [];
  for (const arquivo of ROOTS.flatMap(fontes)) {
    readFileSync(arquivo, "utf8").split("\n").forEach((linha, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(linha) || /placeholder=/.test(linha)) return;
      if (EXCECOES.some((re) => re.test(linha))) return;
      for (const [regra, re] of REGRAS) {
        if (re.test(linha)) achados.push(`${relative(process.cwd(), arquivo)}:${i + 1} — ${regra}`);
      }
    });
  }

  it("nenhuma tela usa dado fixo do lab no lugar do dado do servidor", () => {
    expect(achados).toEqual([]);
  });
});
