# Cadastro de solicitações e despesas de reembolso

O módulo permite cadastrar, acompanhar e concluir solicitações com despesas e comprovantes. A página de solicitação herda autenticação, menu, rodapé e sessão do layout existente. O formulário usa `useMe()`, o Axios compartilhado e os componentes de `src/components/ui`.

## Funcionamento

1. O formulário preenche o CPF, o nome e a conta corrente ao encontrar um cadastro ativo e único pelo login da sessão. Se o cadastro estiver sem login, o preenchimento usa o e-mail corporativo da sessão e confere o nome cadastrado. Na busca de beneficiários do cadastro e da edição, apenas o titular e o Financeiro recebem o número de conta cadastrado. Os demais usuários continuam podendo selecionar outro beneficiário pelo CPF e informar a conta fornecida por ele.
2. Informa período, cidade e justificativa e confere a conta corrente. O campo permite preencher ou corrigir a conta. Banco e agência mantêm os parâmetros da implementação anterior.
3. Adiciona despesas, podendo editá-las ou removê-las antes do envio. Cada uma recebe um comprovante.
4. Confirma o resumo. O backend valida os dados, referências cadastradas, datas e comprovantes, calcula os valores e deriva os aprovadores pela hierarquia existente.
5. Solicitação e despesas são gravadas na mesma conexão/transação Oracle com situação `Pendente Financeiro`. O autor é obtido exclusivamente da sessão; o cliente não escolhe autor, nome do beneficiário, status, banco ou agência.
6. A confirmação permanece no cadastro e mostra o número da solicitação, o total efetivamente gravado e os downloads dos comprovantes. **Ver no Gerenciamento** abre os detalhes da solicitação cadastrada.

O cadastro, inclusive em nome de outro funcionário ativo, exige sessão nos grupos Suporte ou Todo Mundo. É a regra de delegação preservada do legado. O CPF identifica o beneficiário e a sessão identifica o autor. O grupo Financeiro concede acesso à conta na consulta autorizada, e o acesso ao cadastro continua sujeito aos grupos da rota. A correção segue a autorização do beneficiário ou da Secretaria dentro de seu escopo.

O valor de KMS é centralizado em `reembolso.rules.ts`, em centavos: 77 centavos por quilômetro. O frontend recebe o parâmetro para exibir uma previsão; o servidor recalcula e arredonda para centavos. O cálculo e a escala hierárquica foram obtidos do módulo anterior em `C:\Intranet-Cressem`, sem reutilizar sua estrutura monolítica.

## Backend e contratos

O módulo fica em `src/modules/reembolso`: routes → controller/schema → service/rules → repository/storage. O repository concentra SQL parametrizado, e o storage cuida dos arquivos privados. As rotas exigem autenticação. O cadastro mantém seus grupos de acesso. A listagem, o detalhe e o download aplicam o mesmo escopo de consulta da sessão.

| Rota                                                  | Contrato                                                                                 |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /v1/reembolsos/opcoes`                           | Cidades, tipos, parâmetros de cadastro e dados do solicitante autenticado                |
| `GET /v1/reembolsos/funcionarios/cpf/:cpf`            | Dados mínimos do funcionário ativo                                                       |
| `POST /v1/reembolsos`                                 | Multipart: campo `solicitacao` com JSON e arquivos `comprovantes` na ordem das despesas  |
| `GET /v1/reembolsos`                                  | Listagem paginada, filtros e indicadores com visibilidade por sessão                     |
| `GET /v1/reembolsos/:id`                              | Dados da solicitação, despesas, total e pareceres registrados dentro do escopo da sessão |
| `POST /v1/reembolsos/:id/decisao`                     | Parecer escrito e decisão pela sessão autorizada na etapa atual                          |
| `PUT /v1/reembolsos/:id/concluir`                     | Registro da conclusão financeira de uma solicitação aprovada                             |
| `GET /v1/reembolsos/:id/impressao`                    | Dados do relatório de uma solicitação aprovada para o Financeiro                         |
| `GET /v1/reembolsos/:id/edicao`                       | Dados editáveis, versão, parecer e opções para corrigir a solicitação devolvida          |
| `GET /v1/reembolsos/:id/edicao/funcionarios/cpf/:cpf` | Busca de beneficiário para uma edição autorizada                                         |
| `PUT /v1/reembolsos/:id/edicao`                       | Correção e reenvio em multipart, com os PDFs novos na ordem indicada                     |
| `GET /v1/reembolsos/:id/comprovantes/:despesaId`      | PDF de uma despesa vinculada à solicitação visível à sessão                              |

As 12 operações HTTP estão na seção **Reembolso** da documentação interativa em `http://localhost:3101/docs`. A especificação está em `http://localhost:3101/openapi.json`. A API exige o cookie de sessão `access_token`. Requisições de gravação também exigem a origem autorizada em `FRONTEND_URL`, verificada pelo `Origin` ou `Referer`.

