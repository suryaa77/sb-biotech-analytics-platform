import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'dealerLabel', standalone: true })
export class DealerLabelPipe implements PipeTransform {
  transform(value: string | null | undefined, maxLength = 20): string {
    if (!value) return '—';
    if (value.length <= maxLength) return value;
    return `${value.slice(0, maxLength).trim()}…`;
  }
}
