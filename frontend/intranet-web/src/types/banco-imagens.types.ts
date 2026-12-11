export type Categoria = {
    ID_CATEGORIA: number;
    NM_CATEGORIA: string;
    ST_ATIVO: string;
};

export type Imagem = {
    ID_IMAGEM: number;
    ID_CATEGORIA: number | null;
    NM_CATEGORIA: string | null;
    NM_TITULO: string;
    DS_DESCRICAO: string | null;
    DS_PALAVRAS_CHAVE: string | null;
    DS_INSTRUCOES_USO: string | null;
    NM_ARQUIVO: string;
    TP_MIME: string;
    DS_EXTENSAO: string | null;
    NR_TAMANHO_BYTES: number | null;
    NR_LARGURA: number | null;
    NR_ALTURA: number | null;
    TP_ORIENTACAO: string | null;
    ST_ATIVO: "S" | "N";
    ST_DESTAQUE: "S" | "N";
    DT_INICIO: string | null;
    DT_FIM: string | null;
    QTD_DOWNLOADS: number;
};

export type Filtros = {
    busca: string;
    idCategoria: string;
    orientacao: string;
    status: string;
    destaque: string;
    ordenacao: string;
    pagina: number;
};

export type Lista = {
    items: Imagem[];
    pagination: {
        pagina: number;
        limite: number;
        total: number;
        totalPaginas: number;
        temAnterior: boolean;
        temProxima: boolean;
    };
};