As respostas da listagem, do detalhe e da impressão expõem o CPF do beneficiário no campo `cpfCompleto`. O JSON usa uma string de 11 dígitos sem pontuação, preservando zeros à esquerda, ou `null` quando o registro não contém os 11 dígitos. As telas e os PDFs exibem o CPF com pontuação. O campo `cpfFinal` continua disponível para consumidores que usam os quatro últimos dígitos. A rota de impressão continua restrita ao Financeiro e às solicitações aprovadas.

O cadastro aceita de 1 a 20 despesas. Cada novo comprovante deve ser um PDF de até 5 MB, com assinatura PDF no início do conteúdo. Datas usam o calendário de São Paulo, não podem ser futuras e a volta não pode anteceder a ida.

## Persistência e arquivos

São utilizados os objetos existentes `SOLICITACAO_REEMBOLSO_DESPESA`, `DESPESA_SOLICITADA`, `FUNCIONARIOS_SICOOB_CRESSEM`, `CARGO_GERENTES_SICOOB_CRESSEM`, `CIDADES` e `TIPO_DESPESA`, do schema `DBACRESSEM`.

O legado ainda grava IDs explícitos com `MAX + 1`. As duas tabelas têm identidades `BY DEFAULT`, e as posições dos respectivos geradores no Oracle consultado estão abaixo dos maiores IDs gravados. A V2 mantém bloqueios exclusivos com espera de até cinco segundos para serializar as reservas dentro de suas transações. Se a espera exceder o limite, o cliente recebe HTTP 503. A troca para identidades exige alinhar os geradores e coordenar a transição com todos os gravadores, incluindo o legado, que pode calcular um ID antes da aquisição do bloqueio.

O cadastro e o reenvio recebem até dois lotes simultâneos por instância em staging temporário privado. Um lote pode conter até 20 PDFs de 5 MB, conforme as regras do módulo. A API verifica os cabeçalhos e lê um arquivo por vez para gravá-lo no SMB. A pasta temporária é removida ao finalizar a requisição, inclusive em erro. Ao atingir o limite de lotes ativos, a API responde com HTTP 429.

O Reembolso usa o serviço compartilhado `criarArmazenamentoSmb("REEMBOLSO_DESPESA")` para gravar diretamente em `CRM\REEMBOLSO_DESPESA\<NOME DO FUNCIONÁRIO>\<DD-MM-AAAA_HH-MM>`, no compartilhamento definido por `SMB_SERVER` e `SMB_SHARE`. O nome vem do cadastro do beneficiário e as pastas usam a data e hora de abertura no horário de São Paulo. Novos comprovantes enviados em correções usam o horário da abertura original. O Oracle guarda o caminho UNC na coluna `DESPESA_SOLICITADA.COMPROVANTE`, e os comprovantes anteriores continuam acessíveis pelos caminhos gravados. Se o SMB estiver indisponível, a gravação falha sem criar cópia local.

