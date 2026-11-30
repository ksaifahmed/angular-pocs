export interface User {
  id: number;
  name: string;
  email?: string;
  role: 'admin' | 'dev' | 'qa';
}

export interface Post {
  id: number;
  userId: number;
  title: string;
}
