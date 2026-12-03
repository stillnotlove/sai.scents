const fs = require('fs');
const path = require('path');
const src=path.resolve(__dirname,'../public');
const dest=path.resolve(__dirname,'../dist');
if(!fs.existsSync(path.join(src,'index.html')) || !fs.existsSync(path.join(src,'app.js')) || !fs.existsSync(path.join(src,'styles.css'))) throw new Error('Missing core site files');
fs.rmSync(dest,{recursive:true,force:true});
fs.cpSync(src,dest,{recursive:true});
console.log('SAI static site built to dist/');

// Ship Three.js locally in the published build; CSS fallback remains usable without it.
const three=path.resolve(__dirname,'../node_modules/three');
const vendor=path.join(dest,'packaging/vendor');
if(fs.existsSync(path.join(three,'build/three.module.js'))){
  fs.mkdirSync(vendor,{recursive:true});
  for(const file of ['three.module.js','three.core.js'])fs.copyFileSync(path.join(three,'build',file),path.join(vendor,file));
  fs.copyFileSync(path.join(three,'LICENSE'),path.join(vendor,'LICENSE'));
  console.log('Three.js bundled locally.');
}else console.warn('Three.js dependency not installed: CSS 3D fallback only (npm install for WebGL).');
