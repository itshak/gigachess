// Direct Board96 move generation: fused pins/checks, shared role masks.
// Packed output retains original from/rook-square castling and Q,R,B,N order.
import { Color } from "./types.js";
import * as a from "./attacks.js";
import { castleLegal } from "./nativeBoard96.js";
import { popcountParts } from "./squareSet.js";
const bitLo = Int32Array.from({ length: 64 }, (_, s) => s < 32 ? 1 << s : 0);
const bitHi = Int32Array.from({ length: 64 }, (_, s) => s >= 32 ? 1 << (s - 32) : 0);
const rr = a.emptyRookRays;
const br = a.emptyBishopRays;
const KLO=new Int32Array(64),KHI=new Int32Array(64),NLO=new Int32Array(64),NHI=new Int32Array(64),PLO=new Int32Array(128),PHI=new Int32Array(128);
for(let i=0;i<64;i++){
 const k=a.kingAttacks(i),n=a.knightAttacks(i);
 KLO[i]=k.lo;KHI[i]=k.hi;NLO[i]=n.lo;NHI[i]=n.hi;
 for(let c=0;c<2;c++){const p=a.pawnAttacks(c as Color,i);PLO[(c<<6)|i]=p.lo;PHI[(c<<6)|i]=p.hi;}
}
type AttackMasks = {
    pLo: number;
    pHi: number;
    nLo: number;
    nHi: number;
    kLo: number;
    kHi: number;
    bLo: number;
    bHi: number;
    rLo: number;
    rHi: number;
};
function threatened(m: AttackMasks, us: Color, target: number, occ: {
    lo: number;
    hi: number;
}, removedLo = 0, removedHi = 0) {
    const p=(us<<6)|target;
    if (((PLO[p] & m.pLo & ~removedLo) | (PHI[p] & m.pHi & ~removedHi) | (NLO[target] & m.nLo) | (NHI[target] & m.nHi) | (KLO[target] & m.kLo) | (KHI[target] & m.kHi)) !== 0)
        return true;
    const b = br[target];
    if (((b.lo & m.bLo) | (b.hi & m.bHi)) !== 0) {
        const x = a.bishopAttacks(target, occ);
        if (((x.lo & m.bLo) | (x.hi & m.bHi)) !== 0)
            return true;
    }
    const r = rr[target];
    if (((r.lo & m.rLo) | (r.hi & m.rHi)) !== 0) {
        const x = a.rookAttacks(target, occ);
        if (((x.lo & m.rLo) | (x.hi & m.rHi)) !== 0)
            return true;
    }
    return false;
}
function emit(out: Uint16Array | Uint32Array | null, count: number, from: number, lo: number, hi: number) {
    if(!out)return count+popcountParts(lo,hi);
    while (lo) {
        out[count++] = from | ((31 - Math.clz32(lo & -lo)) << 6);
        lo &= lo - 1;
    }
    while (hi) {
        out[count++] = from | ((63 - Math.clz32(hi & -hi)) << 6);
        hi &= hi - 1;
    }
    return count;
}
function emitPromotion(out: Uint16Array | Uint32Array | null, count: number, from: number, lo: number, hi: number) {
    if(!out)return count+4*popcountParts(lo,hi);
    let bits = lo || hi, offset = lo ? 31 : 63;
    while (bits) {
        const w = from | ((offset - Math.clz32(bits & -bits)) << 6);
        bits &= bits - 1;
        out[count++] = w | 16384;
        out[count++] = w | 12288;
        out[count++] = w | 8192;
        out[count++] = w | 4096;
    }
    return count;
}
export function nativeMovesInto(w:Uint32Array, out:Uint16Array | Uint32Array | null):number {
    const meta=w;
    const side=((meta[(70)>>>2]>>>(((70)&3)*8))&255),us=(1-side) as Color,own=12+side*2,enemy=12+(1-side)*2;
    const ownLo=w[own],ownHi=w[own+1],enemyLo=w[enemy],enemyHi=w[enemy+1],occ={lo:ownLo|enemyLo,hi:ownHi|enemyHi};
    const ks=((meta[(64+side)>>>2]>>>(((64+side)&3)*8))&255),ep0=((meta[(72)>>>2]>>>(((72)&3)*8))&255),ep=ep0===255?-1:ep0,step=us?-8:8,cap=ep-step;
    const m: AttackMasks = { pLo: enemyLo & w[0], pHi: enemyHi & w[1], nLo: enemyLo & w[2], nHi: enemyHi & w[3],
        kLo: enemyLo & w[10], kHi: enemyHi & w[11], bLo: enemyLo & (w[4] | w[8]), bHi: enemyHi & (w[5] | w[9]),
        rLo: enemyLo & (w[6] | w[8]), rHi: enemyHi & (w[7] | w[9]) };
    const pidx=(us<<6)|ks;
    let cl = (PLO[pidx] & m.pLo) | (NLO[ks] & m.nLo) | (KLO[ks] & m.kLo), ch = (PHI[pidx] & m.pHi) | (NHI[ks] & m.nHi) | (KHI[ks] & m.kHi);
    // Direct slider checks and pins from the same empty-board ray candidates.
    const sl = (rr[ks].lo & m.rLo) | (br[ks].lo & m.bLo), sh = (rr[ks].hi & m.rHi) | (br[ks].hi & m.bHi);
    let pinLo = 0, pinHi = 0;
    for (let h = 0; h < 2; h++) {
        let bits = h === 0 ? sl : sh;
        while (bits) {
            const bit = bits & -bits, from = h * 32 + 31 - Math.clz32(bit);
            bits &= bits - 1;
            const bt = a.between(ks, from), bl = bt.lo & occ.lo, bh = bt.hi & occ.hi;
            if ((bl | bh) === 0) {
                if (h === 0)
                    cl |= bit;
                else
                    ch |= bit;
            }
            else if ((bl === 0 || bh === 0) && (((bl | bh) & ((bl | bh) - 1)) === 0)) {
                pinLo |= bl & ownLo;
                pinHi |= bh & ownHi;
            }
        }
    }
    const ko = { lo: occ.lo & ~bitLo[ks], hi: occ.hi & ~bitHi[ks] };
    let kl = KLO[ks] & ~ownLo, kh = KHI[ks] & ~ownHi;
    for (let h = 0; h < 2; h++) {
        let bits = h === 0 ? kl : kh;
        while (bits) {
            const bit = bits & -bits, to = h * 32 + 31 - Math.clz32(bit);
            bits &= bits - 1;
            if (threatened(m, us, to, ko)) {
                if (h === 0)
                    kl &= ~bit;
                else
                    kh &= ~bit;
            }
        }
    }
    if ((cl|ch)===0) {
        const rights=((meta[(71)>>>2]>>>(((71)&3)*8))&255),base=side?0:2;
        for(let i=base;i<base+2;i++)if(rights&(1<<i)){
            const to=((meta[(66+i)>>>2]>>>(((66+i)&3)*8))&255);
            if(castleLegal(w,w,side,ks,to,i)){kl|=bitLo[to];kh|=bitHi[to];}
        }
    }
    let count = emit(out, 0, ks, kl, kh);
    let maskLo = ~ownLo, maskHi = ~ownHi;
    if ((cl | ch) !== 0) {
        if ((cl !== 0 && ch !== 0) || ((cl | ch) & ((cl | ch) - 1)) !== 0)
            return count;
        const checker = cl !== 0 ? 31 - Math.clz32(cl & -cl) : 63 - Math.clz32(ch & -ch), bt = a.between(ks, checker);
        maskLo &= bt.lo | cl;
        maskHi &= bt.hi | ch;
    }
    // Count-only pawn batches. EP has an exceptional two-pawn removal
    // legality rule; retain the individual path for that position. Ordinary
    // pinned pawns also retain exact line masking and promotion semantics.
    const batchPawns=!out&&ep<0;
    if(batchPawns){
        const l=w[0]&ownLo&~pinLo,h=w[1]&ownHi&~pinHi;
        const westL=l&~0x01010101,westH=h&~0x01010101,eastL=l&~0x80808080,eastH=h&~0x80808080;
        let oneL,oneH,twoL=0,twoH=0,leftL,leftH,rightL,rightH;
        if(side){
            oneL=(l<<8)&~occ.lo;oneH=((h<<8)|(l>>>24))&~occ.hi;
            twoL=((oneL&0x00ff0000)<<8)&~occ.lo;
            leftL=(westL<<7)&enemyLo;leftH=((westH<<7)|(westL>>>25))&enemyHi;
            rightL=(eastL<<9)&enemyLo;rightH=((eastH<<9)|(eastL>>>23))&enemyHi;
        }else{
            oneL=((l>>>8)|(h<<24))&~occ.lo;oneH=(h>>>8)&~occ.hi;
            twoH=((oneH&0xff00)>>>8)&~occ.hi;
            leftL=((westL>>>9)|(westH<<23))&enemyLo;leftH=(westH>>>9)&enemyHi;
            rightL=((eastL>>>7)|(eastH<<25))&enemyLo;rightH=(eastH>>>7)&enemyHi;
        }
        oneL&=maskLo;oneH&=maskHi;twoL&=maskLo;twoH&=maskHi;
        leftL&=maskLo;leftH&=maskHi;rightL&=maskLo;rightH&=maskHi;
        count+=popcountParts(oneL,oneH)+popcountParts(twoL,twoH)+popcountParts(leftL,leftH)+popcountParts(rightL,rightH);
        if(side&&(h&0xff0000))count+=3*(popcountParts(0,oneH&0xff000000)+popcountParts(0,leftH&0xff000000)+popcountParts(0,rightH&0xff000000));
        if(!side&&(l&0xff00))count+=3*(popcountParts(oneL&255,0)+popcountParts(leftL&255,0)+popcountParts(rightL&255,0));
    }
    for (let h = 0; h < 2; h++) {
        let bits = (h === 0 ? w[0] & ownLo : w[1] & ownHi);
        if(batchPawns)bits&=h===0?pinLo:pinHi;
        while (bits) {
            const bit = bits & -bits, from = h * 32 + 31 - Math.clz32(bit);
            bits &= bits - 1;
            const pidx=(us<<6)|from;
            let dl = PLO[pidx] & enemyLo, dh = PHI[pidx] & enemyHi;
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
            if (bit & (h === 0 ? pinLo : pinHi)) {
                const i = ks * 64 + from;
                dl &= a.LINE_RAY_LO[i];
                dh &= a.LINE_RAY_HI[i];
            }
            if (ep >= 0 && ((PLO[pidx] & bitLo[ep]) | (PHI[pidx] & bitHi[ep])) !== 0) {
                const eo = { lo: (occ.lo & ~(bitLo[from] | bitLo[cap])) | bitLo[ep], hi: (occ.hi & ~(bitHi[from] | bitHi[cap])) | bitHi[ep] };
                if (!threatened(m, us, ks, eo, bitLo[cap], bitHi[cap])) {
                    dl |= bitLo[ep];
                    dh |= bitHi[ep];
                }
            }
            count = (from >> 3) === (us ? 1 : 6) ? emitPromotion(out, count, from, dl, dh) : emit(out, count, from, dl, dh);
        }
    }
    {
        const roleIndex = 2;
        for (let h = 0; h < 2; h++) {
            let bits = h === 0 ? w[roleIndex] & ownLo : w[roleIndex+1] & ownHi;
            while (bits) {
                const bit = bits & -bits, from = h * 32 + 31 - Math.clz32(bit);
                bits &= bits - 1;
                let dl = NLO[from] & maskLo, dh = NHI[from] & maskHi;
                if (bit & (h === 0 ? pinLo : pinHi)) {
                    const i = ks * 64 + from;
                    dl &= a.LINE_RAY_LO[i];
                    dh &= a.LINE_RAY_HI[i];
                }
                count = emit(out, count, from, dl, dh);
            }
        }
    }
    {
        const roleIndex = 4;
        for (let h = 0; h < 2; h++) {
            let bits = h === 0 ? w[roleIndex] & ownLo : w[roleIndex+1] & ownHi;
            while (bits) {
                const bit = bits & -bits, from = h * 32 + 31 - Math.clz32(bit);
                bits &= bits - 1;
                const at = a.bishopAttacks(from, occ);
                let dl = at.lo & maskLo, dh = at.hi & maskHi;
                if (bit & (h === 0 ? pinLo : pinHi)) {
                    const i = ks * 64 + from;
                    dl &= a.LINE_RAY_LO[i];
                    dh &= a.LINE_RAY_HI[i];
                }
                count = emit(out, count, from, dl, dh);
            }
        }
    }
    {
        const roleIndex = 6;
        for (let h = 0; h < 2; h++) {
            let bits = h === 0 ? w[roleIndex] & ownLo : w[roleIndex+1] & ownHi;
            while (bits) {
                const bit = bits & -bits, from = h * 32 + 31 - Math.clz32(bit);
                bits &= bits - 1;
                const at = a.rookAttacks(from, occ);
                let dl = at.lo & maskLo, dh = at.hi & maskHi;
                if (bit & (h === 0 ? pinLo : pinHi)) {
                    const i = ks * 64 + from;
                    dl &= a.LINE_RAY_LO[i];
                    dh &= a.LINE_RAY_HI[i];
                }
                count = emit(out, count, from, dl, dh);
            }
        }
    }
    {
        const roleIndex = 8;
        for (let h = 0; h < 2; h++) {
            let bits = h === 0 ? w[roleIndex] & ownLo : w[roleIndex+1] & ownHi;
            while (bits) {
                const bit = bits & -bits, from = h * 32 + 31 - Math.clz32(bit);
                bits &= bits - 1;
                const at = a.queenAttacks(from, occ);
                let dl = at.lo & maskLo, dh = at.hi & maskHi;
                if (bit & (h === 0 ? pinLo : pinHi)) {
                    const i = ks * 64 + from;
                    dl &= a.LINE_RAY_LO[i];
                    dh &= a.LINE_RAY_HI[i];
                }
                count = emit(out, count, from, dl, dh);
            }
        }
    }
    return count;
}
