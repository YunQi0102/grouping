import { Component, OnInit } from '@angular/core';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  version: string = environment.version;

  ngOnInit() {
    // 關閉 modal 前先移除焦點
    document.addEventListener('hide.bs.modal', (e: Event) => {
      const modal = e.target as HTMLElement;
      const active = document.activeElement as HTMLElement | null;
      if (active && modal.contains(active)) {
        active.blur();
      }
    });
  }
}
