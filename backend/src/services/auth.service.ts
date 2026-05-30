import bcrypt from 'bcryptjs';
import { dataStore } from '../data/store';
import { User } from '../models';

export class AuthService {
  async login(username: string, password: string): Promise<{ user: User; token: string } | null> {
    const user = Array.from(dataStore.users.values()).find(u => u.username === username);
    if (!user) return null;

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) return null;

    const { generateToken } = await import('../middleware/auth');
    const token = generateToken({ id: user.id, username: user.username, role: user.role });

    return { user, token };
  }

  getUserById(id: string): User | undefined {
    return dataStore.users.get(id);
  }

  getAllUsers(): User[] {
    return Array.from(dataStore.users.values());
  }
}

export const authService = new AuthService();
