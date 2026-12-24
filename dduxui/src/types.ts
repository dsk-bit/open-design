import type { Fit, Tokens } from '../shared/tokens.ts';
export interface Group { id: string; code: string; label: string; desc: string; hue: number }
export interface Template { id: string; group: string; title: string; use: string; name: string; kind: 'page' | 'deck' | 'motion'; platform: 'desktop' | 'mobile'; fit: Fit; map: Record<string, string>; colors: string[]; bytes: number; online: boolean; thumb: boolean; entry: string; guide: boolean; draft?: boolean; at?: number }
export interface Theme { id: string; name: string; group: string; desc: string; dark: boolean; swatch: string[]; tokens: Tokens }
export interface Standard { id: string; name: string; theme: string; overrides: Tokens; templates: string[]; rules: string; created: number; updated: number }
export interface Project { id: string; name: string; path: string; standard: string | null; installed: number | null; exists: boolean }
export interface Member { id: string; name: string; role: string; duty: string; hue: number; shape: string; lead?: boolean; match: string[] }
export interface Engine { want: 'auto' | 'api' | 'claude-code'; use: 'api' | 'claude-code' | null; checked: boolean; api: boolean; model: string; claudeCode: { version: string | null; loggedIn: boolean }; effort: string }
export interface Step { id: string; label: string; state: 'running' | 'done' | 'error'; member: string }
export interface Made { kind: 'draft' | 'standard'; id: string; title: string }
export interface Message { id: string; role: 'user' | 'assistant' | 'event'; text: string; created: number; meta: { member?: string; steps?: Step[]; made?: Made[]; actions?: string[]; error?: string | null; model?: string; usage?: { input: number; output: number }; ms?: number } }
export interface Action { id: string; member: string; reason: string; projectName?: string; status: 'pending' | 'writing' | 'done' | 'declined' | 'failed'; result: { written?: number; backup?: string | null; error?: string } | null; files: { path: string; content: string; state?: 'new' | 'changed' | 'same' }[] }
export interface Live { id: string; member: string; text: string; steps: Step[]; made: Made[]; started: number }
export interface Chat { id: string; title: string; member: string; project: string | null; standard: string; updated: number; messages: Message[]; actions: Action[]; live: Live | null }
export interface PlanFile { path: string; bytes: number; state: 'new' | 'changed' | 'same' }
