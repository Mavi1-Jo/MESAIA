#!/usr/bin/env node

/**
 * Script de verificación: No permite page.* dentro de app/api/**
 * 
 * Uso: npm run check:api
 * 
 * Falla si encuentra page.tsx, page.ts, page.jsx, o page.js dentro de app/api/**
 */

const fs = require('fs');
const path = require('path');

const API_DIR = path.join(process.cwd(), 'app', 'api');
const PAGE_PATTERNS = ['page.tsx', 'page.ts', 'page.jsx', 'page.js'];

/**
 * Busca recursivamente archivos page.* dentro de app/api/**
 */
function findPageFiles(dir, baseDir = dir) {
  const results = [];
  
  if (!fs.existsSync(dir)) {
    return results;
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = path.relative(baseDir, fullPath);

    if (entry.isDirectory()) {
      // Recursivamente buscar en subdirectorios
      results.push(...findPageFiles(fullPath, baseDir));
    } else if (entry.isFile()) {
      // Verificar si es un archivo page.*
      if (PAGE_PATTERNS.includes(entry.name)) {
        results.push({
          path: fullPath,
          relative: relativePath,
          name: entry.name
        });
      }
    }
  }

  return results;
}

/**
 * Función principal
 */
function main() {
  console.log('🔍 Verificando convenciones de rutas API...\n');

  // Buscar archivos page.* dentro de app/api/**
  const pageFiles = findPageFiles(API_DIR);

  if (pageFiles.length === 0) {
    console.log('✅ No se encontraron archivos page.* dentro de app/api/**');
    console.log('✅ Todas las rutas API siguen las convenciones correctas.\n');
    process.exit(0);
  }

  // Mostrar errores encontrados
  console.error('❌ ERROR: Se encontraron archivos page.* dentro de app/api/**\n');
  console.error('Las rutas API solo deben usar route.ts, nunca page.*\n');
  console.error('Archivos problemáticos:');
  
  pageFiles.forEach((file, index) => {
    console.error(`  ${index + 1}. ${file.relative}`);
    console.error(`     Path completo: ${file.path}`);
  });

  console.error('\n📖 Ver documentación: docs/CONVENCIONES_API.md');
  console.error('\n💡 Solución:');
  console.error('   - Mover estos archivos fuera de app/api/');
  console.error('   - O eliminarlos si no son necesarios');
  console.error('   - Si necesitas una página, créala en app/** (fuera de api)\n');

  process.exit(1);
}

// Ejecutar
main();



