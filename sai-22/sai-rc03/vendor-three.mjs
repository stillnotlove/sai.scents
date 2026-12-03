import {mkdir,cp} from 'node:fs/promises';
await mkdir(new URL('./vendor/',import.meta.url),{recursive:true});
await cp(new URL('./node_modules/three/build/',import.meta.url),new URL('./vendor/',import.meta.url),{recursive:true});
await cp(new URL('./node_modules/three/LICENSE',import.meta.url),new URL('./vendor/LICENSE',import.meta.url));
console.log('Three.js vendor installed. Set three-src="/sai-update/vendor/three.module.js" on <sai-packaging>.');
