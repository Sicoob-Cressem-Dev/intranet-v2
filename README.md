# Intranet Cressem V2

A V2 é a reestruturação da Intranet do Sicoob Cressem. A ideia não é simplesmente migrar as telas da versão anterior, mas aproveitar esse trabalho para organizar melhor o código, reduzir duplicidades e facilitar a manutenção das funcionalidades que já fazem parte da rotina da cooperativa.

Estamos construindo uma base comum para que os desenvolvedores consigam trabalhar em módulos diferentes sem precisar reinventar a estrutura a cada demanda. O projeto ainda está em desenvolvimento e a migração será feita de forma gradual.

## Tecnologias

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS e Axios.
- **Backend:** Node.js, Express, TypeScript e Zod.
- **Banco de dados:** Oracle, utilizando o driver `oracledb`.
- **Autenticação:** Active Directory e JWT em cookie HttpOnly.
- **Documentação da API:** OpenAPI e Scalar.
- **Testes do backend:** Vitest e Supertest.

## Organização do projeto

Utilizamos um monorepo. O frontend e o backend ficam no mesmo repositório, mas cada um possui suas próprias dependências, configurações e comandos de execução.

```text
intranet-v2/
├── backend/
│   └── intranet-api/
│       ├── src/
│       │   ├── config/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── cnab240/
│       │   │   └── ramais/
│       │   ├── shared/
│       │   ├── app.ts
│       │   └── server.ts
│       ├── .env.example
│       └── package.json
├── frontend/
│   └── intranet-web/
│       ├── app/
│       ├── public/
│       ├── src/
│       │   ├── components/
│       │   │   ├── ui/
│       │   │   └── ramais/
│       │   └── services/
│       └── package.json
├── docs/
├── .gitignore
└── README.md
```

### Backend

O backend segue a proposta de um monólito modular. Temos uma única API, organizada por funcionalidades, sem a necessidade de manter um serviço separado para cada módulo.

Dentro de `src/modules`, cada funcionalidade possui seus próprios arquivos. A consulta de Ramais é um exemplo do padrão que estamos adotando:

| Arquivo | Responsabilidade |
| --- | --- |
| `ramais.routes.ts` | Define as rotas da funcionalidade. |
| `ramais.controller.ts` | Recebe a requisição, aciona a validação e prepara a resposta HTTP. |
| `ramais.schema.ts` | Define e valida os parâmetros de entrada com Zod. |
| `ramais.service.ts` | Trata os dados e concentra as regras de negócio. |
| `ramais.repository.ts` | Realiza as consultas ao Oracle. |
| `ramais.test.ts` | Testa o comportamento da funcionalidade. |

A pasta `config` concentra as configurações da aplicação, incluindo ambiente, Oracle e documentação da API. A pasta `shared` reúne recursos utilizados por mais de um módulo, como middlewares e tratamento de erros.

O `app.ts` configura a aplicação Express e registra as rotas. O `server.ts` inicializa a conexão com o Oracle e o servidor HTTP.

### Frontend

As páginas ficam em `app`, seguindo o App Router do Next.js. Os componentes específicos de cada funcionalidade ficam em `src/components`, e as chamadas à API ficam em `src/services`.

Em `src/components/ui` temos os componentes que podem ser utilizados em diferentes telas:

- `PageHeader`: cabeçalho das páginas.
- `DataTable`: tabela de dados.
- `TablePagination`: paginação.
- `SearchInput`: campo de pesquisa.
- `FilterSelect`: seleção de filtros.
- `SummaryCard`: card de indicadores.
- `EmptyState`: estado sem registros.

Esses componentes não devem conhecer regras de negócio ou endpoints específicos. A tela que os utiliza é responsável por fornecer os dados e definir seu comportamento.

O cliente HTTP compartilhado (`api.service.ts`) é a próxima etapa da integração. Ele deverá centralizar a URL da API e o envio dos cookies de autenticação. Os services de cada funcionalidade utilizarão esse cliente.

## Como os projetos se comunicam

Usando Ramais como exemplo, o fluxo previsto é:

```text
FRONTEND
app/auth/ramais/page.tsx
    |
src/components/ramais/ramais.form.tsx
    |
src/services/ramais.service.ts
    |
src/services/api.service.ts (pendente)
    |
GET /v1/ramais
    |
BACKEND
Middlewares de segurança e controle de acesso
    |
ramais.routes.ts
    |
ramais.controller.ts → ramais.schema.ts (validação)
    |
ramais.service.ts
    |
ramais.repository.ts
    |
Oracle
```

O resultado retorna pela API em JSON (`{ data: [...] }`) e é apresentado na interface. O frontend não acessa o banco diretamente. A validação de acesso deve acontecer no backend, mesmo quando a interface já controla a visibilidade de uma tela.

