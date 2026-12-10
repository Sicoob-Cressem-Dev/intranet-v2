# Patrocínio

O Patrocínio da Intranet antiga usa as páginas `/auth/solicitacao_participacao` e `/auth/gerenciamento_participacao`. Na V2, essas URLs redirecionam para **Solicitação de Patrocínio** em `/auth/solicitacao_patrocinio` e **Gerenciamento de Patrocínio** em `/auth/gerenciamento_patrocinio`. As duas telas aparecem no menu e na busca da Home para os grupos autorizados.

## Etapas da migração

1. **Solicitação.** Preencher o funcionário pela sessão. Preservar CPF/CNPJ, inclusive o formato alfanumérico usado no legado, os dias e horários do evento, o apoio financeiro, os insumos, o uso de auditório e os dados de pagamento.
2. **Gravação e anexos.** Gravar no Oracle e no SMB. Exigir ofício e painel SISBR em PDF e a declaração de utilidade pública para entidade sem fins lucrativos.
3. **Gerenciamento.** Disponibilizar pesquisa, indicadores, paginação, detalhes, histórico e downloads pelo escopo da sessão. O solicitante vê os seus registros e a Gerência vê também os da sua equipe. Marketing, Diretoria e Conselho têm a visão geral prevista no legado.
4. **Pareceres e encaminhamentos.** Preservar as etapas, os responsáveis e as condições de aprovação e reprovação do Conselho. Registrar cada alteração com o autor, a data e a versão da solicitação. Encaminhar ao Marketing as solicitações pendentes da Gerência durante as férias do gestor.
5. **Devolução, correção e reenvio.** Preservar as etapas elegíveis para devolução e o retorno ao fluxo após a correção.
6. **Notificações e relatórios.** Reproduzir os modelos de e-mail, o PDF da análise, o PDF completo com anexos e o CSV. Reutilizar o envio por Microsoft Graph da V2 e disparar notificações pelo backend após a confirmação da movimentação no Oracle.
7. **Homologação.** Exercitar o cadastro, os perfis, as devoluções, o reenvio, os pareceres, o acesso aos anexos e os relatórios com dados fictícios.

## Fluxo e dados existentes

- Uma solicitação comum começa em **Pendente Gerência**. Quando o gestor do solicitante pertence à Diretoria, a solicitação começa em **Pendente Diretoria**. O registro informal autorizado começa em **Pendente Conselho**.
- O encaminhamento normal segue **Gerência → Marketing → Diretoria → Conselho**. O Conselho pode devolver uma solicitação aberta para o solicitante ou para uma etapa elegível. A aprovação final exige **Pendente Conselho**. A reprovação pelo Conselho também é permitida nas demais etapas abertas, conforme o legado.
- Os registros usam `PATROCINIO`, `DATA_HORA_PATROCINIO`, `PAGAMENTO_PATROCINIO`, `AUDITORIO_SICOOB_SEDE` e `PATROCINIO_HISTORICO`. Os geradores automáticos de `PATROCINIO` e `DATA_HORA_PATROCINIO` estão defasados no Oracle consultado. A V2 reserva IDs por `MAX + 1` com bloqueio nas tabelas em que o legado informa IDs explícitos. Durante a convivência, o legado ainda pode calcular um ID antes de a V2 concluir o cadastro.
- Usar a identidade autenticada para definir acesso e autoria. As autorizações individuais existentes no legado para o Conselho e as exceções de chefia do Marketing devem ser traduzidas para configuração institucional antes da homologação desses perfis.
- Os PDFs usam o serviço compartilhado de SMB da V2, com a pasta `CRM/PATROCINIO`. O download identifica o anexo pelo ID da solicitação e pelo tipo de documento. O backend verifica o escopo do usuário e resolve a referência cadastrada no Oracle.

## Consulta disponível na V2

