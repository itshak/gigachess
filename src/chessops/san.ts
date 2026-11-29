// src/baseline/san.ts — baseline-exact SAN API (ADR-014): position-first
// signatures, `parseSan` returns `Move | undefined`.
import type { Position } from "./chess.js";
import type { Move } from "./types.js";
import { isDrop } from "./types.js";
import { nativeMove, nativeWord, nativePosition } from "./nativeBridge.js";

export const makeSan = (pos: Position, move: Move): string => {
  if (isDrop(move)) throw new Error("Drops are not supported in standard chess");
  const native=pos[nativePosition](),word=nativeWord(move);
  if(native&&native.isLegal(word))return native.toSan(word);
  throw Error("Illegal move or non-playable setup");
};

export const makeSanAndPlay = (pos: Position, move: Move): string => {
  const san = makeSan(pos, move);
  pos.play(move);
  return san;
};

export const makeSanVariation = (pos: Position, variation: Move[]): string => {
  const clone = pos.clone();
  const parts: string[] = [];
  for (const move of variation) {
    if (isDrop(move)) throw new Error("Drops are not supported in standard chess");
    parts.push(makeSan(clone, move));
    clone.play(move);
  }
  return parts.join(" ");
};

export const parseSan = (pos: Position, san: string): Move | undefined => {
  const native=pos[nativePosition]();
  if(native){const word=native.parseSan(san,false);if(word!==null&&word!==65535)return nativeMove(word);}
  return undefined;
};
