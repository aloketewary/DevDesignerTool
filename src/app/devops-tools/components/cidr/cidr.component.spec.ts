import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ToolInputService } from '../../../shared/services/tool-input.service';
import { CidrComponent } from './cidr.component';

describe('CidrComponent', () => {
  let fixture: ComponentFixture<CidrComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const tiles = () => Array.from(host().querySelectorAll('app-copy-tile')).map(tile => `${tile.querySelector('.tile-label')?.textContent} ${tile.querySelector('.tile-value')?.textContent}`);
  const alerts = () => Array.from(host().querySelectorAll('[role="alert"]')).map(item => item.textContent?.trim());
  const statuses = () => Array.from(host().querySelectorAll('[role="status"]')).map(item => item.textContent?.replace(/\s+/g, ' ').trim());
  const type = async (label: string, value: string) => {
    const input = Array.from(host().querySelectorAll<HTMLLabelElement>('label.option')).find(item => item.textContent?.includes(label))!.querySelector('input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CidrComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(CidrComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('starts with a /24', () => {
    expect(host().querySelector('h1')?.textContent).toBe('CIDR and subnet calculator');
    expect(tiles()).toEqual([
      'CIDR 192.168.1.0/24',
      'Network 192.168.1.0',
      'Broadcast 192.168.1.255',
      'First usable 192.168.1.1',
      'Last usable 192.168.1.254',
      'Usable hosts 254',
      'Total addresses 256',
      'Netmask 255.255.255.0',
      'Wildcard mask 0.0.0.255',
    ]);
    expect(statuses()[0]).toBe('Private (RFC 1918).');
    expect(host().querySelector('.note code')?.textContent).toBe('11111111.11111111.11111111.00000000');
  });

  it('shows the network of a host address', async () => {
    await type('Address and prefix', '10.1.2.3/8');
    expect(tiles()[1]).toBe('Network 10.0.0.0');
    expect(statuses()[0]).toContain('Host address 10.1.2.3 is in the network 10.0.0.0/8.');
  });

  it('shows IPv6 results without a broadcast', async () => {
    await type('Address and prefix', '2001:db8::/32');
    const labels = tiles().map(tile => tile.split(' ')[0]);
    expect(labels).not.toContain('Broadcast');
    expect(tiles()).toContain('Network 2001:db8::');
    expect(tiles()).toContain('Addresses 79,228,162,514,264,337,593,543,950,336 (2^96)');
    expect(statuses()[0]).toBe('Documentation.');
  });

  it('explains a bad address', async () => {
    await type('Address and prefix', '300.1.1.1/24');
    expect(alerts()).toEqual(['300 is above 255 in 300.1.1.1.']);
    expect(tiles()).toEqual([]);
    expect(host().querySelector('input[aria-invalid="true"]')).not.toBeNull();
  });

  it('picks an example', () => {
    const button = Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Examples"] button')).find(item => item.textContent?.trim() === '10.0.0.0/8')!;
    button.click();
    fixture.detectChanges();
    expect(tiles()[1]).toBe('Network 10.0.0.0');
    expect(host().querySelector('[aria-pressed="true"]')?.textContent?.trim()).toBe('10.0.0.0/8');
  });

  it('splits into two bits longer by default and lists the subnets', () => {
    expect(statuses().some(text => text?.startsWith('4 subnets of /26, 62 usable each.'))).toBeTrue();
    expect(host().querySelector('.code')?.textContent?.trim()).toBe('192.168.1.0/26\n192.168.1.64/26\n192.168.1.128/26\n192.168.1.192/26');
  });

  it('splits at a typed prefix and rejects one that is too short', async () => {
    await type('New prefix length', '28');
    expect(statuses().some(text => text?.startsWith('16 subnets of /28, 14 usable each.'))).toBeTrue();
    await type('New prefix length', '24');
    expect(alerts()).toEqual(['Choose a prefix from /25 to /32 to split /24.']);
  });

  it('has nothing to split for a single host', async () => {
    await type('Address and prefix', '8.8.8.8');
    expect(host().textContent).not.toContain('Split into subnets');
  });

  it('checks whether an address is inside the range', async () => {
    await type('Address to check', '192.168.1.77');
    expect(statuses()).toContain('192.168.1.77 is inside 192.168.1.0/24.');
    await type('Address to check', '192.168.2.1');
    expect(statuses()).toContain('192.168.2.1 is not inside 192.168.1.0/24.');
    await type('Address to check', '::1');
    expect(alerts()).toEqual(['::1 is an IPv6 address, but the range is IPv4.']);
  });

  it('takes text sent from a suggestion, and starts the split again', async () => {
    await type('New prefix length', '28');
    TestBed.inject(ToolInputService).send('/devops/cidr', { text: '10.0.0.0/8' });
    TestBed.tick();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(tiles()[1]).toBe('Network 10.0.0.0');
    expect(host().querySelector<HTMLInputElement>('input[tuiInput]')?.value).toBe('10.0.0.0/8');
    expect(statuses().some(text => text?.startsWith('4 subnets of /10'))).toBeTrue();
  });
});
