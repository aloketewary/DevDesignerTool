import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { TuiSelect } from '@taiga-ui/kit';
import { ChoiceGroupComponent } from '../../../frontend-tools/components/choice-group/choice-group.component';
import { CodeOutputComponent } from '../../../frontend-tools/components/code-output/code-output.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  appendParam, checkTools, exampleTools, exportTools, hasChildren, ITEM_TYPES, ItemType, MAX_DEPTH, newParam, newTool, Param, PARAM_TYPES,
  ParamType, removeParam, takesEnum, TOOL_TARGETS, ToolDef, ToolTarget, updateParam,
} from '../../utils/tool-schema';

/** Builds tool definitions from a form and writes them for MCP, OpenAI, Anthropic and Gemini. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-tool-schema',
  host: { class: 'page' },
  templateUrl: './tool-schema.component.html',
  styleUrls: ['./tool-schema.component.scss'],
  imports: [PageHeaderComponent, FormsModule, NgTemplateOutlet, TuiButton, TuiInput, TuiTextfield, TuiSelect, CodeOutputComponent, ChoiceGroupComponent],
})
export class ToolSchemaComponent {
  protected readonly targets = TOOL_TARGETS;
  protected readonly paramTypes: string[] = [...PARAM_TYPES];
  protected readonly itemTypes: string[] = [...ITEM_TYPES];
  protected readonly maxDepth = MAX_DEPTH;

  protected readonly tools = signal<readonly ToolDef[]>([newTool()]);
  protected readonly activeId = signal(this.tools()[0].id);
  protected readonly target = signal<ToolTarget>('mcp');
  protected readonly strict = signal(false);

  protected readonly active = computed(() => this.tools().find(tool => tool.id === this.activeId()) ?? this.tools()[0]);
  protected readonly toolOptions = computed(() => this.tools().map(tool => ({ id: String(tool.id), label: tool.name.trim() || 'Untitled' })));
  protected readonly exported = computed(() => exportTools(this.tools(), this.target(), this.strict() && this.target() === 'openai'));
  protected readonly problems = computed(() => checkTools(this.tools()));
  protected readonly where = computed(() => this.targets.find(info => info.id === this.target())?.where ?? '');

  protected selectTool(id: string): void {
    this.activeId.set(Number(id));
  }

  protected addTool(): void {
    const tool = newTool();
    this.tools.update(tools => [...tools, tool]);
    this.activeId.set(tool.id);
  }

  protected removeTool(): void {
    const next = this.tools().filter(tool => tool.id !== this.activeId());
    if (next.length > 0) {
      this.tools.set(next);
      this.activeId.set(next[0].id);
    }
  }

  protected setTool(field: 'name' | 'description', value: string): void {
    this.changeActive(tool => ({ ...tool, [field]: value }));
  }

  protected addParam(parentId: number | null): void {
    this.changeActive(tool => ({ ...tool, params: appendParam(tool.params, parentId, newParam()) }));
  }

  protected patchParam(id: number, patch: Partial<Param>): void {
    this.changeActive(tool => ({ ...tool, params: updateParam(tool.params, id, patch) }));
  }

  protected setType(id: number, type: string): void {
    this.patchParam(id, { type: type as ParamType });
  }

  protected setItemType(id: number, type: string): void {
    this.patchParam(id, { itemType: type as ItemType });
  }

  protected deleteParam(id: number): void {
    this.changeActive(tool => ({ ...tool, params: removeParam(tool.params, id) }));
  }

  protected pickTarget(id: string): void {
    this.target.set(id as ToolTarget);
  }

  protected useExample(): void {
    const tools = exampleTools();
    this.tools.set(tools);
    this.activeId.set(tools[0].id);
  }

  protected clear(): void {
    const tool = newTool();
    this.tools.set([tool]);
    this.activeId.set(tool.id);
  }

  protected hasChildren(param: Param): boolean {
    return hasChildren(param);
  }

  protected takesEnum(param: Param): boolean {
    return takesEnum(param.type);
  }

  protected takesDefault(param: Param): boolean {
    return param.type !== 'array' && param.type !== 'object';
  }

  private changeActive(change: (tool: ToolDef) => ToolDef): void {
    const id = this.activeId();
    this.tools.update(tools => tools.map(tool => (tool.id === id ? change(tool) : tool)));
  }
}
