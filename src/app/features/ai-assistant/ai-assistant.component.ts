import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AiAssistantService, AiMessage } from '../../core/services/ai-assistant.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    DatePipe,
    PageHeaderComponent,
  ],
  templateUrl: './ai-assistant.component.html',
  styleUrl: './ai-assistant.component.scss',
})
export class AiAssistantComponent {
  private readonly ai = inject(AiAssistantService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly store = inject(DataStoreService);

  readonly messages = signal<AiMessage[]>([
    {
      role: 'assistant',
      content: 'Hello! Upload your Excel data and ask me questions about sales, dealers, employees, aging, or stock.',
      timestamp: new Date(),
    },
  ]);
  readonly question = signal('');

  readonly suggestions = [
    'Which employee achieved the highest sales?',
    'Which dealer has the highest outstanding amount?',
    'Show dealers with stock older than 90 days',
    'Which employee needs attention this month?',
    'Which area generated the most sales?',
  ];

  ask(): void {
    const q = this.question().trim();
    if (!q) return;

    this.messages.update((m) => [...m, { role: 'user', content: q, timestamp: new Date() }]);
    const answer = this.ai.ask(q);
    this.messages.update((m) => [
      ...m,
      { role: 'assistant', content: answer, timestamp: new Date() },
    ]);
    this.question.set('');
  }

  useSuggestion(s: string): void {
    this.question.set(s);
    this.ask();
  }

  formatContent(text: string): SafeHtml {
    const html = text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
