import fs from 'node:fs';
import path from 'node:path';
import { APP } from './env.ts';
export interface Member { id: string; name: string; role: string; duty: string; hue: number; shape: string; lead?: boolean; match: string[] }
export const crew: Member[] = JSON.parse(fs.readFileSync(path.join(APP, 'catalog/crew.json'), 'utf8'));
export const memberOf = (id: string) => crew.find((m) => m.id === id);
const md = (id: string) => fs.readFileSync(path.join(APP, 'catalog/crew', `${id}.md`), 'utf8').trim();
const prompts = new Map(crew.map((m) => [m.id, `${md(m.id)}\n\n${md('_shared')}`]));
export const promptOf = (id: string) => prompts.get(id)!;
