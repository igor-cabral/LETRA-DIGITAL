import { inControlWindow } from "./shared/rules.js";

export const $ = selector => document.querySelector(selector);
export const $$ = selector => [...document.querySelectorAll(selector)];

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value = "") => String(value).replace(/[&<>"']/g, char => ESCAPES[char]);

export const brDate = date => (date ? date.split("-").reverse().join("/") : "");

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export const clone = value => JSON.parse(JSON.stringify(value));

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Início da missa no relógio do aparelho (o celular e o projetor estão no fuso da paróquia). */
export const massStart = mass => new Date(`${mass.date}T${mass.time}:00`).getTime();

export const controlAvailable = mass => inControlWindow(massStart(mass));