`GET /v1/patrocinios/opcoes` retorna as cidades e sinaliza `podeRegistrarInformal` para o Conselho. A consulta usa os nomes distintos em `DBACRESSEM.ASSOCIADO_ANALITICO`, a mesma fonte do seletor de cidades antigo. A API exige sessão válida e acesso geral à Intranet ou ao grupo de Suporte. O contrato está no OpenAPI e pode ser consultado em `/docs`.

## Gravação da solicitação

`POST /v1/patrocinios` exige a mesma sessão, o cabeçalho de origem autorizado e um formulário `multipart/form-data`. O campo `dados` contém o JSON com os dados do formulário. Envie os PDFs nos campos `oficio`, `painelSisbr` e, para entidade sem fins lucrativos, `declaracaoUtilidadePublica`. Cada PDF pode ter até 100 MiB e passa por validação de leitura. O funcionário que abriu a solicitação é identificado pela sessão.

O serviço usa o SMB em `CRM/PATROCINIO/<nome fantasia>/` e armazena as referências dos anexos no Oracle. A solicitação, a agenda, os dados condicionais de pagamento e auditório e o primeiro evento de histórico são gravados em uma transação. Uma falha de gravação anterior ao commit remove os PDFs desta tentativa, enquanto uma falha na confirmação do commit preserva os arquivos para conferência.

O retorno informa o número, a versão e o andamento inicial. Envios iguais com os mesmos dados e conteúdo dos PDFs são reconhecidos por 30 minutos na mesma instância da API.

## Gerenciamento

- `GET /v1/patrocinios` pesquisa por número, nome, funcionário, cidade, status ou CPF/CNPJ completo. Os indicadores contam apenas os registros autorizados que correspondem à pesquisa. O cartão de status filtra a tabela e a paginação.
- `GET /v1/patrocinios/{id}` retorna detalhes, agenda, apoio, pagamento, pareceres, histórico e os nomes dos anexos. CPF e CNPJ aparecem completos na listagem e no detalhe das solicitações acessíveis à sessão. Quando o acesso vem somente do Suporte, a API mascara a conta e omite a agência, o saldo médio e a rentabilidade.
- `GET /v1/patrocinios/{id}/anexos/{tipo}` baixa `oficio`, `painelSisbr` ou `declaracao`. A API aplica o mesmo escopo do detalhe antes de buscar o caminho no Oracle e abrir o PDF no SMB.

| Perfil                | Solicitações visíveis                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Solicitante           | As que abriu. O histórico identifica o login do cadastro. Registros antigos sem esse evento usam o nome no Oracle quando há uma correspondência única. |
| Gerência              | As próprias e as da equipe direta vinculada no Oracle.                                                                                                 |
| Marketing e Diretoria | Visão geral conforme setor, cargo ou vínculo confirmado no Oracle.                                                                                     |
| Conselho              | Visão geral para os logins confirmados em `PATROCINIO_CONSELHO_LOGINS`.                                                                                |
| Suporte               | Visão geral com restrições para dados financeiros fora do próprio escopo de negócio.                                                                   |

Configure `PATROCINIO_CONSELHO_LOGINS` no `.env` da API com os logins reais do Conselho separados por vírgulas. A chefia indireta do Marketing recebe visão geral quando há funcionário ativo no setor vinculado à chefia, desconsiderando os IDs em `PATROCINIO_MARKETING_CHEFIA_EXCLUIR_IDS`. Informe nessa variável os IDs Oracle das exceções do legado, separados por vírgulas. Sem essa configuração, o acesso do Marketing se baseia no setor ou no cargo cadastrado.

## Pareceres e encaminhamentos

