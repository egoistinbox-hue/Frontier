/*============================================================================================================================================
                                                               INDEX.TS
============================================================================================================================================*/
// 📚 The built-in procedural prop library. Every entry is generated from code — no imported meshes anywhere.

import { architecturalComponents } from './architectural';
import { furnitureComponents } from './furniture';
import { industrialComponents } from './industrial';
import { recipeComponents } from './recipes';
import { productionComponents } from './production';
import type { ComponentDefinition } from '../core/types';

export const builtinComponents: ComponentDefinition[] = [
    ...architecturalComponents,
    ...furnitureComponents,
    ...industrialComponents,
    ...recipeComponents,
    ...productionComponents,
];

export const builtinCategories = ['Architecture', 'Furniture', 'Industrial'];

export {
    architecturalComponents,
    furnitureComponents,
    industrialComponents,
    recipeComponents,
    productionComponents,
};
