# Cofre

Banco digital de demonstração feito com TanStack. Os dados são fictícios e ficam
guardados no navegador (localStorage); nenhum dinheiro real é movimentado.

## O que tem

- **Início**: saldo total em formato de cédula, contas, últimas movimentações e
  limite de Pix do dia. O saldo pode ser ocultado.
- **Extrato**: tabela com busca, filtro por conta e por entradas/saídas,
  ordenação e paginação. Os filtros ficam no URL.
- **Pix**: formulário com validação, busca do destinatário pela chave, revisão
  antes de enviar e comprovante.

Regras do Pix: a chave precisa ser um CPF válido, e-mail, celular com DDD ou
chave aleatória; o valor não pode passar do saldo da conta nem do limite diário
de R$ 5.000,00 (somando todas as contas).

## Tecnologias

| Parte | Biblioteca |
| --- | --- |
| Rotas (por arquivo, filtros no URL) | TanStack Router |
| Dados e envio de Pix | TanStack Query |
| Formulário do Pix | TanStack Form + zod |
| Extrato | TanStack Table v9 |
| Build | Vite + React + TypeScript |

## Comandos

```bash
npm install      # instalar dependências
npm run dev      # abrir em http://localhost:5173
npm test         # testes das regras de dinheiro e Pix
npm run build    # verificar tipos e gerar a versão de produção em dist/
```

## Estrutura

```
src/
  lib/money.ts     valores em centavos, formatação e leitura de R$
  lib/bank.ts      regras do banco (Pix, limite, chaves) — sem interface, testado
  lib/api.ts       "servidor" falso com atraso, guardado no localStorage
  lib/queries.ts   consultas e mutações do TanStack Query
  routes/          páginas: início, extrato e Pix
  components/      cédula, valores e ícones
```

Para voltar aos dados iniciais, use **Restaurar dados iniciais** no menu.
