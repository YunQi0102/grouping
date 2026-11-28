import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DrawNumberComponent } from './draw-number/draw-number.component';
import { HomeComponent } from './home/home.component';
import { PairingComponent } from './pairing/pairing.component';

const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'draw', component: DrawNumberComponent },
  { path: 'pairing', component: PairingComponent },
  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
