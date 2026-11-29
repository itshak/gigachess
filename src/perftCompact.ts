// Compact standard-chess perft (MIT GigaChess).
// Six shared role masks, two color masks; 64B bitboard payload per depth.
// Private depth-scoped scratch, never exposes hashless positions.
import type { Position } from "./types.js";
import type { SquareSet } from "./squareSet.js";
import { Color } from "./types.js";
import * as a from "./attacks.js";
import { popcountParts } from "./squareSet.js";
import { CASTLE_CLEAR_STD, getCastlingMask } from "./castling.js";
const P = 0, N = 2, B = 4, R = 6, Q = 8, K = 10, W = 12, BLACK = 14;
const FILE_A = 0x01010101, FILE_H = 0x80808080;
const bitLo = Int32Array.from({ length: 64 }, (_, s) => s < 32 ? 1 << s : 0);
const bitHi = Int32Array.from({ length: 64 }, (_, s) => s >= 32 ? 1 << (s - 32) : 0);
export const rookRay = a.emptyRookRays;
export const bishopRay = a.emptyBishopRays;
const CASTLE = 1 << 19, EP = 1 << 20;
type State = { bb: Int32Array; king: Int8Array; turn: number; ep: number; rights: number };
type AttackMasks = {pLo:number;pHi:number;nLo:number;nHi:number;kLo:number;kHi:number;bLo:number;bHi:number;rLo:number;rHi:number;qLo:number;qHi:number};
function state(): State { return { bb: new Int32Array(16), king: new Int8Array(2), turn: 0, ep: -1, rights: 0 }; }
function first(lo: number, hi: number) { return lo !== 0 ? 31 - Math.clz32(lo & -lo) : hi !== 0 ? 63 - Math.clz32(hi & -hi) : -1; }
// Six shared role masks plus two color masks; no combined occupancy stored.
function roleWord(bb: Int32Array, colorOffset: number, index: number) {
    return bb[index] & bb[W + colorOffset / 6 + (index & 1)];
}
function attacked(bb: Int32Array, target: number, enemy: number, occ: SquareSet, removedPawnLo = 0, removedPawnHi = 0) {
    const enemyLo = bb[W + enemy / 6], enemyHi = bb[W + enemy / 6 + 1];
    const p = a.pawnAttacks((1 - enemy / 12) as Color, target), n = a.knightAttacks(target), k = a.kingAttacks(target);
    if (((p.lo & (bb[P] & enemyLo) & ~removedPawnLo) | (p.hi & (bb[P + 1] & enemyHi) & ~removedPawnHi) |
        (n.lo & (bb[N] & enemyLo)) | (n.hi & (bb[N + 1] & enemyHi)) | (k.lo & (bb[K] & enemyLo)) | (k.hi & (bb[K + 1] & enemyHi))) !== 0)
        return true;
    const bLo = (bb[B] & enemyLo) | (bb[Q] & enemyLo), bHi = (bb[B + 1] & enemyHi) | (bb[Q + 1] & enemyHi);
    const br = bishopRay[target];
    if (((br.lo & bLo) | (br.hi & bHi)) !== 0) {
        const d = a.bishopAttacks(target, occ);
        if (((d.lo & bLo) | (d.hi & bHi)) !== 0)
            return true;
    }
    const rLo = (bb[R] & enemyLo) | (bb[Q] & enemyLo), rHi = (bb[R + 1] & enemyHi) | (bb[Q + 1] & enemyHi);
    const rr = rookRay[target];
    if (((rr.lo & rLo) | (rr.hi & rHi)) !== 0) {
        const d = a.rookAttacks(target, occ);
        if (((d.lo & rLo) | (d.hi & rHi)) !== 0)
            return true;
    }
    return false;
}
function attackedMasks(m: AttackMasks, target: number, us: number, occ: SquareSet, removedPawnLo = 0, removedPawnHi = 0) {
    const p = a.pawnAttacks(us as Color, target), n = a.knightAttacks(target), k = a.kingAttacks(target);
    if (((p.lo & m.pLo & ~removedPawnLo) | (p.hi & m.pHi & ~removedPawnHi) |
        (n.lo & m.nLo) | (n.hi & m.nHi) | (k.lo & m.kLo) | (k.hi & m.kHi)) !== 0)
        return true;
    const bLo = m.bLo | m.qLo, bHi = m.bHi | m.qHi;
    const br = bishopRay[target];
    if (((br.lo & bLo) | (br.hi & bHi)) !== 0) {
        const d = a.bishopAttacks(target, occ);
        if (((d.lo & bLo) | (d.hi & bHi)) !== 0)
            return true;
    }
    const rLo = m.rLo | m.qLo, rHi = m.rHi | m.qHi;
    const rr = rookRay[target];
    if (((rr.lo & rLo) | (rr.hi & rHi)) !== 0) {
        const d = a.rookAttacks(target, occ);
        if (((d.lo & rLo) | (d.hi & rHi)) !== 0)
            return true;
    }
    return false;
}
function generate(s: State, out: Uint32Array | null) {
    const bb = s.bb, us = s.turn, own = us * 12, enemy = 12 - own, ownOcc = W + us * 2, enemyOcc = W + (1 - us) * 2;
    const ownLo = bb[ownOcc], ownHi = bb[ownOcc + 1], enemyLo = bb[enemyOcc], enemyHi = bb[enemyOcc + 1];
    const occ = { lo: ownLo | enemyLo, hi: ownHi | enemyHi }, ks = s.king[us];
    const masks={pLo:bb[P]&enemyLo,pHi:bb[P+1]&enemyHi,nLo:bb[N]&enemyLo,nHi:bb[N+1]&enemyHi,kLo:bb[K]&enemyLo,kHi:bb[K+1]&enemyHi,bLo:bb[B]&enemyLo,bHi:bb[B+1]&enemyHi,rLo:bb[R]&enemyLo,rHi:bb[R+1]&enemyHi,qLo:bb[Q]&enemyLo,qHi:bb[Q+1]&enemyHi};
    const pa = a.pawnAttacks(us as Color, ks), na = a.knightAttacks(ks), ka = a.kingAttacks(ks);
    let checkLo = (pa.lo & (bb[P] & enemyLo)) | (na.lo & (bb[N] & enemyLo)) | (ka.lo & (bb[K] & enemyLo));
    let checkHi = (pa.hi & (bb[P + 1] & enemyHi)) | (na.hi & (bb[N + 1] & enemyHi)) | (ka.hi & (bb[K + 1] & enemyHi));
    // One empty-ray traversal simultaneously finds direct sliding checks and absolute pins.
    let candLo = (rookRay[ks].lo & ((bb[R] & enemyLo) | (bb[Q] & enemyLo))) | (bishopRay[ks].lo & ((bb[B] & enemyLo) | (bb[Q] & enemyLo)));
    let candHi = (rookRay[ks].hi & ((bb[R + 1] & enemyHi) | (bb[Q + 1] & enemyHi))) | (bishopRay[ks].hi & ((bb[B + 1] & enemyHi) | (bb[Q + 1] & enemyHi)));
    let pinLo = 0, pinHi = 0;
    for (let half = 0; half < 2; half++) {
        let bits = half === 0 ? candLo : candHi;
        while (bits !== 0) {
            const lsb = bits & -bits, from = half * 32 + 31 - Math.clz32(lsb);
            bits &= bits - 1;
            const bt = a.between(ks, from), bl = bt.lo & occ.lo, bh = bt.hi & occ.hi;
            if ((bl | bh) === 0) {
                if (half === 0)
                    checkLo |= lsb;
                else
                    checkHi |= lsb;
            }
            else if ((bl === 0 || bh === 0) && (((bl | bh) & ((bl | bh) - 1)) === 0)) {
                pinLo |= bl & ownLo;
                pinHi |= bh & ownHi;
            }
        }
    }
    let count = 0;
    const ko = { lo: occ.lo & ~bitLo[ks], hi: occ.hi & ~bitHi[ks] };
    let kl = ka.lo & ~ownLo, kh = ka.hi & ~ownHi;
    for (let half = 0; half < 2; half++) {
        let bits = half === 0 ? kl : kh;
        while (bits !== 0) {
            const to = half * 32 + 31 - Math.clz32(bits & -bits);
            bits &= bits - 1;
            if (!attackedMasks(masks, to, us, ko)) {
                if (out)
                    out[count] = ks | (to << 6) | (5 << 16);
                count++;
            }
        }
    }
    // Standard castling only. With king not in check, the removed-king
    // occupancy safely tests transit and destination; rook is still on edge.
    if ((checkLo | checkHi) === 0 && ks === (us ? 60 : 4)) {
        const offset = us ? 56 : 0, rights = s.rights >> (us * 2), occupied = us ? occ.hi : occ.lo, rooks = (bb[R + us] & (us ? ownHi : ownLo));
        if ((rights & 1) && (rooks & (1 << ((offset + 7) & 31))) && !(occupied & (0x60 << (us ? 24 : 0))) &&
            !attackedMasks(masks, offset + 5, us, ko) && !attackedMasks(masks, offset + 6, us, ko)) {
            if (out)
                out[count] = ks | ((offset + 6) << 6) | (5 << 16) | CASTLE;
            count++;
        }
        if ((rights & 2) && (rooks & (1 << (offset & 31))) && !(occupied & (0x0e << (us ? 24 : 0))) &&
            !attackedMasks(masks, offset + 3, us, ko) && !attackedMasks(masks, offset + 2, us, ko)) {
            if (out)
                out[count] = ks | ((offset + 2) << 6) | (5 << 16) | CASTLE;
            count++;
        }
    }
    let maskLo = ~ownLo, maskHi = ~ownHi;
    if ((checkLo | checkHi) !== 0) {
        if ((checkLo !== 0 && checkHi !== 0) || ((checkLo | checkHi) & ((checkLo | checkHi) - 1)) !== 0)
            return count;
        const c = first(checkLo, checkHi), bt = a.between(ks, c);
        maskLo &= bt.lo | checkLo;
        maskHi &= bt.hi | checkHi;
    }
    // Parallel pawn counting for unpinned ordinary moves. Check mask applies
    // after calculating both push steps. Pinned pawns handled individually.
    let pl = (bb[P] & ownLo), ph = (bb[P + 1] & ownHi);
    if (!out) {
        const l = pl & ~pinLo, h = ph & ~pinHi;
        let oneLo, oneHi, twoLo, twoHi, leftLo, leftHi, rightLo, rightHi;
        const westL = l & ~FILE_A, westH = h & ~FILE_A, eastL = l & ~FILE_H, eastH = h & ~FILE_H;
        if (us === 0) {
            oneLo = (l << 8) & ~occ.lo;
            oneHi = ((h << 8) | (l >>> 24)) & ~occ.hi;
            twoLo = ((oneLo & 0x00ff0000) << 8) & ~occ.lo;
            twoHi = 0;
            leftLo = (westL << 7) & enemyLo;
            leftHi = ((westH << 7) | (westL >>> 25)) & enemyHi;
            rightLo = (eastL << 9) & enemyLo;
            rightHi = ((eastH << 9) | (eastL >>> 23)) & enemyHi;
        }
        else {
            oneLo = ((l >>> 8) | (h << 24)) & ~occ.lo;
            oneHi = (h >>> 8) & ~occ.hi;
            twoLo = 0;
            twoHi = ((oneHi & 0xff00) >>> 8) & ~occ.hi;
            leftLo = ((westL >>> 9) | (westH << 23)) & enemyLo;
            leftHi = (westH >>> 9) & enemyHi;
            rightLo = ((eastL >>> 7) | (eastH << 25)) & enemyLo;
            rightHi = (eastH >>> 7) & enemyHi;
        }
        oneLo &= maskLo;
        oneHi &= maskHi;
        twoLo &= maskLo;
        twoHi &= maskHi;
        leftLo &= maskLo;
        leftHi &= maskHi;
        rightLo &= maskLo;
        rightHi &= maskHi;
        count += popcountParts(oneLo, oneHi) + popcountParts(twoLo, twoHi) + popcountParts(leftLo, leftHi) + popcountParts(rightLo, rightHi);
        if (us === 0 && (h & 0xff0000))
            count += 3 * (popcountParts(0, oneHi & 0xff000000) + popcountParts(0, leftHi & 0xff000000) + popcountParts(0, rightHi & 0xff000000));
        if (us === 1 && (l & 0xff00))
            count += 3 * (popcountParts(oneLo & 255, 0) + popcountParts(leftLo & 255, 0) + popcountParts(rightLo & 255, 0));
        pl &= pinLo;
        ph &= pinHi;
    }
    const step = us ? -8 : 8;
    for (let half = 0; half < 2; half++) {
        let bits = half === 0 ? pl : ph;
        while (bits !== 0) {
            const lsb = bits & -bits, from = half * 32 + 31 - Math.clz32(lsb);
            bits &= bits - 1;
            const pat = a.pawnAttacks(us as Color, from);
            let dl = pat.lo & enemyLo, dh = pat.hi & enemyHi;
            const one = from + step;
            if (((bitLo[one] & occ.lo) | (bitHi[one] & occ.hi)) === 0) {
                dl |= bitLo[one];
                dh |= bitHi[one];
                if ((from >> 3) === (us ? 6 : 1)) {
                    const two = one + step;
                    if (((bitLo[two] & occ.lo) | (bitHi[two] & occ.hi)) === 0) {
                        dl |= bitLo[two];
                        dh |= bitHi[two];
                    }
                }
            }
            dl &= maskLo;
            dh &= maskHi;
            if ((lsb & (half === 0 ? pinLo : pinHi)) !== 0) {
                const idx = ks * 64 + from;
                dl &= a.LINE_RAY_LO[idx];
                dh &= a.LINE_RAY_HI[idx];
            }
            const promotes = (from >> 3) === (us ? 1 : 6);
            if (!out)
                count += popcountParts(dl, dh) * (promotes ? 4 : 1);
            else
                for (let h = 0; h < 2; h++) {
                    let ts = h === 0 ? dl : dh;
                    while (ts) {
                        const to = h * 32 + 31 - Math.clz32(ts & -ts);
                        ts &= ts - 1;
                        const word = from | (to << 6);
                        if (promotes) {
                            for (let p = 1; p <= 4; p++)
                                out[count++] = word | (p << 12);
                        }
                        else
                            out[count++] = word;
                    }
                }
        }
    }
    // EP is exceptional: test king safety after both pawns disappear from
    // their origin squares, excluding the removed enemy pawn from attack tests.
    if (s.ep >= 0) {
        const ep = s.ep, cap = ep - step, orig = a.pawnAttacks((1 - us) as Color, ep);
        let el = orig.lo & (bb[P] & ownLo), eh = orig.hi & (bb[P + 1] & ownHi);
        for (let half = 0; half < 2; half++) {
            let bits = half === 0 ? el : eh;
            while (bits) {
                const from = half * 32 + 31 - Math.clz32(bits & -bits);
                bits &= bits - 1;
                const eo = { lo: (occ.lo & ~(bitLo[from] | bitLo[cap])) | bitLo[ep], hi: (occ.hi & ~(bitHi[from] | bitHi[cap])) | bitHi[ep] };
                if (!attackedMasks(masks, ks, us, eo, bitLo[cap], bitHi[cap])) {
                    if (out)
                        out[count] = from | (ep << 6) | EP;
                    count++;
                }
            }
        }
    }
    for (let role = 1; role <= 4; role++) {
        const idx = role * 2;
        for (let half = 0; half < 2; half++) {
            let bits = (bb[idx + half] & (half ? ownHi : ownLo));
            while (bits) {
                const lsb = bits & -bits, from = half * 32 + 31 - Math.clz32(lsb);
                bits &= bits - 1;
                const at = role === 1 ? a.knightAttacks(from) : role === 2 ? a.bishopAttacks(from, occ) : role === 3 ? a.rookAttacks(from, occ) : a.queenAttacks(from, occ);
                let dl = at.lo & maskLo, dh = at.hi & maskHi;
                if (lsb & (half === 0 ? pinLo : pinHi)) {
                    const i = ks * 64 + from;
                    dl &= a.LINE_RAY_LO[i];
                    dh &= a.LINE_RAY_HI[i];
                }
                if (!out)
                    count += popcountParts(dl, dh);
                else
                    for (let h = 0; h < 2; h++) {
                        let ts = h === 0 ? dl : dh;
                        const base=from|(role<<16),off=h*32+31;
                        while(ts){
                            const first=off-Math.clz32(ts&-ts);ts&=ts-1;
                            out[count++]=base|(first<<6);
                            if(ts){const second=off-Math.clz32(ts&-ts);ts&=ts-1;out[count++]=base|(second<<6);}
                        }
                    }
            }
        }
    }
    return count;
}
function play(s: State, t: State, m: number) {
    const bb = t.bb;
    for(let i=0;i<16;i++)bb[i]=s.bb[i];
    t.king[0]=s.king[0];t.king[1]=s.king[1];
    const us = s.turn, ownOcc = W + us * 2, enemyOcc = W + (1 - us) * 2;
    const from = m & 63, to = (m >> 6) & 63, role = (m >> 16) & 7, promo = (m >> 12) & 15;
    const fl = bitLo[from], fh = bitHi[from], tl = bitLo[to], th = bitHi[to];
    if (!(m & CASTLE)) {
        const cap = m & EP ? to + (us ? 8 : -8) : to, cl = bitLo[cap], ch = bitHi[cap];
        if (((bb[enemyOcc] & cl) | (bb[enemyOcc + 1] & ch)) !== 0) {
            bb[enemyOcc] &= ~cl;
            bb[enemyOcc + 1] &= ~ch;
            const half=cap>>>5,bit=1<<(cap&31);
            for(let r=half;r<12;r+=2)if(bb[r]&bit){bb[r]&=~bit;break;}
        }
    }
    const idx = role * 2, final = (promo || role) * 2;
    if(promo){bb[idx]&=~fl;bb[idx+1]&=~fh;bb[final]|=tl;bb[final+1]|=th;}
    else{bb[idx]^=fl|tl;bb[idx+1]^=fh|th;}
    bb[ownOcc]^=fl|tl;bb[ownOcc+1]^=fh|th;
    if (role === 5) t.king[us] = to;
    if (m & CASTLE) {
        const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
        const rl = bitLo[rf] | bitLo[rt], rh = bitHi[rf] | bitHi[rt];
        bb[R] ^= rl; bb[R+1] ^= rh;
        bb[ownOcc] ^= rl; bb[ownOcc+1] ^= rh;
    }
    t.rights = s.rights & CASTLE_CLEAR_STD[from] & CASTLE_CLEAR_STD[to];
    t.turn = 1 - us;
    t.ep = -1;
    if (role === 0 && Math.abs(to - from) === 16) {
        const adjL = ((to & 7) > 0 ? bitLo[to - 1] : 0) | ((to & 7) < 7 ? bitLo[to + 1] : 0), adjH = ((to & 7) > 0 ? bitHi[to - 1] : 0) | ((to & 7) < 7 ? bitHi[to + 1] : 0);
        if (((adjL & bb[P] & bb[enemyOcc]) | (adjH & bb[P+1] & bb[enemyOcc+1])) !== 0) t.ep = (from + to) >> 1;
    }
}
export function compactPerft(pos: Position, depth: number): number | undefined {
    if (pos.isChess960 || !a.magicTablesLoaded() || !Number.isInteger(depth) || depth < 2 ||
        (pos.turn !== Color.White && pos.turn !== Color.Black))
        return undefined;
    const root = state(), bb = root.bb, b = pos.board;
    const roles = [b.pawn, b.knight, b.bishop, b.rook, b.queen, b.king];
    // Board's public bitboards can be inspected or edited. Only dispatch
    // to compact state if the color/role partition and cached kings agree.
    if (((b.white.lo & b.black.lo) | (b.white.hi & b.black.hi)) !== 0 ||
        ((b.white.lo | b.black.lo) >>> 0) !== (b.occupied.lo >>> 0) ||
        ((b.white.hi | b.black.hi) >>> 0) !== (b.occupied.hi >>> 0))
        return undefined;
    let seenLo = 0, seenHi = 0;
    for (const role of roles) {
        if (((seenLo & role.lo) | (seenHi & role.hi)) !== 0)
            return undefined;
        seenLo |= role.lo;
        seenHi |= role.hi;
    }
    if ((seenLo >>> 0) !== (b.occupied.lo >>> 0) || (seenHi >>> 0) !== (b.occupied.hi >>> 0))
        return undefined;
    for (let c = 0; c < 2; c++) {
        const occ = c ? b.black : b.white;
        bb[W + c * 2] = occ.lo;
        bb[W + c * 2 + 1] = occ.hi;
        for (let r = 0; r < 6; r++) {
            bb[r * 2] = roles[r].lo;
            bb[r * 2 + 1] = roles[r].hi;
        }
        const ki = K;
        if (popcountParts(bb[ki] & occ.lo, bb[ki + 1] & occ.hi) !== 1)
            return undefined;
        root.king[c] = first(bb[ki] & occ.lo, bb[ki + 1] & occ.hi);
        if (b.kingSq && b.kingSq[c] >= 0 && b.kingSq[c] !== root.king[c])
            return undefined;
    }
    const allLo = b.occupied.lo, allHi = b.occupied.hi;
    if ((b.pawn.lo & 255) || (b.pawn.hi & 0xff000000))
        return undefined;
    root.turn = pos.turn;
    root.rights = pos.castlingMask ?? getCastlingMask(pos);
    root.ep = pos.epSquare ?? -1;
    if (root.ep >= 0) {
        if (!Number.isInteger(root.ep) || root.ep > 63)
            return undefined;
        const cap = root.ep + (root.turn ? 8 : -8), enemy = (1 - root.turn) * 12;
        if ((root.ep >> 3) !== (root.turn ? 2 : 5) || ((bitLo[root.ep] & allLo) | (bitHi[root.ep] & allHi)) !== 0 ||
            ((bitLo[cap] & roleWord(bb, enemy, P)) | (bitHi[cap] & roleWord(bb, enemy, P + 1))) === 0)
            return undefined;
    }
    if (attacked(bb, root.king[1 - root.turn], root.turn * 12, { lo: allLo, hi: allHi }))
        return undefined;
    return visitCompact(root, depth);
}

