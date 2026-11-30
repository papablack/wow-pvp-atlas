import { Component, input } from '@angular/core';

@Component({
  selector: 'app-loader',
  standalone: true,
  templateUrl: './app-loader.component.html',
  styleUrls: ['./app-loader.component.css']
})
export class AppLoaderComponent {
  isLoading = input.required<boolean>();
  isFadingOut = input(false);
  loadingText = input('Loading World Map Textures...');
  showProgress = input(false);
  progress = input(0);
}