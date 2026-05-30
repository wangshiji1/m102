import { Router, Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    const result = await authService.login(username, password);

    if (!result) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    res.json({
      token: result.token,
      user: {
        id: result.user.id,
        username: result.user.username,
        email: result.user.email,
        role: result.user.role
      }
    });
  } catch (error) {
    res.status(500).json({ error: '登录失败' });
  }
});

router.get('/profile', authenticate, (req: AuthRequest, res: Response) => {
  const user = authService.getUserById(req.user!.id);
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }
  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  });
});

router.post('/logout', authenticate, (req: Request, res: Response) => {
  res.json({ message: '登出成功' });
});

export default router;
