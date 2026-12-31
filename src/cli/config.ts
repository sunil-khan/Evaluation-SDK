import * as fs from "node:fs";
import * as path from "node:path";

/**
 * CLI configuration for evalkit.
 */
export interface CliConfig {
  /** Glob patterns or file paths for suite files. */
  suites: string[];
  /** Default reporter. Default: 'console'. */
  reporter?: "console" | "json" | undefined;
  /** Verbose console output. Default: false. */
  verbose?: boolean | undefined;
  /** Minimum pass rate (0..1). No default — unchecked unless set. */
  threshold?: number | undefined;
  /** JSON output file path. No default — stdout unless set. */
  output?: string | undefined;
  /** Fail on scorer errors. Default: false. */
  failOnError?: boolean | undefined;
  /** Path to baseline Report JSON for regression check. */
  baseline?: string | undefined;
  /** Maximum allowed pass rate drop before flagging regression (0..1). Default: 0. */
  regressionTolerance?: number | undefined;
}

/**
 * Resolved CLI configuration with all defaults applied.
 */
export interface ResolvedConfig {
  suites: string[];
  reporter: "console" | "json";
  verbose: boolean;
  threshold: number | undefined;
  output: string | undefined;
  failOnError: boolean;
  baseline: string | undefined;
  regressionTolerance: number | undefined;
}

/**
 * Type-safe config helper. Returns the config object unchanged.
 * Provides autocomplete when writing evalkit.config.ts.
 */
export function defineConfig(config: CliConfig): CliConfig {
  return config;
}

export interface ResolveOptions {
  /** Values loaded from the config file, if any. */
  fileConfig?: Partial<CliConfig> | undefined;
  flags?:
    | Partial<
        Pick<
          ResolvedConfig,
          | "reporter"
          | "verbose"
          | "threshold"
          | "output"
          | "failOnError"
          | "baseline"
          | "regressionTolerance"
        >
      >
    | undefined;
}

const CONFIG_FILENAMES = ["evalkit.config.ts", "evalkit.config.js"];

/**
 * Locates the config file. An explicit path must exist; otherwise the default
 * filenames are looked up in `cwd`, and undefined is returned if none exist.
 */
export function findConfigFile(cwd: string, configPath?: string): string | undefined {
  if (configPath) {
    const explicitPath = path.resolve(cwd, configPath);
    if (!fs.existsSync(explicitPath)) {
      throw new Error(`Config file not found: ${configPath}`);
    }
    return explicitPath;
  }

  for (const name of CONFIG_FILENAMES) {
    const fullPath = path.resolve(cwd, name);
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }
  return undefined;
}

/** True for a number in 0..1. NaN (e.g. from `--threshold abc`) is rejected. */
function isRate(value: number): boolean {
  return value >= 0 && value <= 1;
}

/**
 * Resolves CLI configuration from config file + CLI flags.
 * CLI flags take precedence over config file values.
 */
export function resolveConfig(options: ResolveOptions = {}): ResolvedConfig {
  const { fileConfig = {}, flags = {} } = options;

  // Validate merged values
  const reporter = flags.reporter ?? fileConfig.reporter ?? "console";
  if (reporter !== "console" && reporter !== "json") {
    throw new Error(`Unknown reporter "${reporter}". Available: console, json`);
  }

  const threshold = flags.threshold ?? fileConfig.threshold;
  if (threshold !== undefined && !isRate(threshold)) {
    throw new Error(`Threshold must be a number between 0 and 1. Got: ${threshold}`);
  }

  const regressionTolerance = flags.regressionTolerance ?? fileConfig.regressionTolerance;
  if (regressionTolerance !== undefined && !isRate(regressionTolerance)) {
    throw new Error(`Regression tolerance must be between 0 and 1. Got: ${regressionTolerance}`);
  }

  return {
    suites: fileConfig.suites ?? [],
    reporter,
    verbose: flags.verbose ?? fileConfig.verbose ?? false,
    threshold,
    output: flags.output ?? fileConfig.output,
    failOnError: flags.failOnError ?? fileConfig.failOnError ?? false,
    baseline: flags.baseline ?? fileConfig.baseline,
    regressionTolerance,
  };
}
