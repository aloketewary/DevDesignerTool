import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ToolInputService } from '../../../shared/services/tool-input.service';
import { DockerComposeComponent } from './docker-compose.component';

describe('DockerComposeComponent', () => {
  let fixture: ComponentFixture<DockerComposeComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent;
  const notes = () => Array.from(host().querySelectorAll('.notes li')).map(item => item.textContent?.trim());
  const type = async (value: string) => {
    const area = host().querySelector<HTMLTextAreaElement>('#docker-input')!;
    area.value = value;
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DockerComposeComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(DockerComposeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('converts the sample and lists what to check', () => {
    expect(host().querySelector('h1')?.textContent).toBe('docker run to Compose');
    expect(code()).toContain('services:\n  web:\n    image: nginx:1.27-alpine\n');
    expect(code()).toContain('    ports:\n      - "8080:80"\n');
    expect(notes()).toEqual([
      'The -d option is not part of the file. Start the service with docker compose up -d.',
      'The network backend is assumed to exist already (external: true). Remove that line to let Compose create it.',
    ]);
  });

  it('converts what is typed', async () => {
    await type('docker run -p 5432:5432 postgres:16');
    expect(code()).toBe('services:\n  postgres:\n    image: postgres:16\n    ports:\n      - "5432:5432"\n');
    expect(host().querySelector('.notes')).toBeNull();
  });

  it('shows the message for a command that cannot be converted', async () => {
    await type('docker ps');
    expect(host().querySelector('[role="alert"]')?.textContent).toBe('This is not a docker run command. It should start with docker run.');
    expect(host().querySelector('app-code-output')).toBeNull();
  });

  it('asks for a command when the box is empty', async () => {
    await type('');
    expect(host().querySelector('[role="alert"]')).toBeNull();
    expect(host().textContent).toContain('Paste a command to see the Compose file.');
  });

  it('puts the sample back after clearing', async () => {
    host().querySelectorAll<HTMLButtonElement>('.actions button')[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host().querySelector<HTMLTextAreaElement>('#docker-input')?.value).toBe('');
    host().querySelectorAll<HTMLButtonElement>('.actions button')[0].click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(code()).toContain('image: nginx:1.27-alpine');
  });

  it('takes a command sent from a suggestion', async () => {
    TestBed.inject(ToolInputService).send('/devops/docker', { text: 'docker run -p 5432:5432 postgres:16' });
    TestBed.tick();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(code()).toBe('services:\n  postgres:\n    image: postgres:16\n    ports:\n      - "5432:5432"\n');
    expect(host().querySelector<HTMLTextAreaElement>('#docker-input')?.value).toBe('docker run -p 5432:5432 postgres:16');
  });
});
