import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default defineConfig((env) =>
  mergeConfig(
    typeof viteConfig === 'function' ? viteConfig(env) : viteConfig,
    defineConfig({
      test: {
        exclude: [...configDefaults.exclude, 'SkillBridge-Internship-Update/**'],
        fileParallelism: false,
        maxWorkers: 1,
      },
    })
  )
);
