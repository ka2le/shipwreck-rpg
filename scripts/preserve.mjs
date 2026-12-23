// Capture the last reviewed build before making changes, without copying its older snapshots.
import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
import {build} from 'vite';
import { join, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
const [slug,...words] = process.argv.slice(2);
const title=words.join(' ').trim();
if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug||'')||!title) {
  throw Error('Use npm run preserve -- grove-v1 "First grove walk"');
}
const versions=JSON.parse(await readFile('site/reviews.json','utf8'));
if(versions.some(v=>v.slug===slug))throw Error('Choose a new revision name.');
if(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim())throw Error('Preserve the reviewed commit from a clean checkout before starting edits.');
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const target=join('public','reviews',slug);
await build();
await mkdir('public/reviews',{recursive:true});
await mkdir(target);
await cp('dist',target,{recursive:true,filter:f=>basename(f)!=='reviews'});
versions.unshift({slug,title,commit});
await writeFile('site/reviews.json',JSON.stringify(versions,null,2)+'\n');
console.log('Preserved',commit,'at /reviews/'+slug+'/');
