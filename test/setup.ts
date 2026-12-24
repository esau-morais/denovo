import { mock } from 'bun:test'
import * as cloudflare from './cloudflare.ts'

mock.module('cloudflare:workers', () => cloudflare)
