# Regras do projeto palm-invest (front)

Front React 19 + Vite + TypeScript da carteira Palm Invest. A API Spring Boot está em `../palm-invest-api`; o
`README.md` dela é o contrato (rotas, campos, enums, status de erro). Leia-o antes de mexer em qualquer chamada.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Vite em `http://localhost:5173` |
| `npm run lint` | oxlint |
| `npm test` | Vitest, uma rodada (`npm run test:watch` para modo contínuo) |
| `npm run build` | `tsc -b` e build do Vite |

O CI (`.github/workflows/ci.yml`) roda lint, testes e build sem segredos; os três precisam passar antes do PR.

## Ambiente local

- O front roda em `http://localhost:5173` e a API em `http://localhost:8080` (`VITE_API_URL`, ver `.env.example`).
- A API só aceita a origem `http://localhost:5173` (CORS). Um Vite em outra porta (5174, 5175...) abre a tela, mas
  toda chamada à API falha.
- Antes de subir outro Vite, confira o que já está na 5173 (`Get-NetTCPConnection -LocalPort 5173`): pode ser o
  servidor do usuário, servindo esta pasta. Não pare esse processo e não suba outro em outra porta; se precisar de
  outro servidor, avise antes.

## Segurança

- **Nunca** coloque senha, token ou chave no código, em teste ou em commit. Não mexa no `.env.local` do usuário; o
  `.env.example` documenta as variáveis.
- O navegador só fala com a palm-invest-api. Busca de ativos e cotações (Brapi, CoinGecko) passam pela API; não chame
  esses provedores nem crie variável de token para eles no front.
- Toda chamada à API passa por `src/services/http.ts` (`httpClient`), que põe o Bearer e trata `401` como sessão
  expirada. Não use `fetch` direto numa feature.
- O token da sessão fica em `src/lib/token-storage.ts`; nenhum outro arquivo conhece essas chaves.

## Estrutura de pastas

- `src/features/<área>/` (`auth`, `home`, `portfolio`, `proventos`, `impostos`): a página e, dentro dela,
  - `components/` da área;
  - `hooks/` com as queries e mutations do React Query (a chave raiz de cada recurso fica exportada, ex.:
    `TRANSACTIONS_QUERY_KEY`, para invalidar o que depende dele);
  - `services/*.api.ts`, o único lugar que conhece o formato da API: converte o DTO para o tipo da aplicação e de
    volta (ex.: `symbol` → `ticker`);
  - `types/`, `utils/` e `test/` (fakes da API para os testes da área).
- `src/components/`: `ui/` gerado pelo shadcn (não edite à mão sem motivo) e componentes comuns entre áreas
  (`ChipGroup`, `YearSelect`, `layout/`).
- `src/lib/`: infraestrutura (`storage.ts`, `token-storage.ts`, `query-client.ts`, `utils.ts` com `cn`).
- `src/utils/`: funções puras sem React (formatação, cálculos da carteira, anos).
- `src/services/`: `http.ts` e a leitura de erros de validação.
- `src/test/`: `setup.ts` do Vitest e ajudantes comuns (`select.ts`).

## Padrões de código

- `localStorage` **só** por `src/lib/storage.ts` (`readStorage`, `writeStorage`, `removeStorage`). Valor lido do
  navegador é sempre conferido: o que não for válido volta para o padrão (ex.: `useRememberedHistoryFilters`).
- Datas da API (`transactionDate`, `dataPagamento`, `mes`) são locais, sem fuso. Leia ano, mês e dia do texto
  (`yearOf`, `formatPaymentDate`, `endOfYear`) e compare como texto; não passe por `new Date(...)`, que pode trocar o
  dia ou o ano pelo fuso. `Date` só para "agora" (ex.: ano atual, data padrão de um formulário).
- Valores de enum (`BUY/SELL`, `STOCK/FII/ETF/BDR/CRYPTO`, `DIVIDENDO/JCP/...`) são os mesmos da API. O projeto tem
  `erasableSyntaxOnly`: use objeto `as const`, nunca `enum`.
- Erros da API: `400 [{campo, mensagem}]` vai para os campos do formulário (`parseValidationErrors`), `422
  {"mensagem"}` aparece com a mensagem da API, o resto vira toast. Um 5xx ou a API fora do ar nunca derruba a tela
  inteira quando dá para mostrar o resto (ex.: cotações usam o custo médio).
- Um valor que não carregou aparece como "—", nunca como zero. Ao trocar de ano ou filtro, não mostre o dado anterior
  (`placeholderData`) como se fosse o novo.
- Selects visíveis usam o `Select` do projeto (`components/ui/select`), não `<select>` nativo, que fica ilegível no
  tema escuro.
- Comentários e textos da interface em português, no tom dos existentes; nomes de código em inglês onde já são
  inglês (`Transaction`, `portfolio`) e em português onde já são português (`Provento`, `resultados`). Não misture
  dentro do mesmo arquivo.

## Testes

- Vitest + Testing Library + jsdom (`src/test/setup.ts`). `npm test` precisa passar sem a API e sem internet.
- O `fetch` é simulado com `vi.stubGlobal`; a API falsa responde em `http://api.test` (definido em
  `vite.config.ts`) e qualquer outra origem falha o teste. Use os fakes das áreas (`features/*/test`) e siga o
  formato do README da API.
- Teste pelo que o usuário vê: papéis e nomes acessíveis (`getByRole('button', { name })`), não classes nem ids.
  Textos com dinheiro do `Intl` têm espaço não separável: normalize com `.replace(/\s/g, ' ')`.
- O `Select` do Radix só mostra as opções aberto: use `chooseOption` e `optionLabels` de `src/test/select.ts`.
- Datas: fixe o relógio com `vi.useFakeTimers({ toFake: ['Date'] })` e `vi.setSystemTime(...)`.
- Toda regra nova vem com teste. Para um bug, escreva primeiro o teste que reproduz o problema e mostre que ele falha.
- **Se um teste existente falhar, pare e mostre a saída antes de reescrevê-lo**; não comente, não apague e não
  afrouxe a asserção. Reescrever só com autorização do usuário, e só o que ele autorizou.

## Navegador e dados

- Teste no navegador contra a API local só com uma conta descartável criada para isso. Não leia, altere nem apague
  dados de nenhuma outra conta: o banco local tem dados reais do usuário.
- Ao terminar, apague os dados da conta descartável pela API (com o token dela) e diga o e-mail usado.
- Prints para PR usam só dados fictícios; o repositório é público.

## Fluxo de trabalho

- Proponha um plano em passos pequenos e espere aprovação antes de implementar. Para cada passo: arquivos e como
  testar.
- Um commit por passo, mensagem em português no imperativo (`feat:`, `fix:`, `test:`, `chore:`, `docs:`), rodando
  lint, testes e build antes de cada commit. Nunca faça `push`, merge ou abra PR sem pedido explícito.
- Pare e avise quando: um teste falhar, um passo exigir decisão do usuário, ou algo depender da API ainda não
  pronta.
- Mudança que dependa de um PR da API: diga no PR qual é e se ele já foi mesclado.
