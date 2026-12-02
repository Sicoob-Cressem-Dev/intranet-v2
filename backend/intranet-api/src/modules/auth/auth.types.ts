export interface AuthUser {
  username: string;
  nome_completo: string;
  department: string;
  physicalDeliveryOfficeName: string;
  email: string;
  ramal: string;
  grupos: string[];
}

export interface AuthTokenPayload {
  sub: string;
  nome_completo: string;
  department: string;
  physicalDeliveryOfficeName: string;
  email: string;
  ramal: string;
  grupos: string[];
}