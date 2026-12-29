import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  type OnDestroy,
} from '@angular/core';
import { ShareService } from '../../services/share.service';
import { buildJoinUrl } from '../../utils/join-link';

const FEEDBACK_MS = 2000;

/** Código para sumarse a una partida o liga, con copiar y compartir enlace. */
@Component({
  selector: 'app-join-code',
  standalone: true,
  imports: [],
  templateUrl: './join-code.component.html',
  styleUrl: './join-code.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JoinCodeComponent implements OnDestroy {
  readonly code = input.required<string>();
  /** Texto accesible del código. */
  readonly codeLabel = input.required<string>();
  /** Mensaje que acompaña al enlace al compartirlo. */
  readonly shareText = input.required<string>();

  readonly copied = signal(false);
  readonly linkShareState = signal<'idle' | 'shared' | 'copied'>('idle');
  readonly joinUrl = computed(() => buildJoinUrl(this.code()));

  private readonly shareService = inject(ShareService);
  private copiedTimer: number | undefined;
  private linkShareTimer: number | undefined;

  shareLinkLabel(): string {
    switch (this.linkShareState()) {
      case 'shared':
        return '¡Compartido!';
      case 'copied':
        return '¡Enlace copiado!';
      case 'idle':
        return 'Compartir enlace';
    }
  }

  async onCopy(): Promise<void> {
    if (await this.shareService.copy(this.code())) {
      this.copied.set(true);
      clearTimeout(this.copiedTimer);
      this.copiedTimer = window.setTimeout(() => this.copied.set(false), FEEDBACK_MS);
    }
  }

  /** Abre el menú de compartir del sistema; si no hay, copia el enlace. */
  async onShareLink(): Promise<void> {
    const url = this.joinUrl();
    if (await this.shareService.share(url, this.shareText())) {
      this.showLinkFeedback('shared');
    } else if (await this.shareService.copy(url)) {
      this.showLinkFeedback('copied');
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.copiedTimer);
    clearTimeout(this.linkShareTimer);
  }

  private showLinkFeedback(state: 'shared' | 'copied'): void {
    this.linkShareState.set(state);
    clearTimeout(this.linkShareTimer);
    this.linkShareTimer = window.setTimeout(() => this.linkShareState.set('idle'), FEEDBACK_MS);
  }
}
