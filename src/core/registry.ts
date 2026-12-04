/*============================================================================================================================================
                                                              REGISTRY.TS
============================================================================================================================================*/
// 🗂️ Component registry: built-in procedural props + user-authored components loaded from .solidarc files.

import { builtinComponents } from '../props';
import { validateDefinition } from './runtime';
import type { ComponentDefinition } from './types';

export class ComponentRegistry {
    private readonly definitions = new Map<string, ComponentDefinition>();

    constructor(initial: ComponentDefinition[] = []) {
        for (const definition of initial) this.register(definition);
    }

    register(definition: ComponentDefinition, options: { replace?: boolean } = {}): void {
        if (!options.replace && this.definitions.has(definition.id)) {
            throw new Error(`Component "${definition.id}" is already registered`);
        }
        this.definitions.set(definition.id, definition);
    }

    unregister(id: string): void {
        const definition = this.definitions.get(id);
        if (definition && !definition.custom) return;
        this.definitions.delete(id);
    }

    get(id: string): ComponentDefinition | undefined {
        return this.definitions.get(id);
    }

    has(id: string): boolean {
        return this.definitions.has(id);
    }

    list(): ComponentDefinition[] {
        return [...this.definitions.values()].sort((left, right) => {
            if (left.category !== right.category) return left.category.localeCompare(right.category);
            return left.name.localeCompare(right.name);
        });
    }

    byCategory(): Map<string, ComponentDefinition[]> {
        const groups = new Map<string, ComponentDefinition[]>();
        for (const definition of this.list()) {
            const bucket = groups.get(definition.category) ?? [];
            bucket.push(definition);
            groups.set(definition.category, bucket);
        }
        return groups;
    }

    /** Components that can be nested into another component (custom recipes + simple props). */
    nestable(): ComponentDefinition[] {
        return this.list().filter((definition) => !definition.slots?.length);
    }

    validate(id: string) {
        const definition = this.get(id);
        return definition ? validateDefinition(definition) : [];
    }
}

export const registry = new ComponentRegistry(builtinComponents);
