import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const fixNitroVite8Plugin = {
  name: "fix-nitro-vite8",
  config(config: any) {
    console.log("fixNitroVite8: config hook");
    return config;
  },
  configEnvironment(name: string, envConfig: any) {
    console.log(`fixNitroVite8: configEnvironment hook for ${name}`);
    if (envConfig && envConfig.build) {
      if (name === "nitro") {
        envConfig.build.rollupOptions = envConfig.build.rollupOptions || {};
        envConfig.build.rollupOptions.input =
          envConfig.build.rollupOptions.input || "src/server.ts";
        console.log(
          `fixNitroVite8: forced input for nitro environment in configEnvironment: ${envConfig.build.rollupOptions.input}`,
        );
      } else {
        const rolldownOptions = envConfig.build.rolldownOptions;
        if (rolldownOptions && rolldownOptions.input) {
          envConfig.build.rollupOptions = envConfig.build.rollupOptions || {};
          envConfig.build.rollupOptions.input = rolldownOptions.input;
          console.log(`fixNitroVite8: copied input to rollupOptions for ${name}`);
        }
      }
    }
  },
  configResolved(config: any) {
    console.log("fixNitroVite8: configResolved hook");
    if (config.environments) {
      for (const envName of Object.keys(config.environments)) {
        const env = config.environments[envName];
        if (envName === "nitro") {
          if (env.config && env.config.build) {
            env.config.build.rollupOptions = env.config.build.rollupOptions || {};
            env.config.build.rollupOptions.input =
              env.config.build.rollupOptions.input || "src/server.ts";
            console.log(
              `fixNitroVite8: forced input for nitro resolved environment: ${env.config.build.rollupOptions.input}`,
            );
          }
        } else {
          if (env && env.config && env.config.build) {
            const rolldownOptions = env.config.build.rolldownOptions;
            if (rolldownOptions && rolldownOptions.input) {
              env.config.build.rollupOptions = env.config.build.rollupOptions || {};
              env.config.build.rollupOptions.input = rolldownOptions.input;
              console.log(`fixNitroVite8: resolved copy input to rollupOptions for ${envName}`);
            }
          }
        }
      }
    }
  },
};

export default defineConfig({
  plugins: [fixNitroVite8Plugin],
  vite: {
    define: {
      "process.env": "{}",
    },
  },
  tanstackStart: {
    prerender: {
      enabled: true,
    },
    pages: [
      {
        path: "/",
      },
    ],
  },
});
