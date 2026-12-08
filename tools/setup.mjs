// Registers a node canvas backend for the renderer's createCanvas().
import { createCanvas } from '@napi-rs/canvas';
globalThis.__makeCanvas = (w, h) => createCanvas(w, h);
