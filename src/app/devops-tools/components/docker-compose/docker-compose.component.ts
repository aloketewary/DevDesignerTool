import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton } from '@taiga-ui/core';
import { CodeOutputComponent } from '../../../frontend-tools/components/code-output/code-output.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { receiveInput } from '../../../shared/services/tool-input.service';
import { ComposeResult, DOCKER_SAMPLE, dockerRunToCompose } from '../../utils/docker-run';

/** Turns a docker run command into a docker-compose.yml, and lists whatever could not be carried over. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-docker-compose',
  host: { class: 'page' },
  templateUrl: './docker-compose.component.html',
  styleUrls: ['./docker-compose.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, CodeOutputComponent],
})
export class DockerComposeComponent {
  protected readonly input = signal(DOCKER_SAMPLE);

  protected readonly view = computed<{ result: ComposeResult | null; error: string }>(() => {
    if (!this.input().trim()) {
      return { result: null, error: '' };
    }
    try {
      return { result: dockerRunToCompose(this.input()), error: '' };
    } catch (error) {
      return { result: null, error: (error as Error).message };
    }
  });

  constructor() {
    receiveInput(() => '/devops/docker', incoming => {
      this.input.set(incoming.text);
    });
  }

  protected useSample(): void {
    this.input.set(DOCKER_SAMPLE);
  }

  protected clear(): void {
    this.input.set('');
  }
}
