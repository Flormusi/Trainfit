import { Request, Response } from 'express';
import { PrismaClient, Role, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken'; // Ensure SignOptions is imported
import crypto from 'crypto';
import { EmailService } from '../services/emailService';

const prisma = new PrismaClient();

interface RegisterRequestBody {
  name: string;
  email: string;
  password: string;
  role: string;
  clientProfileName?: string;
  membershipTier?: string;
}

interface LoginRequestBody {
  email: string;
  password: string;
}

interface UpdateProfileRequestBody {
  name?: string;
}

const sendTokenResponse = (user: User, statusCode: number, res: Response): void => {
  const secret = process.env.JWT_SECRET;
  const expiresInOption: string = process.env.JWT_EXPIRE || '30d';

  if (!secret) {
    console.error('JWT_SECRET no definido.');
    res.status(500).json({ success: false, message: 'Error del servidor.' });
    return;
  }

  const jwtOptions: SignOptions = {
    expiresIn: expiresInOption as any, // Workaround: Type assertion
  };

  const token = jwt.sign({ id: user.id }, secret, jwtOptions);

  const cookieOptions = {
    expires: new Date(Date.now() + parseInt(expiresInOption) * 24 * 60 * 60 * 1000), // Assuming '30d' format, parse for cookie
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  };
  // A more robust way to handle cookie expiration based on expiresInOption:
  let cookieExpiresInMs;
  if (expiresInOption.endsWith('d')) {
    cookieExpiresInMs = parseInt(expiresInOption.replace('d', '')) * 24 * 60 * 60 * 1000;
  } else if (expiresInOption.endsWith('h')) {
    cookieExpiresInMs = parseInt(expiresInOption.replace('h', '')) * 60 * 60 * 1000;
  } else if (expiresInOption.endsWith('m')) {
    cookieExpiresInMs = parseInt(expiresInOption.replace('m', '')) * 60 * 1000;
  } else {
    cookieExpiresInMs = parseInt(expiresInOption) * 1000; 
  }

  const robustCookieOptions: any = {
    expires: new Date(Date.now() + cookieExpiresInMs),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    domain: 'localhost'
  };

  const { password, resetPasswordToken, resetPasswordExpire, ...userOutput } = user;

  res.status(statusCode).cookie('token', token, robustCookieOptions).json({
    success: true,
    token,
    user: userOutput,
  });
};

// REGISTER
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, role, clientProfileName, membershipTier } = req.body as RegisterRequestBody;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      res.status(400).json({ success: false, message: 'Email already registered' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userRole = role.toUpperCase() as Role;

    if (!Object.values(Role).includes(userRole)) {
      res.status(400).json({ success: false, message: 'Invalid role specified' });
      return;
    }

    const userData: any = {
      name,
      email,
      password: hashedPassword,
      role: userRole,
      hasCompletedOnboarding: false,
    };

    if (userRole === Role.CLIENT) {
      userData.clientProfile = {
        create: {
          name: clientProfileName || name,
          ...(membershipTier && { membershipTier }),
        },
      };
    }

    const user = await prisma.user.create({
      data: userData,
      include: { clientProfile: userRole === Role.CLIENT },
    });

    sendTokenResponse(user, 201, res);
  } catch (error: any) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

// LOGIN
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('Login request received:', req.body);
    const { email, password: plainPassword } = req.body as LoginRequestBody;
    console.log('Parsed credentials - email:', email);

    if (!email || !plainPassword) {
      console.log('Login attempt failed: Missing credentials');
      res.status(400).json({ success: false, message: 'Por favor, proporciona email y contraseña' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        role: true,
        hasCompletedOnboarding: true,
        password: true,
        name: true
      },
    });

    if (!user) {
      console.log('Login attempt failed: User not found -', email);
      res.status(401).json({ success: false, message: 'Credenciales inválidas', error: 'Usuario o contraseña incorrectos' });
      return;
    }

    const isMatch = await bcrypt.compare(plainPassword, user.password);
    if (!isMatch) {
      console.log('Login attempt failed: Invalid password for user -', email);
      res.status(401).json({ success: false, message: 'Credenciales inválidas', error: 'Usuario o contraseña incorrectos' });
      return;
    }
    console.log('Login successful for user:', email);

    const jwtSecret = process.env.JWT_SECRET;
    const jwtExpireOption: string = process.env.JWT_EXPIRE || '30d';

    if (!jwtSecret) {
      console.error('JWT_SECRET no está definido.');
      res.status(500).json({ message: 'Server config error' });
      return;
    }

    const jwtOptions: SignOptions = {
      expiresIn: jwtExpireOption as any, // Workaround: Type assertion
    };

    const token = jwt.sign({ id: user.id }, jwtSecret, jwtOptions);

    const { password, ...userData } = user;

    const cookieOptions = {
      expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 días
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
      domain: 'localhost'
    };

    res.status(200)
       .cookie('token', token, cookieOptions)
       .json({
         success: true,
         token,
         user: userData
       });
  } catch (error: any) {
    console.error('Login error:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      code: error.code,
      meta: error.meta
    });
    res.status(500).json({
      success: false,
      message: 'Error en el servidor. Por favor, inténtalo de nuevo más tarde.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// FORGOT PASSWORD
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  // Respuesta genérica: nunca revelamos si el email está registrado o no
  const genericResponse = {
    success: true,
    message: 'Si el email está registrado, vas a recibir un correo con instrucciones para restablecer tu contraseña.'
  };

  try {
    const { email } = req.body as { email: string };

    if (!email) {
      res.status(400).json({ success: false, message: 'El email es requerido' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      res.status(200).json(genericResponse);
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const resetPasswordExpire = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: hashedToken,
        resetPasswordExpire
      }
    });

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${rawToken}`;

    try {
      await EmailService.sendPasswordResetEmail({
        name: user.name || 'Usuario',
        email: user.email,
        resetUrl
      });
    } catch (emailError) {
      console.error('Error enviando email de recuperación de contraseña:', emailError);
    }

    res.status(200).json(genericResponse);
  } catch (error: any) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Error en el servidor. Por favor, inténtalo de nuevo más tarde.' });
  }
};

// RESET PASSWORD
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { resettoken } = req.params;
    const { password } = req.body as { password: string };

    if (!password || password.length < 6) {
      res.status(400).json({ success: false, message: 'La contraseña debe tener al menos 6 caracteres' });
      return;
    }

    const hashedToken = crypto.createHash('sha256').update(resettoken).digest('hex');

    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: hashedToken,
        resetPasswordExpire: { gt: new Date() }
      }
    });

    if (!user) {
      res.status(400).json({ success: false, message: 'El enlace de recuperación es inválido o expiró.' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpire: null
      }
    });

    res.status(200).json({ success: true, message: 'Contraseña actualizada correctamente.' });
  } catch (error: any) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Error en el servidor. Por favor, inténtalo de nuevo más tarde.' });
  }
};