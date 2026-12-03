export interface AuthUser {
  username: string;
  nome_completo: string;
  department: string;
  physicalDeliveryOfficeName: string;
  email: string;
  ramal: string;
  grupos: string[];
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface LogoutResponse {
  message: string;
}