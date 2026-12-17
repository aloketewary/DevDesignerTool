import { Component } from '@angular/core';

@Component({
  standalone: false,
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'app';

  constructor() {

  }

  themeUsed(themeName: string) {
    const themeUsed = localStorage.getItem('devTheme');
    if (themeUsed === themeName) {
      return true;
    }
    return false;
  }
}
