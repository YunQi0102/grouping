import { Component, ElementRef, ViewChild } from '@angular/core';
import { Router } from '@angular/router';

declare const bootstrap: any;

@Component({
  selector: 'app-draw-number',
  templateUrl: './draw-number.component.html',
  styleUrls: ['./draw-number.component.css']
})
export class DrawNumberComponent {
  @ViewChild('backModal') backModal!: ElementRef<HTMLElement>;

  toResult: boolean = false;
  drawNum: number = 0;
  totalNumber: number = 0;
  drawnNumbers: number[] = [];

  constructor(private router: Router) { }

  get inProgress(): boolean {
    return this.toResult && this.drawnNumbers.length !== this.totalNumber;
  }

  confirmBack() {
    const el = this.backModal.nativeElement;
    // 等 modal 完全關閉後再換頁，避免 backdrop 殘留
    el.addEventListener('hidden.bs.modal', () => this.router.navigate(['/']), { once: true });
    bootstrap.Modal.getInstance(el)?.hide();
  }

  getNum(value: number) {
    this.drawNum = value;
    this.totalNumber = value;
    this.drawNextNumber();
  }

  drawNextNumber() {
    // 檢查是否還有號碼可抽
    if (this.drawnNumbers.length == this.totalNumber) {
      this.reset();
      return;
    }

    // 建立可用號碼陣列
    const availableNumbers = [];
    for (let i = 1; i <= this.totalNumber; i++) {
      if (!this.drawnNumbers.includes(i)) {
        availableNumbers.push(i);
      }
    }

    // 從可用號碼中隨機抽取
    const randomIndex = Math.floor(Math.random() * availableNumbers.length);
    this.drawNum = availableNumbers[randomIndex];
    this.drawnNumbers.push(this.drawNum);
    this.toResult = true;
  }

  reset() {
    this.toResult = false;
    this.drawNum = 0;
    this.totalNumber = 0;
    this.drawnNumbers = [];
  }
}
