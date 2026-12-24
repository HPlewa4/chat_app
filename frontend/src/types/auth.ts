export interface AuthResponse {
  message: string;
  username: string;
  email: string;
  id?: string;
  profile_pic?: string;
  token: string;
}