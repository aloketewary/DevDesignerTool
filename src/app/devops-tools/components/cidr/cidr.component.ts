import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiInput, TuiTextfield } from '@taiga-ui/core';
import { ChoiceGroupComponent, ChoiceOption } from '../../../frontend-tools/components/choice-group/choice-group.component';
import { CodeOutputComponent } from '../../../frontend-tools/components/code-output/code-output.component';
import { CopyTileComponent } from '../../../frontend-tools/components/copy-tile/copy-tile.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { receiveInput } from '../../../shared/services/tool-input.service';
import { Cidr, cidrInfo, CidrInfo, describeCount, parseCidr, rangeContains, splitCidr, SplitResult } from '../../utils/cidr';

const EXAMPLES: readonly ChoiceOption[] = ['192.168.1.0/24', '10.0.0.0/8', '172.16.0.0/12', '203.0.113.0/27', '2001:db8::/32', 'fe80::/10']
  .map(value => ({ id: value, label: value }));

interface Tile {
  readonly label: string;
  readonly value: string;
}

interface SplitView {
  readonly result: SplitResult | null;
  readonly error: string;
  readonly each: string;
}

/** Works out the network, range and host count of an IPv4 or IPv6 CIDR block, splits it, and checks an address against it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-cidr',
  host: { class: 'page' },
  templateUrl: './cidr.component.html',
  styleUrls: ['./cidr.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiInput, TuiTextfield, ChoiceGroupComponent, CodeOutputComponent, CopyTileComponent],
})
export class CidrComponent {
  protected readonly examples = EXAMPLES;
  protected readonly text = signal('192.168.1.0/24');
  protected readonly splitPrefix = signal<number | null>(null);
  protected readonly probe = signal('');

  protected readonly parsed = computed<{ cidr: Cidr | null; error: string }>(() => {
    try {
      return { cidr: parseCidr(this.text()), error: '' };
    } catch (error) {
      return { cidr: null, error: (error as Error).message };
    }
  });

  protected readonly info = computed<CidrInfo | null>(() => {
    const cidr = this.parsed().cidr;
    return cidr ? cidrInfo(cidr) : null;
  });

  protected readonly chosenExample = computed(() => {
    const value = this.text().trim();
    return EXAMPLES.some(example => example.id === value) ? value : '';
  });

  protected readonly tiles = computed<Tile[]>(() => {
    const info = this.info();
    if (!info) {
      return [];
    }
    const tiles: Tile[] = [{ label: 'CIDR', value: info.cidr }, { label: 'Network', value: info.network }];
    if (info.broadcast) {
      tiles.push({ label: 'Broadcast', value: info.broadcast });
    }
    tiles.push(
      { label: info.version === 4 ? 'First usable' : 'First address', value: info.firstUsable },
      { label: info.version === 4 ? 'Last usable' : 'Last address', value: info.lastUsable },
      { label: info.version === 4 ? 'Usable hosts' : 'Addresses', value: describeCount(info.usable) },
    );
    if (info.version === 4) {
      tiles.push(
        { label: 'Total addresses', value: describeCount(info.total) },
        { label: 'Netmask', value: info.netmask ?? '' },
        { label: 'Wildcard mask', value: info.wildcard ?? '' },
      );
    } else {
      tiles.push({ label: 'Address', value: info.address }, { label: 'Expanded', value: info.expanded ?? '' });
    }
    return tiles;
  });

  /** The prefix to split into: the typed one, or two bits longer than the block. */
  protected readonly splitTarget = computed(() => {
    const cidr = this.parsed().cidr;
    return this.splitPrefix() ?? (cidr ? Math.min(cidr.prefix + 2, cidr.bits) : 0);
  });

  protected readonly canSplit = computed(() => {
    const cidr = this.parsed().cidr;
    return cidr !== null && cidr.prefix < cidr.bits;
  });

  protected readonly split = computed<SplitView>(() => {
    const cidr = this.parsed().cidr;
    if (!cidr || !this.canSplit()) {
      return { result: null, error: '', each: '' };
    }
    try {
      const result = splitCidr(cidr, this.splitTarget());
      const first = cidrInfo(parseCidr(result.subnets[0]));
      const each = cidr.version === 4 ? `${describeCount(first.usable)} usable` : `${describeCount(first.total)} addresses`;
      return { result, error: '', each };
    } catch (error) {
      return { result: null, error: (error as Error).message, each: '' };
    }
  });

  protected readonly splitText = computed(() => this.split().result?.subnets.join('\n') ?? '');

  protected readonly contains = computed<{ inside: boolean | null; error: string }>(() => {
    const cidr = this.parsed().cidr;
    const address = this.probe().trim();
    if (!cidr || !address) {
      return { inside: null, error: '' };
    }
    try {
      return { inside: rangeContains(cidr, address), error: '' };
    } catch (error) {
      return { inside: null, error: (error as Error).message };
    }
  });

  constructor() {
    receiveInput(() => '/devops/cidr', incoming => {
      this.text.set(incoming.text);
      this.splitPrefix.set(null);
    });
  }

  protected setSplit(value: unknown): void {
    this.splitPrefix.set(value === null || value === '' ? null : Number(value));
  }

  protected useExample(value: string): void {
    this.text.set(value);
    this.splitPrefix.set(null);
  }

  protected count(value: bigint): string {
    return describeCount(value);
  }
}
