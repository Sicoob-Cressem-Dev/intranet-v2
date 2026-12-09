DECLARE
  c_setor_ti CONSTANT DBACRESSEM.SETOR_SICOOB_CRESSEM.ID_SETOR%TYPE := 30;
  c_setor_diretoria CONSTANT DBACRESSEM.SETOR_SICOOB_CRESSEM.ID_SETOR%TYPE := 36;
  v_cargo_gerencia NUMBER;
  v_cargo_superior NUMBER;
  v_cargo_diretoria NUMBER;
  v_id_diretor NUMBER;
  v_id_superior NUMBER;
  v_id_gerente NUMBER;
  v_id_solicitante NUMBER;
  v_id_financeiro NUMBER;
  v_total_setores NUMBER;

  FUNCTION cadastrar_perfil(
    p_perfil IN VARCHAR2,
    p_cpf IN VARCHAR2,
    p_numero IN NUMBER,
    p_cargo IN NUMBER DEFAULT NULL,
    p_gerencia IN NUMBER DEFAULT NULL,
    p_setor IN DBACRESSEM.SETOR_SICOOB_CRESSEM.ID_SETOR%TYPE DEFAULT c_setor_ti
  ) RETURN NUMBER IS
    v_login VARCHAR2(30) := p_perfil || '.TESTE';
    v_id NUMBER;
    v_duplicados NUMBER;
  BEGIN
    SELECT COUNT(*) INTO v_duplicados
    FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM
    WHERE UPPER(TRIM(NM_LOGIN)) = v_login
       OR REGEXP_REPLACE(NR_CPF, '[^0-9]', '') = p_cpf;

    IF v_duplicados > 0 THEN
      RAISE_APPLICATION_ERROR(-20001, 'Login ou CPF ja cadastrado para ' || v_login);
    END IF;

    INSERT INTO DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM (
      NM_FUNCIONARIO, NM_LOGIN, DT_NASCIMENTO, ID_SETOR, ID_CARGO,
      SN_ATIVO, CD_GERENCIA, NR_CPF, NR_RG, NR_CELULAR, SEXO,
      DT_ADMISSAO, NR_CONTA_CORRENTE
    ) VALUES (
      'TESTE REEMBOLSO ' || p_perfil, v_login, DATE '1990-01-01', p_setor, p_cargo,
      1, p_gerencia, p_cpf, LPAD(p_numero, 9, '0'), LPAD(p_numero, 11, '0'), 'M',
      DATE '2000-01-01', LPAD(p_numero, 10, '0')
    )
    RETURNING ID_FUNCIONARIO INTO v_id;

    RETURN v_id;
  END cadastrar_perfil;
BEGIN
  SAVEPOINT cadastrar_perfis_reembolso;

  SELECT COUNT(DISTINCT ID_SETOR) INTO v_total_setores
  FROM DBACRESSEM.SETOR_SICOOB_CRESSEM
  WHERE ID_SETOR IN (c_setor_ti, c_setor_diretoria);

  IF v_total_setores <> 2 THEN
    RAISE_APPLICATION_ERROR(-20000, 'Confira se os setores de TI (30) e Diretoria (36) existem.');
  END IF;

  SELECT MIN(CASE WHEN nivel = 'GERENCIA' THEN ID_CARGO END),
         MIN(CASE WHEN nivel LIKE 'GERENCIA%SUPERIOR%' THEN ID_CARGO END),
         MIN(CASE WHEN nivel = 'DIRETORIA' THEN ID_CARGO END)
    INTO v_cargo_gerencia, v_cargo_superior, v_cargo_diretoria
  FROM (
    SELECT ID_CARGO,
           TRANSLATE(UPPER(TRIM(NM_NIVEL)), 'ÁÀÂÃÉÊÍÓÔÕÚÇ', 'AAAAEEIOOOUC') AS nivel
    FROM DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM
    WHERE SN_ATIVO = 1
  );

  IF v_cargo_gerencia IS NULL OR v_cargo_diretoria IS NULL THEN
    RAISE_APPLICATION_ERROR(-20002, 'Cadastre cargos ativos de Gerencia e Diretoria antes de prosseguir.');
  END IF;

  v_id_diretor := cadastrar_perfil(
    'DIRETOR', '98049487296', 5, v_cargo_diretoria, p_setor => c_setor_diretoria
  );
  v_id_superior := cadastrar_perfil(
    'SUPERIOR', '91308457189', 4, COALESCE(v_cargo_superior, v_cargo_gerencia), v_id_diretor
  );
  v_id_gerente := cadastrar_perfil('GERENTE', '90756284392', 3, v_cargo_gerencia, v_id_superior);
  v_id_solicitante := cadastrar_perfil('SOLICITANTE', '52998224725', 1, NULL, v_id_gerente);
  v_id_financeiro := cadastrar_perfil('FINANCEIRO', '80573369437', 2);

  DBMS_OUTPUT.PUT_LINE(
    'Perfis preparados. IDs do solicitante e financeiro: ' || v_id_solicitante || ', ' || v_id_financeiro
  );
EXCEPTION
  WHEN OTHERS THEN
    ROLLBACK TO cadastrar_perfis_reembolso;
    RAISE;
END;
/

SELECT f.NM_LOGIN, f.ID_FUNCIONARIO, f.ID_SETOR, f.SN_ATIVO, c.NM_NIVEL, ger.NM_LOGIN AS LOGIN_GERENCIA
FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
LEFT JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = f.ID_CARGO
LEFT JOIN DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM ger ON ger.ID_FUNCIONARIO = f.CD_GERENCIA
WHERE UPPER(TRIM(f.NM_LOGIN)) IN (
  'SOLICITANTE.TESTE', 'FINANCEIRO.TESTE', 'GERENTE.TESTE', 'SUPERIOR.TESTE', 'DIRETOR.TESTE'
)
ORDER BY f.NM_LOGIN;

-- Confira os cinco registros ativos e a cadeia. Use a mesma sessao, com autocommit desligado.
-- COMMIT;
-- ROLLBACK;