/** Private perft adapter consumes native Board96 words directly. The
 * compact depth workspace intentionally omits clocks/hash and uses its
 * measured standard-only traversal. No legacy Board is constructed. */
export function compactPerft96(w: Uint32Array, depth: number): number | undefined {
    if ((w[19] >>> 16 & 255) || !a.magicTablesLoaded() || depth < 2) return undefined;
    const root=state(), bb=root.bb;
    for(let i=0;i<12;i++)bb[i]=w[i];
    bb[12]=w[14];bb[13]=w[15];bb[14]=w[12];bb[15]=w[13];
    root.king[0]=(w[16]>>>8)&255;root.king[1]=w[16]&255;
    root.turn=1-((w[17]>>>16)&255);root.rights=w[17]>>>24;
    const ep=w[18]&255;root.ep=ep===255?-1:ep;
    return visitCompact(root, depth);
}

function visitCompact(root: State, depth: number): number {
    const states = [root, ...Array.from({ length: depth - 1 }, state)], lists = Array.from({ length: depth - 1 }, () => new Uint32Array(256));
    function visit(ply: number): number {
        const s = states[ply];
        if (ply === depth - 1)
            return generate(s, null);
        const out = lists[ply], n = generate(s, out), child = states[ply + 1];
        let total = 0;
        for (let i = 0; i < n; i++) {
            play(s, child, out[i]);
            total += visit(ply + 1);
        }
        return total;
    }
    return visit(0);
}
