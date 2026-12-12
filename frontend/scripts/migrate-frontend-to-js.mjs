// Run from frontend: node scripts/migrate-frontend-to-js.mjs
// Generates JS/JSX beside TS/TSX files. Originals are preserved.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const walk = (dir) => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, {withFileTypes:true}).flatMap((e) => {
  const p = path.join(dir,e.name);
  return e.isDirectory() ? walk(p) : e.isFile() ? [p] : [];
});

const files = ['src','test'].flatMap(walk).filter(p => /\.(ts|tsx)$/.test(p));
const outputs = files.map(file => {
  const target = file.replace(/\.tsx$/,'.jsx').replace(/\.ts$/,'.js');
  if (fs.existsSync(target)) throw new Error('Refusing to overwrite: ' + target);
  const result = ts.transpileModule(fs.readFileSync(file,'utf8'), {
    fileName:file, reportDiagnostics:true,
    compilerOptions:{
      target:ts.ScriptTarget.ES2022,
      module:ts.ModuleKind.ESNext,
      moduleResolution:ts.ModuleResolutionKind.Bundler,
      jsx:ts.JsxEmit.ReactJSX,
      esModuleInterop:true,
      allowJs:true
    }
  });
  const errors=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);
  if(errors.length) throw new Error(file + ': ' + errors.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')).join('\n'));
  return {file,target,text:result.outputText};
});

// All conversions are transpiled and collision-checked before any files are written.
for(const item of outputs){
  fs.mkdirSync(path.dirname(item.target),{recursive:true});
  fs.writeFileSync(item.target,item.text,'utf8');
}
console.log('Generated ' + outputs.length + ' JS/JSX files. Original TypeScript files preserved.');

// Extract safeRedirectTarget so Node's native test runner does not import a JSX module.
const auth='src/features/auth/AuthContext.jsx';
const test='test/utils.spec.js';
const redirect='src/lib/redirect.js';
if(fs.existsSync(auth)&&fs.existsSync(test)&&!fs.existsSync(redirect)){
  const source=fs.readFileSync(auth,'utf8');
  const ast=ts.createSourceFile(auth,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
  let node;
  for(const s of ast.statements){
    if(ts.isFunctionDeclaration(s)&&s.name?.text==='safeRedirectTarget'){node=s;break;}
    if(ts.isVariableStatement(s)&&s.declarationList.declarations.some(d=>ts.isIdentifier(d.name)&&d.name.text==='safeRedirectTarget')){node=s;break;}
  }
  if(node){
    fs.writeFileSync(redirect,node.getFullText(ast).trim()+'\n','utf8');
    const updatedAuth = "import { safeRedirectTarget } from '../../lib/redirect.js';\n"
      + source.replace(node.getFullText(ast),'\n')
      + '\nexport { safeRedirectTarget };\n';
    fs.writeFileSync(auth,updatedAuth,'utf8');
    const testSource=fs.readFileSync(test,'utf8');
    const updatedTest=testSource.replace(
      /from\s+(['"])\.\.\/src\/features\/auth\/AuthContext(?:\.jsx)?\1/,
      "from '../src/lib/redirect.js'"
    );
    fs.writeFileSync(test,updatedTest,'utf8');
    console.log('Extracted safeRedirectTarget for native Node tests.');
  } else {
    console.warn('safeRedirectTarget was not found; test import left unchanged.');
  }
}

// Add explicit extensions to relative imports for native Node ESM.
const jsFiles=[...walk('src'),...walk('test')].filter(p=>/\.(js|jsx)$/.test(p));
function resolveImport(file,spec){
  const base=path.resolve(path.dirname(file),spec);
  const candidates=[base,base+'.js',base+'.jsx',base+'.json',path.join(base,'index.js'),path.join(base,'index.jsx')];
  const hit=candidates.find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());
  return hit ? './'+path.relative(path.dirname(file),hit).split(path.sep).join('/') : null;
}
for(const file of jsFiles){
  let text=fs.readFileSync(file,'utf8');
  text=text.replace(/((?:from\s*|import\s*)['"])(\.\.?\/[^'"]+)(['"])/g,(all,a,s,z)=>{
    let v=s.replace(/\.tsx?$/,e=>e==='.tsx'?'.jsx':'.js');
    if(!/\.[A-Za-z0-9]+$/.test(v)){
      const resolved=resolveImport(file,v);
      if(resolved) v=resolved;
    }
    return a+v+z;
  });
  fs.writeFileSync(file,text,'utf8');
}

// JavaScript Vite config; retain the original TS config.
if(fs.existsSync('vite.config.ts')&&!fs.existsSync('vite.config.js')){
  const out=ts.transpileModule(fs.readFileSync('vite.config.ts','utf8'),{
    fileName:'vite.config.ts',
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}
  }).outputText;
  fs.writeFileSync('vite.config.js',out,'utf8');
}

const packagePath='package.json';
const pkg=JSON.parse(fs.readFileSync(packagePath,'utf8'));
pkg.scripts={...pkg.scripts,build:'vite build',test:'node --test'};
delete pkg.scripts.typecheck;
fs.writeFileSync(packagePath,JSON.stringify(pkg,null,2)+'\n','utf8');

console.log('Updated package scripts. No TS originals, configs, or dependencies were deleted.');
console.log('After reviewing the generated files, run: npm test; then npm run build.');
