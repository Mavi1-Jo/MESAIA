// tests/_utils/repoScan.ts
// Utilidades para escanear el repositorio y encontrar patrones

import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, relative } from "path";

export interface ScanResult {
  file: string;
  line: number;
  match: string;
}

/**
 * Escanea archivos buscando un patrón regex
 */
export async function scanForPattern(
  pattern: RegExp,
  directories: string[] = ["app", "lib"]
): Promise<ScanResult[]> {
  const results: ScanResult[] = [];
  const rootDir = process.cwd();

  for (const dir of directories) {
    const fullPath = join(rootDir, dir);
    if (!existsSync(fullPath)) continue;

    await scanDirectory(fullPath, pattern, results, rootDir);
  }

  return results;
}

/**
 * Escanea un directorio recursivamente
 */
async function scanDirectory(
  dirPath: string,
  pattern: RegExp,
  results: ScanResult[],
  rootDir: string,
  extensions: string[] = [".ts", ".tsx", ".js", ".jsx"]
): Promise<void> {
  try {
    const entries = readdirSync(dirPath);

    for (const entry of entries) {
      const fullPath = join(dirPath, entry);
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        // Ignorar node_modules, .next, etc.
        if (
          entry === "node_modules" ||
          entry === ".next" ||
          entry === ".git" ||
          entry.startsWith(".")
        ) {
          continue;
        }
        await scanDirectory(fullPath, pattern, results, rootDir, extensions);
      } else if (stat.isFile()) {
        const ext = entry.substring(entry.lastIndexOf("."));
        if (extensions.includes(ext)) {
          const relativePath = relative(rootDir, fullPath);
          const content = readFileSync(fullPath, "utf-8");
          const lines = content.split("\n");

          lines.forEach((line, index) => {
            if (pattern.test(line)) {
              results.push({
                file: relativePath,
                line: index + 1,
                match: line.trim(),
              });
            }
          });
        }
      }
    }
  } catch (error) {
    // Ignorar errores de permisos, etc.
  }
}

/**
 * Busca imports de un paquete específico
 */
export async function scanForImport(packageName: string): Promise<ScanResult[]> {
  const pattern = new RegExp(
    `(import|require|from)\\s+['"]${packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}['"]`,
    "i"
  );
  return scanForPattern(pattern);
}

/**
 * Busca archivos por patrón de nombre (glob-like)
 */
export async function scanForFilePattern(
  pattern: string
): Promise<string[]> {
  const results: string[] = [];
  const rootDir = process.cwd();

  // Convertir patrón glob simple a regex
  const regexPattern = pattern
    .replace(/\*\*/g, ".*")
    .replace(/\*/g, "[^/]*")
    .replace(/\//g, "[\\\\/]");

  const regex = new RegExp(regexPattern, "i");

  await scanFilesRecursive(rootDir, regex, results, rootDir);

  return results;
}

async function scanFilesRecursive(
  dirPath: string,
  pattern: RegExp,
  results: string[],
  rootDir: string
): Promise<void> {
  try {
    const entries = readdirSync(dirPath);

    for (const entry of entries) {
      const fullPath = join(dirPath, entry);
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        if (
          entry === "node_modules" ||
          entry === ".next" ||
          entry === ".git" ||
          entry.startsWith(".")
        ) {
          continue;
        }
        await scanFilesRecursive(fullPath, pattern, results, rootDir);
      } else if (stat.isFile()) {
        const relativePath = relative(rootDir, fullPath);
        if (pattern.test(relativePath.replace(/\\/g, "/"))) {
          results.push(relativePath);
        }
      }
    }
  } catch (error) {
    // Ignorar errores
  }
}

/**
 * Lee las líneas de un archivo
 */
export async function readFileLines(filePath: string): Promise<string[]> {
  const fullPath = join(process.cwd(), filePath);
  if (!existsSync(fullPath)) {
    return [];
  }
  const content = readFileSync(fullPath, "utf-8");
  return content.split("\n");
}