No Linux, instale `smbclient` e configure `SMB_USER`, `SMB_PASSWORD` e, quando necessário, `SMB_DOMAIN`. O processo da API precisa encontrar o executável no `PATH` e alcançar o compartilhamento. O PDF é enviado e recebido por pipes, sem precisar montar o SMB no sistema operacional. A senha é transmitida ao cliente por um descritor separado. [Manual do smbclient](https://www.samba.org/samba/docs/current/man-html/smbclient.1.html)

No Windows, a API usa o cliente SMB do sistema com as mesmas variáveis. `REEMBOLSO_COMPROVANTES_PATH` é opcional para ler arquivos que já tenham sido gravados em outro diretório. O painel local e os testes automatizados usam a variável para armazenar apenas PDFs fictícios em uma pasta temporária.

Os nomes gravados usam UUID e extensão definida pelo conteúdo aceito. O download identifica a solicitação e a despesa pela rota, confere o acesso da sessão, valida o caminho real sob uma raiz configurada e entrega o arquivo como anexo sem cache. A extensão e a assinatura do PDF são verificadas antes da entrega. No cadastro e no reenvio, falhas antes do commit acionam a remoção dos arquivos novos. Se o resultado do commit for incerto, os PDFs são preservados para manter a referência de uma solicitação que o Oracle possa ter gravado. Falhas na limpeza são registradas.

Para disponibilizar comprovantes antigos de outra raiz, configure `REEMBOLSO_COMPROVANTES_LEGADO_PATH` com o diretório privado montado ou copiado na máquina da API. Quando o prefixo persistido no Oracle for diferente, informe a raiz original em `REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM` e preserve os subdiretórios abaixo dela no destino. O mapeamento aceita caminhos UNC gravados pelo legado e usa o armazenamento montado. Um PDF ausente ou fora das raízes configuradas retorna 404.

## Páginas do Reembolso

| Página                     | URL                                           |
| -------------------------- | --------------------------------------------- |
| Solicitação de Reembolso   | `/auth/solicitacao_reembolso`                 |
| Gerenciamento de Reembolso | `/auth/gerenciamento_reembolso`               |
| Relatório de Reembolso     | `/auth/gerenciamento_reembolso/impressao/:id` |

Solicitação e Gerenciamento aparecem na busca da Home para os grupos autorizados e são aceitos pelo rastreamento do Dashboard quando `ACCESS_LOG_ENABLED=true`. O rastreamento usa os caminhos das páginas. Os links anteriores de cadastro, gerenciamento e impressão redirecionam para as URLs atuais e preservam parâmetros como `?solicitacao=123`.

O gerenciamento usa a API de consulta para listar solicitações com filtros e paginação e exibir indicadores clicáveis.

Na lista, a ação **Ver detalhes** abre a solicitação com o CPF completo, as despesas, os PDFs e os pareceres registrados. Banco, agência e conta no detalhe são entregues apenas ao Financeiro, ao autor identificado pelo login de abertura e ao beneficiário identificado pelo ID vinculado à sessão. Os identificadores de diretoria herdados do legado precisam ser conferidos na homologação.

### Correção e reenvio

A opção **Editar e reenviar** aparece no detalhe de solicitações em `Pendente Funcionario` para o beneficiário identificado pelo cadastro ou para a Secretaria da Diretoria em seu escopo. Em registros históricos sem ID de beneficiário, o backend exige um CPF cadastrado único. A edição autorizada preenche os dados necessários ao formulário de cadastro, incluindo o parecer que motivou a devolução.

É possível corrigir o período, a cidade, a justificativa, a conta e as despesas, além de buscar outro beneficiário ativo. Quando a Secretaria edita por delegação, o novo beneficiário deve pertencer ao seu escopo. A mudança de beneficiário recalcula os vínculos de aprovação. Despesas de quilometragem alteradas são recalculadas pelo servidor.

No reenvio, a API confere a versão da edição sob bloqueio Oracle, preserva os IDs das despesas mantidas e retorna a solicitação a `Pendente Financeiro`, limpando o parecer financeiro anterior. PDFs existentes são referenciados por IDs de despesas da própria solicitação e precisam estar disponíveis no armazenamento privado ou ser substituídos. Arquivos anteriores substituídos ou desvinculados são preservados no armazenamento, pois o legado pode compartilhar referências. Arquivos novos são removidos quando há falha antes do commit. Em caso de commit incerto, são preservados para evitar perda de comprovantes.

### Pareceres e decisões

O Financeiro pode validar e encaminhar a solicitação ou devolvê-la para correção com parecer escrito. Quem abriu a solicitação precisa encaminhar o parecer financeiro a outro analista. Em cada etapa de aprovação, a Gerência, a Gerência Superior ou a Diretoria decide pelo vínculo registrado na solicitação e confirmado pela sessão. Financeiro e Suporte mantêm a consulta geral, e a Secretaria da Diretoria mantém a consulta em seu escopo. A decisão da Diretoria exige o vínculo correspondente ao diretor aprovador.

A escala segue os vínculos hierárquicos do beneficiário. A tramitação começa sempre no Financeiro e segue o percurso que se aplica ao funcionário.

- Funcionário → Financeiro → Gerência → Gerência Superior → Diretoria.
- Funcionário → Financeiro → Gerência → Diretoria, quando a Gerência responde diretamente à Diretoria.
- Gerente → Financeiro → Gerência Superior → Diretoria, quando há Gerência Superior vinculada.
- Funcionário → Financeiro → Diretoria, quando não há Gerência na escala.

Quando falta o vínculo com a Diretoria, a API tenta usar a Diretoria padrão do legado, desde que o cadastro esteja ativo. As férias cadastradas no Oracle são consideradas na validação financeira e na aprovação da Gerência. Se todos os aprovadores restantes estiverem em férias, o sistema mantém uma etapa de espera com aprovador identificado. Se faltar um aprovador válido para avançar, o backend sinaliza a situação. A reprovação encerra a análise como `Reprovado`. A aprovação da Diretoria muda o andamento para `Aprovado`.

O backend grava a decisão, o parecer e o responsável da sessão em uma transação Oracle, sob bloqueio da solicitação e conferência da versão exibida. A versão usa `ORA_ROWSCN`, que também pode mudar quando outro registro do mesmo bloco Oracle é atualizado. Nessa situação, basta recarregar os detalhes para consultar a versão atual. [Documentação do Oracle sobre ORA_ROWSCN](https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/ORA_ROWSCN-Pseudocolumn.html)

### Conclusão financeira

Em solicitações aprovadas e ainda abertas, **Concluir solicitação** aparece no detalhe para o Financeiro. Quem abriu a solicitação precisa de outro analista para concluir. Após a confirmação, o backend valida a sessão, o estado e a versão da solicitação sob bloqueio Oracle.

O andamento permanece `Aprovado`. A conclusão grava `SN_FINALIZADO = 1` e `DT_FINALIZADO` com a data do Oracle. O detalhe exibe a data e a listagem sinaliza a solicitação como **Concluído**. A operação registra o login da sessão e a identificação da ação no contexto de auditoria Oracle, como no legado. O contexto é limpo antes da devolução da conexão ao pool.

### Notificações e férias

Após confirmação da gravação no Oracle, o cadastro, o reenvio, a aprovação final, a reprovação e a conclusão financeira avisam o Financeiro. O beneficiário recebe e-mail quando há uma pendência para ele corrigir ou quando a solicitação é aprovada. O próximo aprovador recebe a pendência da sua etapa. A Gerência recebe ciência de reprovação pela Gerência Superior. Os contatos vêm do cadastro ativo ou da caixa configurada do Financeiro.

Os e-mails em HTML de cadastro, reenvio e pendência apresentam o funcionário, o CPF completo, a viagem, a justificativa e a tabela de despesas com o total em reais. Os avisos de decisão mostram as etapas anterior e atual, a ação e o responsável. O link **Ver no Gerenciamento** abre o detalhe autenticado. Dados bancários, comprovantes e pareceres ficam na Intranet.

O envio usa Microsoft Graph e começa desativado. Configure `REEMBOLSO_NOTIFICACOES_ATIVAS=true`, `REEMBOLSO_FINANCEIRO_EMAIL` (ou `FINANCEIRO_EMAIL`) e as credenciais do legado `TENANTID`, `CLIENTID`, `CLIENTSECRET` e `DEPARTAMENTBOX`. Use uma aplicação autorizada a enviar pela caixa institucional. Para homologar com redirecionamento, configure `EMAIL_MODO_TESTE=true` e `EMAIL_DESTINO_TESTE`, ou use `REEMBOLSO_DEBUG_EMAIL` para este módulo. A aceitação pelo Graph não comprova a entrega na caixa do destinatário. [Microsoft Graph sendMail](https://learn.microsoft.com/en-us/graph/api/user-sendmail?view=graph-rest-1.0)

O envio roda após o commit em uma fila em memória, com timeout e registro de falhas. Uma falha de entrega é independente do andamento gravado. O encerramento normal aguarda a fila, e notificações pendentes podem ser perdidas se o processo for interrompido de forma abrupta.

`REEMBOLSO_FERIAS_ATIVO=true` habilita o encaminhamento diário às 06h10, horário de São Paulo. Se a API iniciar após esse horário, a rotina roda ao iniciar. Ela revalida sob bloqueio as pendências da Gerência e da Gerência Superior e avança apenas se o próximo aprovador estiver ativo e fora de férias. O aviso de pendência é enviado após a gravação. A rotina vem desativada para a migração entre versões.

### PDF da solicitação

Em **Ver detalhes**, o Financeiro pode usar **Baixar PDF da solicitação** ao lado de **Concluir solicitação**. O download é feito pelo próprio modal e continua disponível após a conclusão. O PDF em A4 segue o modelo de Reembolso de Despesas do legado, com os dados da solicitação, as despesas e os pareceres. Quando a conclusão financeira já foi registrada, a data aparece ao lado do parecer final. O CPF completo e os dados bancários do relatório passam pela autorização específica na API. Os comprovantes seguem disponíveis individualmente na lista de despesas.

### Visibilidade da consulta

Financeiro e Suporte consultam o conjunto completo. Os demais usuários visualizam os registros que abriram, dos quais são beneficiários ou nos quais constam como aprovadores. Registros históricos sem ID de beneficiário podem ser associados pelo CPF cadastrado quando ele é único. O nome só é usado em registros sem o identificador correspondente e quando não há homônimos no cadastro.

Para manter a visibilidade adicional da Secretaria da Diretoria, preencha `REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS` no backend com os logins de acesso à Intranet separados por vírgulas. A API compara essa lista com o login autenticado da sessão. A Secretaria pode consultar as solicitações da Diretoria e dos demais beneficiários da Secretaria que tenham vínculo cadastrado. Com a lista vazia, permanece apenas a visibilidade normal da sessão.

O total da paginação segue os filtros aplicados. Os indicadores são agregados no Oracle sobre todo o conjunto autorizado. A lista retorna o CPF completo das solicitações visíveis à sessão. Dados bancários e caminhos de arquivos ficam fora da lista.

O guia recebido cita `.env.example`, mas esse arquivo não estava presente na cópia local do backend usada nesta retomada. Não foram lidas nem alteradas credenciais reais. A configuração de auditoria existente e `ad-groups.ts` foram preservados.

## Validação

### Testar as telas e os e-mails manualmente

As páginas de Solicitação e Gerenciamento ficam em `app/auth` e usam o layout autenticado compartilhado. O seletor de perfis fictícios é exibido nessas duas páginas quando o frontend está conectado à API local de teste do Reembolso. O assunto, os destinatários e o corpo em HTML gerados pelo serviço aparecem na prévia de e-mails do painel local. Os dados do simulador ficam em memória e os comprovantes são gravados em uma pasta temporária.

No primeiro CMD, inicie o painel e a API local de teste:

```cmd
cd /d C:\intranet-v2\backend\intranet-api
node --import tsx scripts/reembolso-teste/servidor.ts
```

Se o frontend já estiver aberto no modo de desenvolvimento, pare esse processo antes de iniciar o frontend de teste em outro CMD:

```cmd
cd /d C:\intranet-v2\frontend\intranet-web
set "NEXT_PUBLIC_API_URL=http://127.0.0.1:3191"
npm run dev -- --hostname 127.0.0.1 --port 3190
```

1. Abra [Solicitação de Reembolso](http://127.0.0.1:3190/auth/solicitacao_reembolso), escolha **Solicitante** e baixe o PDF de exemplo. O formulário preenche o CPF, o nome e a conta corrente desse perfil.
2. Preencha a solicitação, inclua uma despesa no modal com o PDF de exemplo e confirme o envio.
3. Para conferir o assunto, o destinatário e a mensagem de cadastro, abra a [prévia de e-mails](http://127.0.0.1:3191) e clique em **Atualizar mensagens**.
4. Abra [Gerenciamento de Reembolso](http://127.0.0.1:3190/auth/gerenciamento_reembolso), selecione **Ver detalhes** e baixe o comprovante. Escolha **Financeiro** na própria página para testar as próximas etapas. Repita a troca de perfil para cada aprovador.

O simulador usa as portas locais 3190 e 3191 e mantém sua configuração separada da API de homologação. Para apagar os dados da sessão de teste, encerre a API do painel com `Ctrl+C` e inicie uma nova execução.

### Gravar no Oracle de homologação pelo painel

O comando com `--oracle` grava e movimenta solicitações pelas mesmas transações da API e salva seus PDFs no SMB. O painel fica em `127.0.0.1` e libera o acesso somente às solicitações abertas pelo perfil `SOLICITANTE.TESTE` para o beneficiário fictício correspondente. As solicitações persistem depois de fechar o painel. Os registros do simulador em memória pertencem à sua sessão original.

Crie `.env.reembolso-homologacao` no backend, ignorado pelo Git, com os valores do ambiente de homologação:

```dotenv
ORACLE_USER=
ORACLE_PASSWORD=
ORACLE_CONNECT_STRING=
REEMBOLSO_HOMOLOGACAO_ORACLE_IDENTIDADE=
```

A identidade segue o formato `DB_UNIQUE_NAME/CON_NAME`, obtido no ambiente de homologação pelas funções `SYS_CONTEXT('USERENV','DB_UNIQUE_NAME')` e `SYS_CONTEXT('USERENV','CON_NAME')`. Use `NONCDB` na segunda parte quando o Oracle retornar nulo. O painel compara a identidade real do Oracle com a configuração e com o banco/container da API normal. O banco precisa ter os cadastros fictícios ativos `SOLICITANTE.TESTE`, `FINANCEIRO.TESTE`, `GERENTE.TESTE`, `SUPERIOR.TESTE` e `DIRETOR.TESTE`, com a cadeia de aprovação do solicitante passando pelas três últimas contas. O CPF do cadastro fictício aparece no painel.

O painel reutiliza os parâmetros `SMB_*` e do Graph do `.env` local, com a opção de sobrescrevê-los no arquivo de homologação. Ele força o modo de envio para um único endereço em `EMAIL_DESTINO_TESTE` e exibe a resposta do Graph. O envio real depende da autorização da aplicação na caixa remetente. A rotina de férias fica desativada nesse painel.

Inicie o painel de homologação no CMD, com o modo em memória encerrado:

```cmd
cd /d C:\intranet-v2\backend\intranet-api
node --import tsx scripts/reembolso-teste/servidor.ts --oracle
```

O frontend usa os mesmos comandos, endereços e seletor de perfis do teste em memória. A página identifica que os dados serão gravados no Oracle.

Quando o teste precisar usar o próprio Oracle da API normal, inicie o painel com a opção explícita `--mesmo-banco`:

```cmd
node --import tsx scripts/reembolso-teste/servidor.ts --oracle --mesmo-banco
```

Essa opção usa o `.env` local, exige os mesmos cinco cadastros fictícios ativos no Oracle e mantém o destinatário único definido em `EMAIL_DESTINO_TESTE`. Use o perfil **Solicitante** para cadastrar e os demais perfis para avançar a solicitação. Anote o ID do teste para identificar a solicitação, as despesas e os PDFs associados na limpeza.

### Testes automatizados

Para testar um fluxo completo sem pedir acesso a outros perfis, abra o CMD e execute:

```cmd
cd /d C:\intranet-v2\backend\intranet-api
npm test -- src/modules/reembolso/reembolso.fluxo.test.ts
```

O teste passa pela API com sessões fictícias de solicitante, Financeiro, Gerência, Gerência Superior e Diretoria. Ele confere cadastro, devolução, correção, reenvio, aprovação, conclusão, acesso aos dados da impressão e download do comprovante. Também confere que uma decisão fora da etapa é recusada. A persistência é simulada e o PDF fica em uma pasta temporária. O teste pode ser executado sem subir o frontend, o servidor da API ou fornecer um `.env` real.

Os testes do módulo usam dados fictícios, Oracle simulado e arquivos temporários. Cobrem autenticação/grupos/CSRF, validação, autor da sessão, cálculos, transação e rollback, limpeza e acesso aos comprovantes. Não conectam Oracle, AD, e-mail ou compartilhamentos reais.

Na API, execute `npm test` e `npm run build`. No frontend, `npm run lint` e `npm run build`. Compilação e testes locais não comprovam permissões Oracle, estrutura completa de produção, disponibilidade de arquivos ou funcionamento integrado com AD/Oracle reais.
