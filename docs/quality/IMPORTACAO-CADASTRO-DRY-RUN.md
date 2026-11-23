# Exemplo de conferência do cadastro

Saída do comando no PostgreSQL descartável do slot 6 com dados fictícios.

## Planilhas conferidas

```text
Destino — host 127.0.0.1:55446 | banco fechou_e2e | esquema public | salão Salão Exemplo (dados fictícios) (exemplo-cadastro-l3)
Conferência das planilhas — 3 linha(s) aceita(s), 0 com erro(s)

Linhas aceitas na conferência individual
Régua · linha 2 · Padrão · novo · salão 30% / produto 19,75% / execução 50,25%
Serviço · linha 2 · Corte feminino · novo · R$ 90,25 · 45 min · ativo · régua Padrão · equipe da planilha Bruna Exemplo · arquivos de foto corte-feminino.jpg (autorização na planilha: sim)
Profissional · linha 2 · Bruna Exemplo · novo · comissionada · serviços Corte feminino

Erros por linha
Nenhum.

Somente conferência. Nenhuma gravação.
```

## Planilhas com erros

```text
Destino — host 127.0.0.1:55446 | banco fechou_e2e | esquema public | salão Salão Exemplo (dados fictícios) (exemplo-cadastro-l3)
Conferência das planilhas — 2 linha(s) aceita(s), 4 com erro(s)

Linhas aceitas na conferência individual
Régua · linha 2 · Padrão · novo · salão 30% / produto 19,75% / execução 50,25%
Serviço · linha 2 · Corte feminino · novo · R$ 90,25 · 45 min · ativo · régua Padrão · equipe da planilha Bruna Exemplo · arquivos de foto corte-feminino.jpg (autorização na planilha: sim)

Erros por linha
Régua · linha 3 · Coloração · Os percentuais da régua devem somar 100%.
Serviço · linha 3 · Escova · Serviço sem régua. Informe o nome da régua.
Profissional · linha 2 · Bruna Exemplo · Apelido de link repetido na planilha. Confira também a linha 3.
Profissional · linha 3 · Camila Exemplo · domingo: informe o horário ou folga.
Profissional · linha 3 · Camila Exemplo · terça: escala fora do horário do salão.
Profissional · linha 3 · Camila Exemplo · Apelido de link repetido na planilha. Confira também a linha 2.
Lote bloqueado. Corrija os erros e confira novamente.
```
