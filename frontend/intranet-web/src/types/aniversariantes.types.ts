export interface Birthday {
  NOME: string;
  SETOR: string;
  RAMAL: string;
}

export interface MonthlyBirthday extends Birthday {
  DIA: number;
  MES: number;
}
