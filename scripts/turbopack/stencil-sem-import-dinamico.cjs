// LOADER DO TURBOPACK para o Trimble Modus (componentes Stencil).
//
// O runtime do Stencil que vem em @trimble-oss/moduswebcomponents/components
// tem um import() dinâmico do modo "lazy load":
//     import(`./${bundleId}.entry.js...`)
// No build de custom elements (o que usamos) esse caminho nunca executa:
// loadModule() retorna antes, porque não há bundleId. Mas o Turbopack tenta
// resolvê-lo ao empacotar e falha com "Module not found: Can't resolve './'".
// (O webpack aceitava por causa dos comentários webpackInclude.)
//
// Aqui trocamos só esse import morto por Promise.resolve({}).
// Ligado em next.config.ts (turbopack.rules). Se uma versão nova do Modus
// mudar esse trecho, o loader não acha nada e o build volta a acusar o erro.

const IMPORT_LAZY = /import\(\s*(?:\/\*[\s\S]*?\*\/\s*)*`\.\/\$\{bundleId\}\.entry\.js[^`]*`\s*\)/g;

module.exports = function semImportDinamicoDoStencil(source) {
  return source.replace(IMPORT_LAZY, "Promise.resolve({})");
};