## Documentação da API

Com o backend em execução, considerando a porta 3101:

| Endereço | Finalidade |
| --- | --- |
| `http://localhost:3101/health` | Verificação básica da API. |
| `http://localhost:3101/docs` | Documentação interativa (Scalar). |
| `http://localhost:3101/openapi.json` | Especificação OpenAPI. |

As rotas de negócio utilizam o prefixo `/v1`. Sempre que um endpoint for criado ou alterado, a documentação deve acompanhar a mudança.

## Padrão de desenvolvimento

Antes de criar uma consulta, componente ou endpoint, vale verificar se já existe algo que atende à mesma necessidade.

Por exemplo, se várias telas utilizam uma consulta de associados e uma nova demanda precisa de mais um campo cadastral, podemos evoluir a consulta existente, desde que o dado pertença à mesma responsabilidade, o contrato continue compatível e as permissões permitam sua exposição. Se houver uma regra de negócio ou necessidade de acesso diferente, faz sentido criar um método ou endpoint específico.

O objetivo é evitar tanto a duplicidade quanto a concentração de responsabilidades em um único arquivo.

Alguns cuidados que devemos manter no dia a dia:

- Não colocar SQL no controller ou no frontend. Utilizar o repository e parâmetros nas consultas.
- Manter regras de negócio no service do backend e validar as entradas com schemas.
- Reutilizar os componentes de interface sempre que fizer sentido.
- Não disponibilizar dados pessoais ou bancários além do necessário para a funcionalidade.
- Atualizar os testes e a documentação quando houver mudança de comportamento ou contrato da API.

## Testes e validação

Antes de enviar uma alteração, execute as verificações do projeto que foi modificado.

No backend (`backend/intranet-api`):

```bash
npm test
npm run build
```

Para acompanhar os testes durante o desenvolvimento, utilize `npm run test:watch`.

No frontend (`frontend/intranet-web`):

```bash
npm run lint
npm run build
```

Quando a alteração envolver o contrato da API e a interface, valide os dois projetos. Utilize dados fictícios nos testes e não faça transmissões bancárias reais durante o desenvolvimento.

## Git e trabalho em equipe

Neste primeiro momento, vamos trabalhar somente com a branch `main`. Isso não significa que frontend e backend precisam ser enviados juntos em todas as atualizações.

Antes de iniciar uma demanda, com o diretório de trabalho limpo, sincronize o repositório:

```bash
git pull --ff-only origin main
```

A partir da raiz, para uma alteração somente no frontend:

```bash
git add frontend/
git status
git diff --cached
git commit -m "feat(frontend): adiciona filtros na tela de ramais"
git push origin main
```

Para uma alteração somente no backend:

```bash
git add backend/
git status
git diff --cached
git commit -m "fix(backend): corrige filtro de ramais"
git push origin main
```

Confira se não há outros arquivos no stage antes de confirmar o commit. Se uma demanda exigir mudanças nos dois projetos, podemos versioná-las juntas quando isso for necessário para manter a compatibilidade.

Caso o push seja rejeitado porque outro desenvolvedor enviou alterações, sincronize o histórico e resolva os conflitos antes de tentar novamente. Não utilize force push na `main`.

## Segurança

O repositório é privado e destinado ao desenvolvimento interno. O `.gitignore` geral evita o versionamento de arquivos de ambiente, dependências e artefatos de build, mas não substitui a revisão dos arquivos antes do commit.

Não versionar credenciais, tokens, chaves privadas, dados reais de associados ou arquivos bancários. O `.env.example` deve conter apenas configurações de exemplo.

A API já possui estrutura de autenticação JWT em cookie HttpOnly, autorização por grupos, CORS, proteção CSRF baseada na origem da requisição e rate limit. A autenticação real com o AD permanece desabilitada enquanto não houver uma conexão protegida. No código atual, a sessão JWT foi definida em 45 minutos; as variáveis de duração presentes no modelo de ambiente ainda precisam ser alinhadas com essa implementação.

## Em que ponto estamos

- Backend modular estruturado, com módulos de autenticação, Ramais e CNAB240 (layout Santander em desenvolvimento).
- Documentação OpenAPI/Scalar e testes automatizados no backend.
- Estrutura inicial do frontend e componentes visuais compartilhados.
- Tela de Ramais utilizada como referência para a padronização das próximas telas.
- Integração do cliente HTTP, autenticação real com AD e validação completa do frontend ainda pendentes.

A documentação complementar está na pasta [`docs`](./docs).

A V2 ainda não é uma versão pronta para produção. Conforme avançarmos na migração, este README também deverá ser atualizado no futuro para refletir as decisões e os padrões que adotarmos em conjunto.
