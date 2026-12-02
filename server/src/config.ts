import 'dotenv/config';
import { z } from 'zod';

const DEFAULT_ADMIN_PASSWORD = 'change-me-now';

const schema = z
  .object({
    PORT: z.coerce.number().default(4000),
    MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/fleet_logbook'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    NODE_ENV: z.string().default('development'),
    ADMIN_USERNAME: z.string().default('admin'),
    ADMIN_PASSWORD: z.string().default(DEFAULT_ADMIN_PASSWORD),
    ADMIN_NAME: z.string().default('Platform Admin'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && (env.ADMIN_PASSWORD === DEFAULT_ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12)) {
      ctx.addIssue({
        code: 'custom',
        path: ['ADMIN_PASSWORD'],
        message: 'ADMIN_PASSWORD must be set to a non-default value of at least 12 characters in production',
      });
    }
  });

export function loadConfig(source: NodeJS.ProcessEnv | Record<string, string | undefined>) {
  const env = schema.parse(source);
  return {
    port: env.PORT,
    mongoUri: env.MONGODB_URI,
    jwtSecret: env.JWT_SECRET,
    isProd: env.NODE_ENV === 'production',
    cookieSecure: env.NODE_ENV === 'production',
    adminSeed: {
      username: env.ADMIN_USERNAME,
      password: env.ADMIN_PASSWORD,
      name: env.ADMIN_NAME,
    },
  };
}

export const config = loadConfig(process.env);
