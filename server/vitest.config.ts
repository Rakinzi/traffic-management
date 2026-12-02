import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20000,
    env: {
      JWT_SECRET: 'test-secret-test-secret-test-secret-123',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/fleet_test',
      NODE_ENV: 'test',
    },
  },
});
