import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { MIN_COUNT, PairingService, Participant, REQUIRED_NAME } from '../services/pairing.service';
import { environment } from 'src/environments/environment';

interface ChangeDialog {
  mode: 'created' | 'updated';
  name: string;
  changed: boolean; // 只有 updated 用得到
  rows: { label: string; before?: string; after: string; changed: boolean }[];
}

@Component({
  selector: 'app-pairing',
  templateUrl: './pairing.component.html',
  styleUrls: ['./pairing.component.css']
})
export class PairingComponent {
  @ViewChild('okBtn') okBtn?: ElementRef<HTMLButtonElement>;
  changeDialog: ChangeDialog | null = null;

  private svc = inject(PairingService);

  readonly isProduction = environment.production;
  readonly minCount = MIN_COUNT;
  readonly requiredName = REQUIRED_NAME;
  participants$ = this.svc.participants$;
  result$ = this.svc.result$;

  form = { name: '', email: '', zhuyin: '', hint: '' };
  message = '';
  error = '';
  busy = false;
  invalid = { name: false, email: false, zhuyin: false, hint: false };

  canPair(list: Participant[] | null): boolean {
    return !!list && list.length >= this.minCount && this.hasRequired(list);
  }

  hasRequired(list: Participant[] | null): boolean {
    return !!list && list.some(p => p.name === REQUIRED_NAME);
  }

  async add() {
    const name = this.form.name.trim();
    const email = this.form.email.trim().toLowerCase().replace(/@gmail\.com$/, '');
    const zhuyin = this.form.zhuyin.trim();
    const hint = this.form.hint.trim();

    this.message = '';

    const emailOk = /^[a-z0-9._-]{1,64}$/.test(email);
    const zhuyinOk = /^[\u3105-\u3129]{1,30}$/.test(zhuyin);

    // 所有有問題的欄位一次標紅
    this.invalid = {
      name: !name || name.includes('/'),
      email: !email || !emailOk,
      zhuyin: !zhuyin || !zhuyinOk,
      hint: !hint,
    };

    if (Object.values(this.invalid).some(Boolean)) {
      // 錯誤訊息只顯示最優先的一則
      this.error = !name || !email || !zhuyin || !hint ? '請填寫所有欄位'
        : name.includes('/') ? '姓名不能包含「/」'
          : !emailOk ? 'Email 帳號格式不正確'
            : '注音開頭請輸入注音符號，例如：ㄇㄗ';
      return;
    }

    this.busy = true;
    try {
      const result = await this.svc.upsert({ name, zhuyin, hint }, email);
      this.error = '';
      this.message = '';   // 成功改由彈窗告知，不再顯示提示字
      this.form = { name: '', email: '', zhuyin: '', hint: '' };

      this.changeDialog = result.type === 'updated' && result.before
        ? this.buildDiff(result.before, result.after)
        : this.buildCreated(result.after, email);

      setTimeout(() => this.okBtn?.nativeElement.focus());   // 焦點移進彈窗
    } catch (e: any) {
      if (e?.message === 'EMAIL_MISMATCH') {
        this.invalid.email = true;   // Email 不符時，Email 欄也標紅
        this.error = '更新失敗，請檢查 Email 帳號是否有誤';
      } else {
        this.error = '送出失敗，可能是配對已經完成';
      }
    } finally {
      this.busy = false;
    }
  }

  async pair() {
    this.busy = true;
    this.message = '';
    try {
      await this.svc.pair();   // 結果會透過 result$ 自動顯示，不用手動處理
    } catch (e: any) {
      this.error = e?.message === 'MISSING_REQUIRED'
        ? `洛淇才可以進行配對哦！`
        : '配對失敗，請稍後再試';
    } finally {
      this.busy = false;
    }
  }

  async clearAll() {
    this.busy = true;
    try {
      await this.svc.clearAll();
      this.error = '';
    } catch {
      this.error = '清除失敗，請確認規則是否允許刪除';
    } finally {
      this.busy = false;
    }
  }

  private buildDiff(before: Participant, after: Participant): ChangeDialog {
    const rows = [
      { label: '禮物注音開頭', before: before.zhuyin, after: after.zhuyin },
      { label: '提示詞', before: before.hint, after: after.hint },
    ].map(r => ({ ...r, changed: r.before !== r.after }));

    return { mode: 'updated', name: after.name, rows, changed: rows.some(r => r.changed) };
  }

  private buildCreated(p: Participant, email: string): ChangeDialog {
    return {
      mode: 'created',
      name: p.name,
      changed: false,
      rows: [
        { label: '姓名', after: p.name, changed: false },
        { label: 'Email 帳號', after: `${email}@gmail.com`, changed: false },
        { label: '禮物注音開頭', after: p.zhuyin, changed: false },
        { label: '提示詞', after: p.hint, changed: false },
      ],
    };
  }

  @HostListener('document:keydown.escape')
  closeDialog() {
    this.changeDialog = null;
  }
}
