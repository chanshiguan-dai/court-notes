import fs from 'node:fs/promises';
import {build} from 'esbuild';
const result=await build({entryPoints:['main.tsx'],bundle:true,minify:true,format:'iife',jsx:'automatic',legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'},write:false});
const css=await fs.readFile('globals.css','utf8');
const js=result.outputFiles[0].text.replaceAll('</script','<\\/script');
await fs.writeFile('index.html','<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#202823"><title>场上手记 · Court Notes</title><style>'+css+'</style></head><body><div id="root"></div><script>'+js+'</script></body></html>');
