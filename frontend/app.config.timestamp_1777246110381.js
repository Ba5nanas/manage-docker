// app.config.ts
import { defineConfig } from "@tanstack/start/config";
import { TanStackStartVite } from "@tanstack/start-vite-plugin";
import tsConfigPaths from "vite-tsconfig-paths";
var app_config_default = defineConfig({
  vite: {
    plugins: [
      TanStackStartVite(),
      tsConfigPaths({
        projects: ["./tsconfig.json"]
      })
    ]
  }
});
export {
  app_config_default as default
};
