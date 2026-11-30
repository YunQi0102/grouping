import { Injectable, inject } from '@angular/core';
import { Firestore, collection, collectionData, doc, docData, getDocs, orderBy, query, runTransaction, setDoc, writeBatch, getDoc, serverTimestamp } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface Participant {
  name: string;
  zhuyin: string;
  hint: string;
}

export interface PairResult {
  giver: string;
  receiver?: string;
  zhuyin: string;
  hint: string;
}

export interface PairingDoc {
  createdAt: number;
  rows: PairResult[];
}

export interface UpsertResult {
  type: 'created' | 'updated';
  before?: Participant; // 只有更新時才有
  after: Participant;
}

export const MIN_COUNT = 10;
export const REQUIRED_NAME = '洛淇';

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

@Injectable({ providedIn: 'root' })
export class PairingService {
  private fs = inject(Firestore);

  /** 即時名單 */
  readonly participants$ = collectionData(
    query(collection(this.fs, 'participants'), orderBy('createdAt')),
  ) as Observable<Participant[]>;

  /** 配對結果；尚未配對時為 undefined */
  readonly result$ = docData(doc(this.fs, 'meta', 'pairing')) as Observable<PairingDoc | undefined>;

  async upsert(p: Participant, email: string): Promise<UpsertResult> {
    const pRef = doc(this.fs, 'participants', p.name);
    const sRef = doc(this.fs, 'secrets', p.name);

    const old = await getDoc(pRef);
    const emailHash = await sha256Hex(`${p.name}:${email}`);

    // 先記下修改前的內容
    const before: Participant | undefined = old.exists()
      ? {
        name: old.data()['name'],
        zhuyin: old.data()['zhuyin'],
        hint: old.data()['hint'],
      }
      : undefined;

    const batch = writeBatch(this.fs);
    batch.set(pRef, {
      name: p.name,
      zhuyin: p.zhuyin,
      hint: p.hint,
      createdAt: old.exists() ? old.data()['createdAt'] : Date.now(),
    });
    batch.set(sRef, { emailHash, verifiedAt: serverTimestamp() });

    try {
      await batch.commit();
    } catch (e: any) {
      if (e?.code === 'permission-denied') {
        throw new Error(old.exists() ? 'EMAIL_MISMATCH' : 'DENIED');
      }
      throw e;
    }

    return { type: old.exists() ? 'updated' : 'created', before, after: p };
  }

  /** 回傳 true＝由我完成配對；false＝別人已經先配對了 */
  async pair(): Promise<boolean> {
    const snap = await getDocs(collection(this.fs, 'participants'));
    const list = snap.docs.map(d => d.data() as Participant);
    if (list.length < MIN_COUNT) throw new Error('人數不足');
    if (!list.some(p => p.name === REQUIRED_NAME)) throw new Error('MISSING_REQUIRED');

    const rows = this.makePairs(list);
    const ref = doc(this.fs, 'meta', 'pairing');

    // transaction：兩人同時按時，只有第一個寫入成功
    return runTransaction(this.fs, async tx => {
      if ((await tx.get(ref)).exists()) return false;
      tx.set(ref, { createdAt: Date.now(), rows });
      return true;
    });
  }

  private makePairs(list: Participant[]): PairResult[] {
    const order = list.map((_, i) => i);
    do {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    } while (order.some((t, i) => t === i));   // 有人抽到自己就重洗

    return order.map((t, i) => ({
      giver: list[i].name,
      ...(environment.production ? {} : { receiver: list[t].name }),
      zhuyin: list[t].zhuyin,
      hint: list[t].hint,
    }));
  }

  /** 刪除所有參加者與配對結果 */
  async clearAll(): Promise<void> {
    const snap = await getDocs(collection(this.fs, 'participants'));
    const batch = writeBatch(this.fs);
    snap.docs.forEach(d => {
      batch.delete(d.ref);
      batch.delete(doc(this.fs, 'secrets', d.id));
    });
    batch.delete(doc(this.fs, 'meta', 'pairing'));
    await batch.commit();
  }
}