- Use **Ver detalhes** no gerenciamento para registrar os pareceres. O modal mostra as ações permitidas para o perfil e a etapa. A Gerência vinculada encaminha ao Marketing, o Marketing à Diretoria e a Diretoria ao Conselho. A Gerência e a Diretoria informam também o responsável pelo evento e as sugestões de participantes.
- O Conselho aprova em **Pendente do Conselho** e pode reprovar enquanto a solicitação estiver aberta. Em **Solicitação de Patrocínio**, o Conselho pode marcar **Registrar aprovação informal no Conselho** e acrescentar um relato opcional. O cadastro fica pendente do Conselho, com o texto inicial disponível no parecer.
- `POST /v1/patrocinios/{id}/parecer` recebe a versão do detalhe, a ação e o parecer. O backend valida o vínculo, deriva o destino e grava a nova versão, autoria, data e histórico na mesma transação. Em caso de conflito, atualize os detalhes para obter a última versão.
- Para ativar a rotina diária no ambiente de homologação ou produção, defina `PATROCINIO_FERIAS_ATIVO=true` no `.env` da API. A partir das 06h10 de São Paulo, ela procura solicitações pendentes da Gerência vinculadas a quem está em férias e encaminha ao Marketing. Solicitações com devolução registrada no histórico ficam fora da rotina. O histórico registra o período de férias.

## Devolução, correção e reenvio

- Em **Ver detalhes**, o Conselho escolhe **Devolver para correção**, informa o destino e escreve o motivo. São elegíveis o solicitante ativo e as áreas até a etapa atual, conforme os vínculos cadastrados. A devolução limpa os pareceres a partir da etapa de destino e guarda os textos anteriores no histórico. Uma solicitação já em correção aguarda o reenvio.
- Quando a devolução é para o solicitante, **Corrigir e reenviar** abre o formulário preenchido com o cadastro e os nomes dos PDFs. O autor pode manter os comprovantes válidos ou selecionar substitutos. A descrição do que foi corrigido é obrigatória. O reenvio do formulário volta para **Pendente da Gerência**, conforme o legado.
- Quando a devolução é para Gerência, Marketing ou Diretoria, o responsável registra um novo parecer e informa o que corrigiu. O reenvio continua da área que recebeu a devolução para a próxima etapa do fluxo.
- O OpenAPI em `/docs` documenta `POST /v1/patrocinios/{id}/devolucao`, `GET /v1/patrocinios/{id}/correcao`, `POST /v1/patrocinios/{id}/correcao` e o registro de reenvio por `POST /v1/patrocinios/{id}/parecer`. Cada movimentação valida versão e acesso no backend e grava a alteração e o histórico na mesma transação.

## Notificações e relatórios

As notificações usam o Microsoft Graph e são agendadas após a confirmação do Oracle no cadastro, encaminhamento, devolução, reenvio, férias e decisão final. Os e-mails mantêm a identificação de Participação de Marketing do legado, mostram o CPF/CNPJ completo e abrem o detalhe no gerenciamento da V2. Se o envio falhar, a movimentação continua registrada e a API registra a falha pelo número da solicitação.

| Configuração                                    | Uso                                                                                                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `PATROCINIO_NOTIFICACOES_ATIVAS=true`           | Ativa o envio no backend. O padrão é desativado.                                                                           |
| `EMAIL_MODO_TESTE=true` e `EMAIL_DESTINO_TESTE` | Redirecionam todos os avisos para um único e-mail de teste.                                                                |
| `PARTICIPACAO_DEBUG_EMAIL`                      | Redireciona apenas o Patrocínio quando o modo de teste global está desativado.                                             |
| `EMAIL_DESTINOS_MARKETING_PATROCINIO`           | Caixa ou lista de e-mails do Marketing, inclusive para pendências por férias.                                              |
| `EMAIL_DESTINO_CONSELHO_PATROCINIO`             | Caixa do Conselho.                                                                                                         |
| `EMAIL_DESTINOS_AUDITORIO_PATROCINIO`           | TI para novos pedidos do Auditório Sede e para a finalização de pedidos com auditório.                                     |
| `EMAIL_DESTINO_DIRETOR_OPERACIONAL`             | Cópia da decisão final junto ao solicitante, à Gerência vinculada e ao autor do parecer de Diretoria, quando identificado. |
| `FRONTEND_URL`                                  | Endereço da Intranet V2 usado nos links dos e-mails.                                                                       |

Os endereços nas listas podem ser separados por vírgula ou ponto e vírgula. A Gerência vinculada vem da mesma relação consultada no Oracle pelo fluxo de aprovação. Na Diretoria, o destinatário segue a presidência padrão do legado, de ID 94, com encaminhamento aos diretores ativos fora de férias quando a presidência está de férias.

- **Exportar CSV** usa `GET /v1/patrocinios/relatorios/csv`. Inclui todas as páginas dos resultados da última pesquisa aplicada, dentro do escopo do funcionário ativo, com limite de 10.000 linhas. Preserva as seis colunas do legado e exporta o CPF/CNPJ completo.
- **Baixar solicitação com anexos** em **Ver detalhes** está disponível para quem pode consultar a solicitação. O PDF reúne a solicitação em A4, os pareceres e aprovações em uma nova página, o histórico em ordem cronológica e os anexos registrados. A solicitação e os pareceres usam páginas de continuação quando o conteúdo ultrapassa o espaço disponível. O PDF combinado copia as páginas dos anexos e incorpora os campos preenchidos que têm aparência definida. Links interativos e anotações permanecem nos PDFs originais, disponíveis separadamente. O download mantém as restrições de dados financeiros do detalhe. A API também oferece a análise avulsa em `GET /v1/patrocinios/{id}/relatorios/{tipo}`.
- **Baixar Caderno do Conselho** aparece ao lado de **Exportar CSV** apenas para o Conselho quando o filtro **Pendente do Conselho** está selecionado. Reúne todas as propostas pendentes visíveis à sessão com capa, sumário paginado, separador por proposta, formulário, histórico e os anexos na ordem do legado: Ofício, Painel SISBR e Declaração de Utilidade Pública cadastrada. Aceita até 200 MiB somados de anexos. A rota é `GET /v1/patrocinios/relatorios/caderno-conselho`.

## Teste do fluxo completo no CMD

Use os cinco funcionários fictícios já cadastrados para o Reembolso pelo script `backend/intranet-api/scripts/reembolso-teste/cadastrar-perfis.sql`. O Patrocínio usa `FINANCEIRO.TESTE` como Marketing e `SUPERIOR.TESTE` como Conselho durante o teste. Mantenha as configurações de Oracle, SMB e Microsoft Graph no `.env` do backend e informe o endereço que vai receber os avisos em `EMAIL_DESTINO_TESTE`.

No primeiro CMD, inicie a API de teste.

```cmd
cd /d C:\intranet-v2\backend\intranet-api
node --import tsx scripts/patrocinio-teste/servidor.ts --oracle --mesmo-banco
```

No segundo CMD, inicie o frontend de teste.

```cmd
cd /d C:\intranet-v2\frontend\intranet-web
set "NEXT_PUBLIC_API_URL=http://127.0.0.1:3193"
npm run dev -- --hostname 127.0.0.1 --port 3192
```

1. Abra a [Solicitação de Patrocínio](http://127.0.0.1:3192/auth/solicitacao_patrocinio) e escolha **Solicitante**. Use um nome fantasia começando com **TESTE**, um documento fictício válido e PDFs fictícios para Ofício e Painel SISBR. Anote o número gerado.
2. Clique em **Abrir gerenciamento** e pesquise pelo número. Troque para **Gerência**, **Marketing** e **Diretoria**, nessa ordem, e encaminhe com um parecer por etapa. Informe o responsável pelo evento e as sugestões de participantes na Gerência e na Diretoria.
3. Como **Conselho**, devolva para **Solicitante**. Troque de perfil, abra o detalhe e use **Corrigir e reenviar**. Confira o retorno à Gerência e repita os encaminhamentos até o Conselho.
4. Como **Conselho**, aprove. Confira o histórico, os PDFs, os anexos e o CSV. Para testar reprovação, use outra solicitação.
5. Confira na caixa `EMAIL_DESTINO_TESTE` os avisos com prefixo `[TESTE]` e abra o link de uma mensagem para conferir o detalhe.

Os dados ficam no Oracle e no SMB. A API de teste limita o gerenciamento às solicitações abertas pelos cinco logins fictícios, inclusive em pesquisa, relatórios, anexos e pareceres.
